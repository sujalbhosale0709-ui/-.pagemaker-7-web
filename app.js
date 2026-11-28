const STORAGE_KEY = 'pm7_autosave_v1';

const state = {
  width: 595,
  height: 842,
  orientation: 'Tall',
  doubleSided: true,
  facingPages: false,
  pageNumStyle: 'arabic',
  marginInside: 72,
  marginOutside: 54,
  marginTop: 54,
  marginBottom: 54,
  columns: 1,
  columnGap: 12,
  zeroX: 0,
  zeroY: 0,
  lockGuides: false,
  snapToGuides: true,
  hGuides: [],
  vGuides: [],
  autoflow: false,
  isMaster: false,
  currentPage: 0,
  pages: [[]],
  masterItems: [],
  layers: [{ name: 'Default', visible: true, locked: false }],
  activeLayer: 'Default',
  colors: ['#000000', '#ffffff', '#ff0000', '#008000', '#0000ff', '#ffff00', '#ff00ff', '#00ffff', '#808080', '#c0c0c0', '#800000', '#000080'],
  activeStroke: '#000000',
  activeFill: '#ffffff',
  library: [],
  hyperlinks: [],
  linksLog: [],
  bookChapters: ['Chapter-1.pmd'],
  recentFiles: ['Untitled-1.pmd'],
  indexEntries: [],
  tabStops: [],
  styles: {
    'Body text': { font: "'Times New Roman', serif", size: 12, leading: 14.4, bold: false, italic: false, align: 'left' },
    'Headline': { font: "Tahoma, Arial, sans-serif", size: 24, leading: 28.8, bold: true, italic: false, align: 'left' },
    'Subhead 1': { font: "Tahoma, Arial, sans-serif", size: 18, leading: 21.6, bold: true, italic: false, align: 'left' },
    'Subhead 2': { font: "Tahoma, Arial, sans-serif", size: 14, leading: 16.8, bold: true, italic: true, align: 'left' },
    'Caption': { font: "Tahoma, Arial, sans-serif", size: 10, leading: 12, bold: false, italic: true, align: 'left' }
  }
};

try {
  const cached = localStorage.getItem(STORAGE_KEY);
  if (cached) Object.assign(state, JSON.parse(cached));
} catch {}

let undoStack = [];
let redoStack = [];
let savedSnapshot = JSON.stringify(state);
let clipboardItem = null;
let currentTool = 'pointer';
let selectedIds = [];
let selectedEl = null;
let activeDockTab = 'colors';
let allPalettesHidden = false;
let storyMode = false;
let multiSelectTouch = false;

const page = document.getElementById('page');
const marginBox = document.getElementById('marginBox');
const pageNumBadge = document.getElementById('pageNumBadge');
const masterBanner = document.getElementById('masterBanner');

function syncMasterButtons() {
  const active = !!state.isMaster;
  const lBtn = document.getElementById('btnMasterL');
  const rBtn = document.getElementById('btnMasterR');
  if (lBtn) lBtn.classList.toggle('active', active);
  if (rBtn) rBtn.classList.toggle('active', active);
}

function switchActiveTool(toolName) {
  currentTool = toolName;
  document.querySelectorAll('.tool-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tool === toolName);
  });
}

/* Tap-to-Open Dropdowns for Mobile/Touch */
function toggleMenuDropdown(e, btn) {
  e.stopPropagation();
  const group = btn.parentElement;
  const wasOpen = group.classList.contains('open');
  document.querySelectorAll('.menu-group.open').forEach(g => g.classList.remove('open'));
  if (!wasOpen) group.classList.add('open');
}
document.addEventListener('click', () => {
  document.querySelectorAll('.menu-group.open').forEach(g => g.classList.remove('open'));
  hideContextMenu();
});

function toggleMultiSelectMode() {
  multiSelectTouch = !multiSelectTouch;
  document.getElementById('btnMultiTouch').classList.toggle('active-mode', multiSelectTouch);
}

function editSelectedTextNow() {
  if (!selectedEl || selectedEl.item.locked) return;
  const isTextOrFrame = selectedEl.item.type === 'text' || selectedEl.item.type.endsWith('Frame') || selectedEl.item.isFrame;
  if (!isTextOrFrame) return;
  selectedEl.el.contentEditable = 'true';
  selectedEl.el.focus();
}

function persistLocal() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

function formatPageNumber(num) {
  if (state.pageNumStyle === 'roman') {
    const map = [[10,'x'],[9,'ix'],[5,'v'],[4,'iv'],[1,'i']];
    let n = num, out = '';
    for (const [v, s] of map) { while (n >= v) { out += s; n -= v; } }
    return out || 'i';
  }
  if (state.pageNumStyle === 'alpha') return String.fromCharCode(96 + ((num - 1) % 26) + 1);
  return String(num);
}

/* 1/16" Precision Rulers */
function drawPrecisionRulers() {
  const topCanvas = document.getElementById('topRulerCanvas');
  const leftCanvas = document.getElementById('leftRulerCanvas');
  if (!topCanvas || !leftCanvas) return;
  const pageRect = page.getBoundingClientRect();
  const topRect = topCanvas.getBoundingClientRect();
  const leftRect = leftCanvas.getBoundingClientRect();

  topCanvas.width = Math.max(100, topCanvas.parentElement.clientWidth - 20);
  topCanvas.height = 20;
  leftCanvas.width = 20;
  leftCanvas.height = Math.max(100, leftCanvas.parentElement.clientHeight);

  const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
  const subPx = (72 * zoom) / 16;

  const tCtx = topCanvas.getContext('2d');
  tCtx.clearRect(0, 0, topCanvas.width, 20);
  tCtx.fillStyle = '#000'; tCtx.strokeStyle = '#000'; tCtx.font = '9px Tahoma, Arial';

  const startX = (pageRect.left - topRect.left) + state.zeroX * zoom;
  const minX = Math.floor(-startX / subPx);
  const maxX = Math.ceil((topCanvas.width - startX) / subPx);

  for (let i = minX; i <= maxX; i++) {
    const x = Math.round(startX + i * subPx) + 0.5;
    const mod = ((i % 16) + 16) % 16;
    const h = mod === 0 ? 18 : mod === 8 ? 12 : (mod === 4 || mod === 12) ? 9 : mod % 2 === 0 ? 6 : 4;
    tCtx.beginPath(); tCtx.moveTo(x, 20); tCtx.lineTo(x, 20 - h); tCtx.stroke();
    if (mod === 0) tCtx.fillText(String(Math.round(i / 16)), x + 2, 10);
  }

  const lCtx = leftCanvas.getContext('2d');
  lCtx.clearRect(0, 0, 20, leftCanvas.height);
  lCtx.fillStyle = '#000'; lCtx.strokeStyle = '#000'; lCtx.font = '9px Tahoma, Arial';

  const startY = (pageRect.top - leftRect.top) + state.zeroY * zoom;
  const minY = Math.floor(-startY / subPx);
  const maxY = Math.ceil((leftCanvas.height - startY) / subPx);

  for (let i = minY; i <= maxY; i++) {
    const y = Math.round(startY + i * subPx) + 0.5;
    const mod = ((i % 16) + 16) % 16;
    const w = mod === 0 ? 18 : mod === 8 ? 12 : (mod === 4 || mod === 12) ? 9 : mod % 2 === 0 ? 6 : 4;
    lCtx.beginPath(); lCtx.moveTo(20, y); lCtx.lineTo(20 - w, y); lCtx.stroke();
    if (mod === 0) lCtx.fillText(String(Math.round(i / 16)), 2, y + 9);
  }
}

/* Draggable Zero Point (+) */
(function initZeroPointDrag() {
  const zc = document.getElementById('zeroCorner');
  let moved = false;
  zc.addEventListener('pointerdown', (e) => {
    moved = false;
    const sx = e.clientX, sy = e.clientY;
    const rect = page.getBoundingClientRect();
    const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
    function onMove(ev) {
      if (Math.abs(ev.clientX - sx) > 4 || Math.abs(ev.clientY - sy) > 4) moved = true;
    }
    function onUp(ev) {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved) {
        state.zeroX = Math.round((ev.clientX - rect.left) / zoom);
        state.zeroY = Math.round((ev.clientY - rect.top) / zoom);
      } else {
        state.zeroX = 0; state.zeroY = 0;
      }
      drawPrecisionRulers();
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
})();

document.getElementById('pasteboard').addEventListener('scroll', drawPrecisionRulers);
window.addEventListener('resize', drawPrecisionRulers);

/* Draggable Toolbox */
(function initDraggableToolbox() {
  const box = document.getElementById('toolPalette');
  const grip = document.getElementById('toolGrip');
  grip.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY, ox = box.offsetLeft, oy = box.offsetTop;
    function move(ev) {
      box.style.left = Math.max(20, ox + (ev.clientX - sx)) + 'px';
      box.style.top = Math.max(0, oy + (ev.clientY - sy)) + 'px';
    }
    function up() {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
})();

/* Drag Ruler Guides */
document.getElementById('topRulerCanvas').addEventListener('pointerdown', (e) => {
  if (state.lockGuides) return;
  e.preventDefault();
  const rect = page.getBoundingClientRect();
  const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
  function drop(ev) {
    const y = Math.round((ev.clientY - rect.top) / zoom);
    if (y >= 0 && y <= page.offsetHeight) { state.hGuides.push(y); renderPage(); }
    window.removeEventListener('pointerup', drop);
  }
  window.addEventListener('pointerup', drop);
});

document.getElementById('leftRulerCanvas').addEventListener('pointerdown', (e) => {
  if (state.lockGuides) return;
  e.preventDefault();
  const rect = page.getBoundingClientRect();
  const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
  function drop(ev) {
    const x = Math.round((ev.clientX - rect.left) / zoom);
    if (x >= 0 && x <= page.offsetWidth) { state.vGuides.push(x); renderPage(); }
    window.removeEventListener('pointerup', drop);
  }
  window.addEventListener('pointerup', drop);
});

function snapCoord(val, targets) {
  if (!state.snapToGuides) return val;
  for (const t of targets) { if (Math.abs(val - t) <= 6) return t; }
  return val;
}

function pushUndo() {
  undoStack.push(JSON.stringify({ pages: state.pages, masterItems: state.masterItems }));
  if (undoStack.length > 40) undoStack.shift();
  redoStack = [];
}
function undoAction() {
  if (!undoStack.length) return;
  redoStack.push(JSON.stringify({ pages: state.pages, masterItems: state.masterItems }));
  const prev = JSON.parse(undoStack.pop());
  state.pages = prev.pages; state.masterItems = prev.masterItems;
  selectedIds = []; selectedEl = null; renderPage();
}
function redoAction() {
  if (!redoStack.length) return;
  undoStack.push(JSON.stringify({ pages: state.pages, masterItems: state.masterItems }));
  const next = JSON.parse(redoStack.pop());
  state.pages = next.pages; state.masterItems = next.masterItems;
  selectedIds = []; selectedEl = null; renderPage();
}

function getActiveItems() { return state.isMaster ? state.masterItems : state.pages[state.currentPage]; }

function makePolygonClip(sides = 6, inset = 0) {
  const pts = [], total = sides * 2;
  for (let i = 0; i < total; i++) {
    const r = (i % 2 === 0) ? 50 : 50 * (1 - inset / 100);
    const angle = (Math.PI * 2 * i) / total - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(angle)).toFixed(1)}% ${(50 + r * Math.sin(angle)).toFixed(1)}%`);
  }
  return `polygon(${pts.join(', ')})`;
}

/* Long-Press Floating Box Toolbar (Context Menu) */
function hideContextMenu() { document.getElementById('contextMenu').style.display = 'none'; }

function showContextMenuAt(x, y) {
  const cm = document.getElementById('contextMenu');
  if (selectedEl && selectedEl.item) {
    const curW = selectedEl.item.w || selectedEl.el.offsetWidth || 150;
    const curH = selectedEl.item.h || selectedEl.el.offsetHeight || 48;
    document.getElementById('cmWidthInput').value = curW;
    document.getElementById('cmHeightInput').value = curH;
  }
  cm.style.display = 'flex';
  cm.style.left = Math.min(window.innerWidth - 245, Math.max(8, x)) + 'px';
  cm.style.top = Math.min(window.innerHeight - 380, Math.max(8, y)) + 'px';
}

function nudgeBoxSize(dim, delta) {
  if (!selectedEl || selectedEl.item.locked) return;
  pushUndo();
  const curW = selectedEl.item.w || selectedEl.el.offsetWidth || 150;
  const curH = selectedEl.item.h || selectedEl.el.offsetHeight || 48;
  if (dim === 'w') {
    selectedEl.item.w = Math.max(20, curW + delta);
    document.getElementById('cmWidthInput').value = selectedEl.item.w;
  } else {
    selectedEl.item.h = Math.max(16, curH + delta);
    document.getElementById('cmHeightInput').value = selectedEl.item.h;
  }
  renderPage();
}

function setBoxSizeDirect(dim, rawVal) {
  if (!selectedEl || selectedEl.item.locked) return;
  const val = parseInt(rawVal, 10);
  if (isNaN(val) || val < 16) return;
  pushUndo();
  if (dim === 'w') selectedEl.item.w = val;
  else selectedEl.item.h = val;
  renderPage();
}

function getEffectivePageBox() {
  const pW = state.orientation === 'Tall' ? state.width : state.height;
  const pH = state.orientation === 'Tall' ? state.height : state.width;
  return {
    x: state.marginInside,
    y: state.marginTop,
    w: Math.max(40, pW - state.marginInside - state.marginOutside),
    h: Math.max(40, pH - state.marginTop - state.marginBottom),
    pW,
    pH
  };
}

function fitUnlockedItemsToCurrentPageMargin() {
  const box = getEffectivePageBox();
  const allLists = [...state.pages, state.masterItems];
  allLists.forEach(list => {
    if (!Array.isArray(list)) return;
    list.forEach(it => {
      if (!it || it.locked) return;
      it.x = box.x;
      it.y = box.y;
      it.w = box.w;
      it.h = box.h;
    });
  });
}

function fitBoxToPageMargin() {
  if (!selectedEl || selectedEl.item.locked) return alert('आधी टेक्स्ट बॉक्स किंवा ऑब्जेक्ट निवडा (किंवा Locked असल्यास Unlock करा).');
  pushUndo();
  const box = getEffectivePageBox();
  selectedEl.item.x = box.x;
  selectedEl.item.y = box.y;
  selectedEl.item.w = box.w;
  selectedEl.item.h = box.h;
  renderPage();
}

function fitBoxToColumnMargin() {
  if (!selectedEl || selectedEl.item.locked) return alert('आधी टेक्स्ट बॉक्स किंवा ऑब्जेक्ट निवडा (किंवा Locked असल्यास Unlock करा).');
  pushUndo();
  const { pW, pH } = getEffectivePageBox();
  const cols = Math.max(1, state.columns || 1);
  const usableW = pW - state.marginInside - state.marginOutside;
  const colW = Math.round((usableW - state.columnGap * (cols - 1)) / cols);

  const itemCenter = selectedEl.item.x + ((selectedEl.item.w || 100) / 2);
  let targetCol = 0;
  for (let i = 0; i < cols; i++) {
    const cStart = state.marginInside + i * (colW + state.columnGap);
    if (itemCenter >= cStart - state.columnGap / 2) targetCol = i;
  }

  selectedEl.item.x = Math.round(state.marginInside + targetCol * (colW + state.columnGap));
  selectedEl.item.y = state.marginTop;
  selectedEl.item.w = Math.max(30, colW);
  selectedEl.item.h = Math.max(40, pH - state.marginTop - state.marginBottom);
  renderPage();
}

page.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  showContextMenuAt(e.clientX, e.clientY);
});

function selectProxyDot(el) {
  document.querySelectorAll('.proxy-dot').forEach(d => d.classList.remove('active'));
  el.classList.add('active');
}

function renderPage() {
  const w = state.orientation === 'Tall' ? state.width : state.height;
  const h = state.orientation === 'Tall' ? state.height : state.width;
  page.style.width = w + 'px';
  page.style.height = h + 'px';

  const leftFacing = document.getElementById('facingLeftPage');
  const leftBadge = document.getElementById('leftPageNumBadge');
  if (leftBadge) { leftBadge.textContent = ''; leftBadge.style.display = 'none'; }

  if (state.facingPages && !state.isMaster && state.currentPage > 0) {
    leftFacing.style.display = 'block';
    leftFacing.style.width = w + 'px'; leftFacing.style.height = h + 'px';
    const lm = document.getElementById('leftMarginBox');
    lm.style.top = state.marginTop + 'px'; lm.style.bottom = state.marginBottom + 'px';
    lm.style.left = state.marginOutside + 'px'; lm.style.right = state.marginInside + 'px';
  } else {
    leftFacing.style.display = 'none';
  }

  marginBox.style.top = state.marginTop + 'px';
  marginBox.style.bottom = state.marginBottom + 'px';
  marginBox.style.left = state.marginInside + 'px';
  marginBox.style.right = state.marginOutside + 'px';

  page.querySelectorAll('.column-guide, .ruler-guide-h, .ruler-guide-v').forEach(g => g.remove());

  if (state.columns > 1) {
    const usableW = w - state.marginInside - state.marginOutside;
    const colW = (usableW - state.columnGap * (state.columns - 1)) / state.columns;
    for (let i = 0; i < state.columns; i++) {
      const leftPos = state.marginInside + i * (colW + state.columnGap);
      if (i > 0) { const g1 = document.createElement('div'); g1.className = 'column-guide'; g1.style.left = leftPos + 'px'; page.appendChild(g1); }
      if (i < state.columns - 1) { const g2 = document.createElement('div'); g2.className = 'column-guide'; g2.style.left = (leftPos + colW) + 'px'; page.appendChild(g2); }
    }
  }

  state.hGuides.forEach(yPos => { const hg = document.createElement('div'); hg.className = 'ruler-guide-h'; hg.style.top = yPos + 'px'; page.appendChild(hg); });
  state.vGuides.forEach(xPos => { const vg = document.createElement('div'); vg.className = 'ruler-guide-v'; vg.style.left = xPos + 'px'; page.appendChild(vg); });

  masterBanner.style.display = state.isMaster ? 'block' : 'none';
  pageNumBadge.textContent = '';
  pageNumBadge.style.display = 'none';

  page.querySelectorAll('.item').forEach(n => n.remove());
  selectedEl = null;

  const visibleLayers = new Set(state.layers.filter(l => l.visible).map(l => l.name));
  const lockedLayers = new Set(state.layers.filter(l => l.locked).map(l => l.name));

  if (!state.isMaster) {
    state.masterItems.forEach(item => {
      if (!visibleLayers.has(item.layer || 'Default')) return;
      page.appendChild(createDomItem(item, true, false));
    });
  }

  getActiveItems().forEach(item => {
    const lName = item.layer || 'Default';
    if (!visibleLayers.has(lName)) return;
    const dom = createDomItem(item, false, lockedLayers.has(lName));
    if (selectedIds.includes(item.id)) {
      dom.classList.add('selected');
      selectedEl = { el: dom, item };
    }
    page.appendChild(dom);
  });

  if (selectedEl && selectedEl.item) {
    document.getElementById('objX').value = selectedEl.item.x;
    document.getElementById('objY').value = selectedEl.item.y;
    document.getElementById('objW').value = selectedEl.item.w || selectedEl.el.offsetWidth;
    document.getElementById('objH').value = selectedEl.item.h || selectedEl.el.offsetHeight;
  }

  syncMasterButtons();
  updateSelectionVisuals();

  const zoomPct = Math.round((parseFloat(document.getElementById('zoomSelect').value) || 1) * 100);
  document.getElementById('statusBar').textContent =
    `${state.isMaster ? 'Master Page' : 'Page ' + formatPageNumber(state.currentPage + 1) + ' of ' + state.pages.length} | ${zoomPct}%`;

  renderPageTabs();
  renderDock();
  persistLocal();
  requestAnimationFrame(drawPrecisionRulers);
}

function updateSelectionVisuals() {
  page.querySelectorAll('.item').forEach(dom => {
    const id = parseFloat(dom.dataset.id);
    const active = selectedIds.includes(id);
    const item = getActiveItems().find(i => i.id === id);
    dom.classList.toggle('selected', active);
    dom.querySelectorAll('.sel-handle, .windowshade-top, .windowshade-bot').forEach(h => h.remove());
    if (active && item) {
      if (!item.locked) {
        ['nw','n','ne','e','se','s','sw','w'].forEach(dir => {
          const h = document.createElement('div');
          h.className = `sel-handle h-${dir}`;
          h.dataset.dir = dir;
          attach8HandleResize(h, dom, item);
          dom.appendChild(h);
        });
      }
      const ws1 = document.createElement('div'); ws1.className = 'windowshade-top'; dom.appendChild(ws1);
      const ws2 = document.createElement('div'); ws2.className = 'windowshade-bot';
      if (dom.scrollHeight > dom.clientHeight + 2) {
        ws2.classList.add('overflow');
        ws2.textContent = '▼';
        ws2.title = 'Text Overflow — Click to Thread';
        ws2.onclick = (e) => { e.stopPropagation(); threadNextTextBlock(item); };
      }
      dom.appendChild(ws2);
    }
  });
}

function threadNextTextBlock(sourceItem) {
  const src = sourceItem || (selectedEl && selectedEl.item);
  if (!src || !src.text) return alert('Threaded flow साठी मजकूर असलेला Text Block निवडा.');
  const half = Math.ceil(src.text.length / 2);
  const overflowPart = src.text.slice(half);
  src.text = src.text.slice(0, half);
  pushUndo();
  const nextX = Math.min(page.offsetWidth - 180, src.x + (src.w || 180) + 16);
  const nextObj = {
    id: Date.now() + Math.random(), type: 'text', text: overflowPart,
    x: nextX, y: src.y, w: src.w || 180, h: src.h,
    font: src.font, size: src.size, leading: src.leading,
    z: getActiveItems().length + 3, layer: state.activeLayer
  };
  getActiveItems().push(nextObj);
  selectedIds = [nextObj.id];
  renderPage();
}

function attach8HandleResize(handle, el, item) {
  handle.addEventListener('pointerdown', (e) => {
    if (!item || item.locked) return;
    e.stopPropagation();
    e.preventDefault();
    pushUndo();
    const dir = handle.dataset.dir;
    const sx = e.clientX, sy = e.clientY;
    const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
    const origX = item.x, origY = item.y;
    const origW = item.w || el.offsetWidth;
    const origH = item.h || el.offsetHeight;

    function onMove(ev) {
      ev.preventDefault();
      const dx = Math.round((ev.clientX - sx) / zoom);
      const dy = Math.round((ev.clientY - sy) / zoom);
      if (dir.includes('e')) item.w = Math.max(24, origW + dx);
      if (dir.includes('s')) item.h = Math.max(16, origH + dy);
      if (dir.includes('w')) { item.w = Math.max(24, origW - dx); item.x = origX + dx; }
      if (dir.includes('n')) { item.h = Math.max(16, origH - dy); item.y = origY + dy; }
      el.style.left = item.x + 'px'; el.style.top = item.y + 'px';
      el.style.width = item.w + 'px'; el.style.height = item.h + 'px';
      document.getElementById('objX').value = item.x;
      document.getElementById('objY').value = item.y;
      document.getElementById('objW').value = item.w;
      document.getElementById('objH').value = item.h;
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      persistLocal();
      updateSelectionVisuals();
    }
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
  });
}

function createDomItem(item, isMasterGhost, layerLocked) {
  const el = document.createElement(item.type === 'image' ? 'img' : 'div');
  const isFrame = item.type.endsWith('Frame') || item.isFrame;
  const isLocked = item.locked || layerLocked;
  el.className = `item ${item.type}-item` +
    (isFrame ? ' frame-item' : '') +
    (isLocked ? ' locked' : '') +
    (item.nonprinting ? ' nonprinting' : '') +
    (item.textWrap ? ' text-wrap' : '') +
    (item.masked ? ' masked' : '');

  el.dataset.id = item.id;
  el.style.left = item.x + 'px';
  el.style.top = item.y + 'px';
  if (item.w) el.style.width = item.w + 'px';
  if (item.h) el.style.height = item.h + 'px';

  const transforms = [];
  if (item.rotate) transforms.push(`rotate(${item.rotate}deg)`);
  if (item.skew) transforms.push(`skewX(${item.skew}deg)`);
  if (item.flipH) transforms.push('scaleX(-1)');
  if (item.flipV) transforms.push('scaleY(-1)');
  if (item.hScale && item.hScale !== 100) transforms.push(`scaleX(${item.hScale / 100})`);
  if (transforms.length) el.style.transform = transforms.join(' ');
  el.style.zIndex = item.z || 3;

  if (isMasterGhost) { el.style.pointerEvents = 'none'; el.style.opacity = '0.88'; }

  if (item.type === 'image') {
    el.src = item.src;
  } else if (item.type === 'table') {
    let html = '<table>';
    for (let r = 0; r < (item.rows || 3); r++) {
      html += '<tr>';
      for (let c = 0; c < (item.cols || 3); c++) html += `<td contenteditable="${isLocked ? 'false' : 'true'}">R${r + 1}C${c + 1}</td>`;
      html += '</tr>';
    }
    html += '</table>';
    el.innerHTML = html;
  } else if (item.type === 'text' || isFrame) {
    let displayTxt = item.text || (isFrame ? 'Frame' : 'मजकूर येथे लिहा');
    if (isMasterGhost) displayTxt = displayTxt.replace(/LM|RM/g, formatPageNumber(state.currentPage + 1));
    el.textContent = displayTxt;
    el.style.color = item.reverse ? '#ffffff' : (item.stroke || '#000000');
    if (item.reverse) el.style.background = '#000000';
    el.style.fontFamily = item.font || "'Times New Roman', serif";
    el.style.fontSize = (item.size || 12) + 'px';
    el.style.lineHeight = (item.leading || 14.4) + 'px';
    el.style.letterSpacing = (item.tracking || 0) + 'px';
    el.style.fontWeight = item.bold ? 'bold' : 'normal';
    el.style.fontStyle = item.italic ? 'italic' : 'normal';
    el.style.textDecoration = [item.underline ? 'underline' : '', item.strike ? 'line-through' : ''].filter(Boolean).join(' ') || 'none';
    el.style.textTransform = item.allcaps ? 'uppercase' : 'none';
    el.style.fontVariant = item.smallcaps ? 'small-caps' : 'normal';
    el.style.verticalAlign = item.superscript ? 'super' : item.subscript ? 'sub' : 'baseline';
    el.style.textAlign = item.align === 'force' ? 'justify' : (item.align || 'left');
    if (item.leftIndent) el.style.paddingLeft = item.leftIndent + 'px';
    if (item.rightIndent) el.style.paddingRight = item.rightIndent + 'px';
    if (item.firstIndent) el.style.textIndent = item.firstIndent + 'px';
    if (item.spaceBefore) el.style.marginTop = item.spaceBefore + 'px';
    if (item.spaceAfter) el.style.marginBottom = item.spaceAfter + 'px';
    if (item.ruleTop) el.style.borderTop = `${item.ruleTop}px solid ${item.stroke || '#000'}`;
    if (item.ruleBottom) el.style.borderBottom = `${item.ruleBottom}px solid ${item.stroke || '#000'}`;
    if (item.radius) el.style.borderRadius = item.radius + 'px';
  } else if (item.type === 'line' || item.type === 'cline') {
    el.style.background = item.stroke || '#000000';
  } else {
    el.style.border = `1.5px solid ${item.stroke || '#000000'}`;
    el.style.background = item.fill || '#ffffff';
    if (item.radius) el.style.borderRadius = item.radius + 'px';
    if (item.type === 'polygon' || item.type === 'polygonFrame') {
      el.style.clipPath = makePolygonClip(item.sides || 6, item.inset || 0);
    }
  }

  if (!isMasterGhost) {
    if (item.type === 'text' || isFrame) {
      el.addEventListener('dblclick', (e) => {
        if (isLocked) return;
        e.stopPropagation();
        el.contentEditable = 'true';
        el.focus();
      });
      el.addEventListener('input', () => { if (!isLocked) { item.text = el.textContent; persistLocal(); } });
      el.addEventListener('blur', () => {
        el.contentEditable = 'false';
        if (!isLocked) item.text = el.textContent;
        switchActiveTool('pointer');
        persistLocal();
        updateSelectionVisuals();
      });
    }

    el.addEventListener('pointerdown', (e) => {
      if (el.isContentEditable) return;
      if (e.target.classList && e.target.classList.contains('sel-handle')) return;
      if (!e.isPrimary) return;

      if (e.shiftKey || multiSelectTouch) {
        selectedIds = selectedIds.includes(item.id) ? selectedIds.filter(id => id !== item.id) : [...selectedIds, item.id];
      } else if (item.groupId) {
        selectedIds = getActiveItems().filter(i => i.groupId === item.groupId).map(i => i.id);
      } else if (!selectedIds.includes(item.id)) {
        selectedIds = [item.id];
      }

      selectedEl = { el, item };
      updateSelectionVisuals();
      document.getElementById('objX').value = item.x;
      document.getElementById('objY').value = item.y;
      document.getElementById('objW').value = item.w || el.offsetWidth;
      document.getElementById('objH').value = item.h || el.offsetHeight;
      document.getElementById('rotateDeg').value = item.rotate || 0;
      document.getElementById('skewDeg').value = item.skew || 0;

      const lpTimer = setTimeout(() => { showContextMenuAt(e.clientX, e.clientY); }, 550);
      const cancelLp = () => clearTimeout(lpTimer);
      window.addEventListener('pointermove', cancelLp, { once: true });
      window.addEventListener('pointerup', cancelLp, { once: true });

      if (isLocked) return;

      e.stopPropagation();
      pushUndo();

      const sx = e.clientX, sy = e.clientY;
      const origRot = item.rotate || 0;
      const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
      const movingItems = getActiveItems().filter(i => selectedIds.includes(i.id)).map(i => ({
        item: i, origX: i.x, origY: i.y, dom: page.querySelector(`.item[data-id="${i.id}"]`)
      }));

      const xSnaps = [state.marginInside, page.offsetWidth - state.marginOutside, ...state.vGuides];
      const ySnaps = [state.marginTop, page.offsetHeight - state.marginBottom, ...state.hGuides];

      function onMove(ev) {
        if (!ev.isPrimary) { clearTimeout(lpTimer); return; }
        if (Math.abs(ev.clientX - sx) > 5 || Math.abs(ev.clientY - sy) > 5) clearTimeout(lpTimer);
        if (currentTool === 'rotate') {
          item.rotate = Math.round(origRot + (ev.clientX - sx));
          el.style.transform = `rotate(${item.rotate}deg)`;
          document.getElementById('rotateDeg').value = item.rotate;
        } else if (currentTool === 'crop') {
          item.w = Math.max(24, Math.round((item.w || 150) + (ev.clientX - sx) / zoom));
          item.h = Math.max(20, Math.round((item.h || 95) + (ev.clientY - sy) / zoom));
          el.style.overflow = 'hidden';
          el.style.width = item.w + 'px'; el.style.height = item.h + 'px';
        } else {
          const dx = Math.round((ev.clientX - sx) / zoom);
          const dy = Math.round((ev.clientY - sy) / zoom);
          movingItems.forEach(m => {
            m.item.x = snapCoord(m.origX + dx, xSnaps);
            m.item.y = snapCoord(m.origY + dy, ySnaps);
            if (m.dom) { m.dom.style.left = m.item.x + 'px'; m.dom.style.top = m.item.y + 'px'; }
          });
          document.getElementById('objX').value = item.x;
          document.getElementById('objY').value = item.y;
        }
      }
      function onUp() {
        clearTimeout(lpTimer);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        persistLocal();
      }
      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp);
    });
  }

  return el;
}

document.querySelectorAll('.tool-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    switchActiveTool(btn.dataset.tool);
  });
});

/* Single-Box Creation Guard */
page.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) return;
  if (e.target !== page && e.target !== marginBox && e.target !== pageNumBadge) return;
  if (currentTool === 'pointer' || currentTool === 'hand' || currentTool === 'rotate' || currentTool === 'crop') {
    selectedIds = []; selectedEl = null; updateSelectionVisuals();
    return;
  }
  if (currentTool === 'zoom') { zoomStep(0.25); return; }

  pushUndo();
  const rect = page.getBoundingClientRect();
  const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
  const x = Math.round((e.clientX - rect.left) / zoom);
  const y = Math.round((e.clientY - rect.top) / zoom);
  const createdType = currentTool;

  const newItem = {
    id: Date.now() + Math.random(),
    type: createdType,
    x, y,
    w: createdType === 'cline' ? 200 : createdType === 'text' ? 220 : undefined,
    h: createdType === 'cline' ? 3 : createdType === 'text' ? 48 : undefined,
    z: getActiveItems().length + 3,
    layer: state.activeLayer,
    stroke: state.activeStroke,
    fill: state.activeFill,
    font: document.getElementById('fontFamily').value,
    size: parseFloat(document.getElementById('fontSize').value) || 12,
    leading: parseFloat(document.getElementById('lineLeading').value) || 14.4,
    tracking: parseFloat(document.getElementById('trackPreset').value) || 0,
    hScale: parseInt(document.getElementById('hScale').value, 10) || 100,
    rotate: parseInt(document.getElementById('rotateDeg').value, 10) || 0,
    skew: parseInt(document.getElementById('skewDeg').value, 10) || 0,
    sides: 6,
    inset: 0,
    text: createdType === 'text' ? '' : 'Frame'
  };

  getActiveItems().push(newItem);
  selectedIds = [newItem.id];
  switchActiveTool('pointer');
  renderPage();

  if (createdType === 'text') {
    const dom = page.querySelector(`.item[data-id="${newItem.id}"]`);
    if (dom) { dom.contentEditable = 'true'; dom.focus(); }
  }
});

/* Control Palette & Typography Functions */
function switchCpView(mode) {
  document.getElementById('btnCharView').classList.toggle('active', mode === 'char');
  document.getElementById('btnParaView').classList.toggle('active', mode === 'para');
  document.getElementById('cpCharView').style.display = mode === 'char' ? 'flex' : 'none';
  document.getElementById('cpParaView').style.display = mode === 'para' ? 'flex' : 'none';
}

function applyFormat() {
  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => {
    if (!selectedIds.includes(it.id) || it.locked) return;
    it.font = document.getElementById('fontFamily').value;
    it.size = parseFloat(document.getElementById('fontSize').value) || 12;
    it.leading = parseFloat(document.getElementById('lineLeading').value) || 14.4;
    it.hScale = parseInt(document.getElementById('hScale').value, 10) || 100;
    it.rotate = parseInt(document.getElementById('rotateDeg').value, 10) || 0;
    it.skew = parseInt(document.getElementById('skewDeg').value, 10) || 0;
  });
  renderPage();
}

function applyParaProps() {
  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => {
    if (!selectedIds.includes(it.id) || it.locked) return;
    it.leftIndent = +document.getElementById('pLeftInd').value || 0;
    it.firstIndent = +document.getElementById('pFirstInd').value || 0;
    it.rightIndent = +document.getElementById('pRightInd').value || 0;
    it.spaceBefore = +document.getElementById('pSpaceBefore').value || 0;
    it.spaceAfter = +document.getElementById('pSpaceAfter').value || 0;
  });
  renderPage();
}

function applyTracking() {
  if (!selectedIds.length) return;
  pushUndo();
  const tr = parseFloat(document.getElementById('trackPreset').value) || 0;
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id) && !it.locked) it.tracking = tr; });
  renderPage();
}

function applyPos() {
  if (!selectedEl || selectedEl.item.locked) return;
  pushUndo();
  selectedEl.item.x = parseInt(document.getElementById('objX').value, 10) || 0;
  selectedEl.item.y = parseInt(document.getElementById('objY').value, 10) || 0;
  renderPage();
}

function applyDimensions() {
  if (!selectedEl || selectedEl.item.locked) return;
  pushUndo();
  const wVal = parseInt(document.getElementById('objW').value, 10);
  const hVal = parseInt(document.getElementById('objH').value, 10);
  if (wVal > 0) selectedEl.item.w = wVal;
  if (hVal > 0) selectedEl.item.h = hVal;
  renderPage();
}

function toggleProp(prop) {
  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id) && !it.locked) it[prop] = !it[prop]; });
  renderPage();
}
function toggleFlip(prop) { toggleProp(prop); }
function setAlign(al) {
  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id) && !it.locked) it.align = al; });
  renderPage();
}

function resetTypeStyle() {
  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => {
    if (selectedIds.includes(it.id) && !it.locked) {
      Object.assign(it, { bold: false, italic: false, underline: false, strike: false, reverse: false, allcaps: false, smallcaps: false, superscript: false, subscript: false });
    }
  });
  renderPage();
}

function applyParagraphStyle(name) {
  const st = state.styles[name];
  if (!st || !selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id) && !it.locked) Object.assign(it, st); });
  renderPage();
}

function applyList(mode) {
  if (!selectedEl || !selectedEl.item.text || selectedEl.item.locked) return;
  pushUndo();
  selectedEl.item.text = selectedEl.item.text.split('\n').map((line, i) => mode === 'bullet' ? `• ${line}` : `${i + 1}. ${line}`).join('\n');
  renderPage();
}

function applyDropCap() {
  if (!selectedEl || !selectedEl.item.text || selectedEl.item.locked) return;
  pushUndo();
  selectedEl.item.size = (selectedEl.item.size || 12) + 8;
  selectedEl.item.bold = true;
  renderPage();
}

function insertAutoPageNumMarker() {
  pushUndo();
  getActiveItems().push({
    id: Date.now() + Math.random(), type: 'text',
    text: state.isMaster ? 'LM' : formatPageNumber(state.currentPage + 1),
    x: state.marginInside, y: page.offsetHeight - state.marginBottom - 20,
    z: getActiveItems().length + 3, layer: state.activeLayer, bold: true
  });
  renderPage();
}

function convertFrameGraphic() {
  if (!selectedEl || selectedEl.item.locked) return;
  pushUndo();
  selectedEl.item.isFrame = !selectedEl.item.isFrame;
  renderPage();
}

function balanceColumns() {
  const txtItems = getActiveItems().filter(i => i.type === 'text' && !i.locked);
  if (txtItems.length < 2) return alert('Column balance साठी किमान २ मजकूर ब्लॉक्स असावेत.');
  const avgH = Math.round(txtItems.reduce((s, i) => s + (i.h || 100), 0) / txtItems.length);
  txtItems.forEach(i => i.h = avgH);
  renderPage();
}

function buildBooklet() {
  state.facingPages = true;
  alert(`Booklet Layout तयार झाले आहे (Total Pages: ${state.pages.length}, Facing Spreads Active).`);
  renderPage();
}

function saveForServiceProvider() {
  const report = [
    'ADOBE PAGEMAKER 7.0 - SERVICE PROVIDER REPORT',
    `Pages: ${state.pages.length} | Dimensions: ${state.width}x${state.height} pt`,
    `Active Layers: ${state.layers.map(l => l.name).join(', ')}`,
    `Linked Files: ${state.linksLog.length ? state.linksLog.map(l => l.name).join(', ') : 'None'}`
  ].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([report], { type: 'text/plain' }));
  a.download = 'ServiceProvider_Report.txt'; a.click();
}

function arrangeItem(dir) {
  if (!selectedIds.length) return;
  pushUndo();
  const zVals = getActiveItems().map(i => i.z || 3);
  getActiveItems().forEach(it => {
    if (!selectedIds.includes(it.id)) return;
    if (dir === 'front') it.z = Math.max(3, ...zVals) + 1;
    else if (dir === 'back') it.z = 2;
    else if (dir === 'forward') it.z = (it.z || 3) + 1;
    else if (dir === 'backward') it.z = Math.max(2, (it.z || 3) - 1);
  });
  renderPage();
}

function toggleLock() { getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) it.locked = !it.locked; }); renderPage(); }
function toggleNonPrinting() { getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) it.nonprinting = !it.nonprinting; }); renderPage(); }
function removeTransformations() { getActiveItems().forEach(it => { if (selectedIds.includes(it.id) && !it.locked) { it.rotate = 0; it.skew = 0; it.flipH = false; it.flipV = false; } }); renderPage(); }

function maskSelected() {
  if (selectedIds.length < 2) return alert('+ Multi दाबून किमान २ ऑब्जेक्ट्स निवडा.');
  pushUndo();
  const gid = 'mask_' + Date.now();
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) { it.groupId = gid; it.masked = true; } });
  renderPage();
}
function unmaskSelected() {
  pushUndo();
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) { it.groupId = null; it.masked = false; } });
  renderPage();
}
function groupSelected() {
  if (selectedIds.length < 2) return alert('+ Multi दाबून किमान २ ऑब्जेक्ट्स निवडा.');
  pushUndo();
  const gid = 'grp_' + Date.now();
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) it.groupId = gid; });
  renderPage();
}
function ungroupSelected() {
  pushUndo();
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) it.groupId = null; });
  renderPage();
}
function attachToFrame() {
  if (selectedIds.length < 2) return alert('+ Multi दाबून Frame आणि Content निवडा.');
  pushUndo();
  const chosen = getActiveItems().filter(it => selectedIds.includes(it.id));
  const frameObj = chosen.find(it => it.type.endsWith('Frame') || it.isFrame) || chosen[0];
  const contentObj = chosen.find(it => it.id !== frameObj.id);
  if (frameObj && contentObj) {
    frameObj.isFrame = true;
    contentObj.x = frameObj.x + 6; contentObj.y = frameObj.y + 6;
    contentObj.groupId = 'frame_' + frameObj.id; frameObj.groupId = 'frame_' + frameObj.id;
  }
  renderPage();
}
function separateFrame() { ungroupSelected(); }

function cutItem() { copyItem(); deleteSelected(); }
function copyItem() { if (selectedEl) clipboardItem = JSON.parse(JSON.stringify(selectedEl.item)); }
function pasteItem() {
  if (!clipboardItem) return;
  pushUndo();
  const c = JSON.parse(JSON.stringify(clipboardItem));
  c.id = Date.now() + Math.random(); c.x += 18; c.y += 18; c.locked = false;
  getActiveItems().push(c); selectedIds = [c.id]; renderPage();
}
function selectAllItems() { selectedIds = getActiveItems().map(i => i.id); updateSelectionVisuals(); }
function deselectAllItems() { selectedIds = []; selectedEl = null; updateSelectionVisuals(); }
function deleteSelected() {
  if (!selectedIds.length) return;
  pushUndo();
  const arr = getActiveItems();
  for (let i = arr.length - 1; i >= 0; i--) { if (selectedIds.includes(arr[i].id)) arr.splice(i, 1); }
  selectedIds = []; selectedEl = null; renderPage();
}

function placeExternalFile(e) {
  const file = e.target.files[0];
  if (!file) return;
  state.linksLog.push({ name: file.name, type: file.type || 'Text/RTF', page: state.currentPage + 1 });
  const reader = new FileReader();
  if (file.type.startsWith('image/')) {
    reader.onload = () => {
      pushUndo();
      const obj = { id: Date.now() + Math.random(), type: 'image', src: reader.result, x: state.marginInside + 10, y: state.marginTop + 10, w: 180, h: 130, z: getActiveItems().length + 3, layer: state.activeLayer };
      getActiveItems().push(obj); selectedIds = [obj.id]; renderPage();
    };
    reader.readAsDataURL(file);
  } else {
    reader.onload = () => {
      pushUndo();
      const obj = { id: Date.now() + Math.random(), type: 'text', text: reader.result.slice(0, 3000), x: state.marginInside + 10, y: state.marginTop + 10, w: 380, z: getActiveItems().length + 3, layer: state.activeLayer };
      getActiveItems().push(obj); selectedIds = [obj.id]; renderPage();
    };
    reader.readAsText(file);
  }
  e.target.value = '';
}

function clearGuides() { if (!state.lockGuides) { state.hGuides = []; state.vGuides = []; renderPage(); } }
function copyMasterGuides() { alert('Master Page गाईड्स लागू केले आहेत.'); renderPage(); }
function toggleLockGuides() { state.lockGuides = !state.lockGuides; document.getElementById('lockGuidesLabel').textContent = state.lockGuides ? 'ON' : 'OFF'; }
function toggleSnap() { state.snapToGuides = !state.snapToGuides; document.getElementById('snapLabel').textContent = state.snapToGuides ? 'ON' : 'OFF'; }

function newPublication() {
  if (confirm('नवीन Publication तयार करायचे का?')) {
    state.pages = [[]]; state.masterItems = []; state.currentPage = 0; state.isMaster = false; selectedIds = [];
    openDocSetup();
  }
}
function addPage() { state.pages.push([]); state.currentPage = state.pages.length - 1; state.isMaster = false; renderPage(); }
function removeCurrentPage() {
  if (state.isMaster || state.pages.length <= 1) return;
  state.pages.splice(state.currentPage, 1);
  state.currentPage = Math.max(0, state.currentPage - 1);
  renderPage();
}
function prevPage() { if (state.currentPage > 0) { state.currentPage--; renderPage(); } }
function nextPage() { if (state.currentPage < state.pages.length - 1) { state.currentPage++; renderPage(); } }
function goToPagePrompt() {
  const p = +prompt(`Go to Page (1 to ${state.pages.length}):`, state.currentPage + 1);
  if (p >= 1 && p <= state.pages.length) { state.isMaster = false; state.currentPage = p - 1; renderPage(); }
}
function switchToMaster() {
  state.isMaster = !state.isMaster;
  syncMasterButtons();
  renderPage();
}
function toggleAutoflow() {
  state.autoflow = !state.autoflow;
  document.getElementById('autoflowLabel').textContent = state.autoflow ? 'ON' : 'OFF';
}

function renderPageTabs() {
  const wrap = document.getElementById('pageTabs');
  wrap.innerHTML = '';
  state.pages.forEach((_, i) => {
    const b = document.createElement('button');
    b.className = 'pm-page-icon' + (!state.isMaster && state.currentPage === i ? ' active' : '');
    b.textContent = formatPageNumber(i + 1);
    b.onclick = () => {
      state.isMaster = false;
      syncMasterButtons();
      state.currentPage = i;
      renderPage();
    };
    wrap.appendChild(b);
  });
}

function setZoom(val) {
  const z = Math.min(4, Math.max(0.25, parseFloat(val) || 1));
  const sel = document.getElementById('zoomSelect');
  if (Array.from(sel.options).some(o => parseFloat(o.value) === z)) {
    sel.value = String(z);
  }
  document.getElementById('pageStage').style.transform = `scale(${z})`;
  renderPage();
}
function zoomStep(delta) {
  const cur = parseFloat(document.getElementById('zoomSelect').value) || 1;
  setZoom(cur + delta);
}

/* Dialog Modals */
function showModal(html) {
  document.getElementById('modalContent').innerHTML = html;
  document.getElementById('universalModal').style.display = 'flex';
}
function closeModal() { document.getElementById('universalModal').style.display = 'none'; }

const PAGE_SIZE_PRESETS = {
  a4:        { label: 'A4 (595 x 842)',        w: 595, h: 842 },
  letter:    { label: 'Letter (612 x 792)',    w: 612, h: 792 },
  legal:     { label: 'Legal (612 x 1008)',    w: 612, h: 1008 },
  tabloid:   { label: 'Tabloid (792 x 1224)',  w: 792, h: 1224 },
  a3:        { label: 'A3 (842 x 1191)',        w: 842, h: 1191 },
  a5:        { label: 'A5 (420 x 595)',        w: 420, h: 595 },
  a6:        { label: 'A6 (298 x 420)',        w: 298, h: 420 },
  executive: { label: 'Executive (522 x 756)', w: 522, h: 756 },
  b4:        { label: 'B4 (JIS) (729 x 1032)', w: 729, h: 1032 },
  b5:        { label: 'B5 (JIS) (516 x 729)',  w: 516, h: 729 },
  statement: { label: 'Statement (396 x 612)', w: 396, h: 612 }
};

function applyPresetSize(key) {
  const p = PAGE_SIZE_PRESETS[key];
  if (!p) return;
  document.getElementById('mW').value = p.w;
  document.getElementById('mH').value = p.h;
}

function openDocSetup() {
  const matchedKey = Object.keys(PAGE_SIZE_PRESETS).find(
    k => PAGE_SIZE_PRESETS[k].w === state.width && PAGE_SIZE_PRESETS[k].h === state.height
  ) || '';
  const optionsHtml = Object.entries(PAGE_SIZE_PRESETS)
    .map(([key, p]) => `<option value="${key}" ${matchedKey === key ? 'selected' : ''}>${p.label}</option>`)
    .join('');

  showModal(`
    <h3>Document Setup</h3>
    <div class="modal-row"><span>Page Size:</span>
      <select id="mPreset" onchange="applyPresetSize(this.value)">
        <option value="" ${!matchedKey ? 'selected' : ''}>Custom</option>
        ${optionsHtml}
      </select>
    </div>
    <div class="modal-row"><span>Dimensions:</span><span><input id="mW" type="number" value="${state.width}" style="width:65px"> x <input id="mH" type="number" value="${state.height}" style="width:65px"></span></div>
    <div class="modal-row"><span>Orientation:</span>
      <select id="mOrient"><option value="Tall" ${state.orientation==='Tall'?'selected':''}>Tall</option><option value="Wide" ${state.orientation==='Wide'?'selected':''}>Wide</option></select>
    </div>
    <div class="modal-row"><span>Facing Pages:</span><input id="mFacing" type="checkbox" ${state.facingPages?'checked':''}></div>
    <div class="modal-row"><span>Page # Style:</span>
      <select id="mNumStyle">
        <option value="arabic" ${state.pageNumStyle==='arabic'?'selected':''}>1, 2, 3</option>
        <option value="roman" ${state.pageNumStyle==='roman'?'selected':''}>i, ii, iii</option>
        <option value="alpha" ${state.pageNumStyle==='alpha'?'selected':''}>a, b, c</option>
      </select>
    </div>
    <div class="modal-row"><span>Inside / Outside Margin:</span><span><input id="mIn" type="number" value="${state.marginInside}" style="width:55px"> / <input id="mOut" type="number" value="${state.marginOutside}" style="width:55px"></span></div>
    <div class="modal-row"><span>Top / Bottom Margin:</span><span><input id="mTop" type="number" value="${state.marginTop}" style="width:55px"> / <input id="mBot" type="number" value="${state.marginBottom}" style="width:55px"></span></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="saveDocSetup()">OK</button></div>
  `);
}

function saveDocSetup() {
  pushUndo();
  state.width = +document.getElementById('mW').value || 595;
  state.height = +document.getElementById('mH').value || 842;
  state.orientation = document.getElementById('mOrient').value;
  state.facingPages = document.getElementById('mFacing').checked;
  state.pageNumStyle = document.getElementById('mNumStyle').value;
  // Keep 1" Inside (72) and 0.75" Outside/Top/Bottom (54) margin range across page sizes
  state.marginInside = +document.getElementById('mIn').value || 72;
  state.marginOutside = +document.getElementById('mOut').value || 54;
  state.marginTop = +document.getElementById('mTop').value || 54;
  state.marginBottom = +document.getElementById('mBot').value || 54;
  fitUnlockedItemsToCurrentPageMargin();
  closeModal();
  renderPage();
}

function openSortPagesModal() {
  showModal(`
    <h3>Sort Pages (ओढून क्रम बदला)</h3>
    <div class="sort-thumb-grid" id="sortGrid">
      ${state.pages.map((_, idx) => `<div class="sort-thumb" draggable="true" data-idx="${idx}">Page ${formatPageNumber(idx + 1)}</div>`).join('')}
    </div>
    <div class="modal-actions"><button onclick="closeModal();renderPage();">Done</button></div>
  `);
  let dragFrom = null;
  document.querySelectorAll('.sort-thumb').forEach(el => {
    el.ondragstart = () => { dragFrom = +el.dataset.idx; };
    el.ondragover = (e) => e.preventDefault();
    el.ondrop = () => {
      const dragTo = +el.dataset.idx;
      if (dragFrom !== null && dragFrom !== dragTo) {
        const moved = state.pages.splice(dragFrom, 1)[0];
        state.pages.splice(dragTo, 0, moved);
        openSortPagesModal();
      }
    };
  });
}

function openGridManagerModal() {
  showModal(`
    <h3>Grid Manager</h3>
    <div class="modal-row"><span>Columns:</span><input id="gmCols" type="number" min="1" max="8" value="${state.columns}" style="width:65px"></div>
    <div class="modal-row"><span>Horizontal Guides Count:</span><input id="gmRows" type="number" min="0" max="10" value="3" style="width:65px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="state.columns=+document.getElementById('gmCols').value||1;const r=+document.getElementById('gmRows').value||0;state.hGuides=[];for(let i=1;i<=r;i++)state.hGuides.push(Math.round((page.offsetHeight/(r+1))*i));closeModal();renderPage();">Apply Grid</button></div>
  `);
}

function openBookModal() {
  showModal(`
    <h3>Book Publication List</h3>
    ${state.bookChapters.map((c, idx) => `<div class="list-row"><span>${idx + 1}. ${c}</span></div>`).join('')}
    <div class="modal-row"><input id="bkName" type="text" placeholder="Chapter-2.pmd"><button onclick="const n=document.getElementById('bkName').value.trim();if(n){state.bookChapters.push(n);openBookModal();}">Insert</button></div>
    <div class="modal-actions"><button onclick="closeModal()">OK</button></div>
  `);
}

function openParagraphRulesModal() {
  if (!selectedEl || selectedEl.item.locked) return;
  showModal(`
    <h3>Paragraph Rules</h3>
    <div class="modal-row"><span>Rule Above (px):</span><input id="prTop" type="number" min="0" max="12" value="${selectedEl.item.ruleTop||0}" style="width:60px"></div>
    <div class="modal-row"><span>Rule Below (px):</span><input id="prBot" type="number" min="0" max="12" value="${selectedEl.item.ruleBottom||0}" style="width:60px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.ruleTop=+document.getElementById('prTop').value||0;selectedEl.item.ruleBottom=+document.getElementById('prBot').value||0;closeModal();renderPage();">OK</button></div>
  `);
}

function openIndentsModal() {
  showModal(`
    <h3>Indents / Tabs (Ctrl+I)</h3>
    <div class="modal-row"><span>Tab Alignment:</span>
      <select id="tabAlign"><option value="L">Left</option><option value="C">Center</option><option value="R">Right</option><option value="D">Decimal</option></select>
      <span>Leader:</span>
      <select id="tabLeader"><option value="none">None</option><option value="....">....</option><option value="----">----</option><option value="____">____</option></select>
    </div>
    <div class="tab-ruler-bar" id="tabRulerBar">
      ${state.tabStops.map(t => `<div class="tab-stop-pin" style="left:${t.pos}%">${t.type}</div>`).join('')}
    </div>
    <div class="modal-actions">
      <button onclick="state.tabStops=[];openIndentsModal();">Reset Tabs</button>
      <button onclick="if(selectedEl&&selectedEl.item.text&&!selectedEl.item.locked){const ld=document.getElementById('tabLeader').value;selectedEl.item.text+=(ld==='none'?'    ':ld);}closeModal();renderPage();">Insert Tab</button>
      <button onclick="closeModal()">Close</button>
    </div>
  `);
  document.getElementById('tabRulerBar').onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const pct = Math.round(((e.clientX - r.left) / r.width) * 100);
    state.tabStops.push({ pos: pct, type: document.getElementById('tabAlign').value });
    openIndentsModal();
  };
}

function openHyphenationModal() {
  showModal(`<h3>Hyphenation</h3><div class="modal-row"><span>Hyphenation:</span><select><option>On (Manual plus algorithm)</option><option>Off</option></select></div><div class="modal-actions"><button onclick="closeModal()">OK</button></div>`);
}

function openDefineColorsModal() {
  showModal(`
    <h3>Define Colors</h3>
    <div class="modal-row"><span>Color Name:</span><input id="dcName" type="text" value="Spot Blue"></div>
    <div class="modal-row"><span>Pick Color:</span><input id="dcHex" type="color" value="#0055ff"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const c=document.getElementById('dcHex').value;state.colors.push(c);applySwatch(c,'fill');closeModal();openFloatingDock('colors');">Save Color</button></div>
  `);
}

function openRunningHeadersModal() {
  showModal(`
    <h3>Running Headers & Footers</h3>
    <div class="modal-row"><span>Header Text:</span><input id="rhText" type="text" placeholder="Chapter Title"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const t=document.getElementById('rhText').value;if(t){state.masterItems.push({id:Date.now()+Math.random(),type:'text',text:t,x:state.marginInside,y:16,size:10,bold:true,z:3,layer:state.activeLayer});}closeModal();renderPage();">Apply to Master</button></div>
  `);
}

function openRecentModal() {
  showModal(`<h3>Recent Publications</h3>${state.recentFiles.map(f => `<div class="list-row"><span>${f}</span><button onclick="closeModal()">Open</button></div>`).join('')}<div class="modal-actions"><button onclick="closeModal()">Close</button></div>`);
}

function openDefineStylesModal() {
  showModal(`
    <h3>Define Styles</h3>
    ${Object.keys(state.styles).map(s => `<div class="list-row"><span>${s}</span><button onclick="applyParagraphStyle('${s}');closeModal();">Apply</button></div>`).join('')}
    <hr>
    <div class="modal-row"><span>New Style Name:</span><input id="nsName" type="text" placeholder="My Style"></div>
    <div class="modal-row"><span>Font Size:</span><input id="nsSize" type="number" value="16" style="width:60px"></div>
    <div class="modal-actions">
      <button onclick="closeModal()">Close</button>
      <button onclick="const n=document.getElementById('nsName').value.trim();if(n){state.styles[n]={font:'Tahoma, Arial, sans-serif',size:+document.getElementById('nsSize').value||16,leading:20,bold:true,italic:false,align:'left'};openDefineStylesModal();}">+ New Style</button>
    </div>
  `);
}

function openTOCModal() {
  showModal(`
    <h3>Create Table of Contents</h3>
    <div class="modal-row"><span>Title:</span><input id="tocTitle" type="text" value="Contents"></div>
    <div class="modal-row"><span>Format:</span><select id="tocFmt"><option value="after">Page number after entry</option><option value="before">Page number before entry</option><option value="none">No page number</option></select></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="runCreateTOC()">OK</button></div>
  `);
}
function runCreateTOC() {
  const title = document.getElementById('tocTitle').value || 'Contents';
  const fmt = document.getElementById('tocFmt').value;
  const lines = [];
  state.pages.forEach((p, idx) => p.filter(i => i.type === 'text').forEach(i => {
    const head = (i.text || '').split('\n')[0].slice(0, 32);
    if (!head) return;
    const pg = formatPageNumber(idx + 1);
    lines.push(fmt === 'before' ? `${pg} .... ${head}` : fmt === 'none' ? head : `${head} .... ${pg}`);
  }));
  pushUndo();
  getActiveItems().push({ id: Date.now() + Math.random(), type: 'text', text: `${title}\n${lines.join('\n') || 'Empty'}`, x: state.marginInside, y: state.marginTop, z: getActiveItems().length + 3, layer: state.activeLayer });
  closeModal(); renderPage();
}

function openIndexEntryModal() {
  const def = selectedEl && selectedEl.item.text ? selectedEl.item.text.slice(0, 28) : '';
  showModal(`
    <h3>Add Index Entry</h3>
    <div class="modal-row"><span>Topic:</span><input id="idxTopic" type="text" value="${def}"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const t=document.getElementById('idxTopic').value;if(t){state.indexEntries.push({topic:t,page:formatPageNumber(state.currentPage+1)});}closeModal();">Add</button></div>
  `);
}

function createIndexBlock() {
  const txt = state.indexEntries.length ? state.indexEntries.map(e => `${e.topic} .... ${e.page}`).join('\n') : 'No Index Entries.';
  pushUndo();
  getActiveItems().push({ id: Date.now() + Math.random(), type: 'text', text: `INDEX\n${txt}`, x: state.marginInside, y: state.marginTop, z: getActiveItems().length + 3, layer: state.activeLayer, bold: true });
  renderPage();
}

function openChangeCaseModal() {
  if (!selectedEl || !selectedEl.item.text || selectedEl.item.locked) return;
  showModal(`<h3>Change Case</h3><div class="modal-actions"><button onclick="selectedEl.item.text=selectedEl.item.text.toUpperCase();closeModal();renderPage();">UPPERCASE</button><button onclick="selectedEl.item.text=selectedEl.item.text.toLowerCase();closeModal();renderPage();">lowercase</button><button onclick="closeModal()">Cancel</button></div>`);
}

function openLinksManager() {
  showModal(`<h3>Links Manager</h3>${state.linksLog.length ? state.linksLog.map(l => `<div class="list-row"><span>${l.name}</span><span>Page ${l.page}</span></div>`).join('') : '<p>कोणतीही बाह्य फाईल लिंक केलेली नाही.</p>'}<div class="modal-actions"><button onclick="closeModal()">OK</button></div>`);
}

function openFrameOptionsModal() {
  if (!selectedEl || selectedEl.item.locked) return;
  showModal(`<h3>Frame Options</h3><div class="modal-row"><span>Inset Padding (px):</span><input id="frPad" type="number" value="6" style="width:60px"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.el.style.padding=document.getElementById('frPad').value+'px';closeModal();">OK</button></div>`);
}

function openColumnGuide() {
  showModal(`<h3>Column Guides</h3><div class="modal-row"><span>Columns:</span><input id="mCols" type="number" min="1" max="8" value="${state.columns}" style="width:65px"></div><div class="modal-row"><span>Space:</span><input id="mGap" type="number" min="0" max="60" value="${state.columnGap}" style="width:65px"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="state.columns=+document.getElementById('mCols').value||1;state.columnGap=+document.getElementById('mGap').value||12;closeModal();renderPage();">OK</button></div>`);
}

function openPolygonModal() {
  if (!selectedEl || selectedEl.item.locked) return;
  showModal(`<h3>Polygon Settings</h3><div class="modal-row"><span>Sides:</span><input id="pSides" type="number" min="3" max="24" value="${selectedEl.item.sides||6}" style="width:65px"></div><div class="modal-row"><span>Inset (%):</span><input id="pInset" type="number" min="0" max="80" value="${selectedEl.item.inset||0}" style="width:65px"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.sides=+document.getElementById('pSides').value||6;selectedEl.item.inset=+document.getElementById('pInset').value||0;closeModal();renderPage();">OK</button></div>`);
}

function openRoundedModal() {
  if (!selectedEl || selectedEl.item.locked) return;
  showModal(`<h3>Rounded Corners</h3><div class="modal-row"><span>Radius (px):</span><input id="rVal" type="number" min="0" max="90" value="${selectedEl.item.radius||12}" style="width:65px"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.radius=+document.getElementById('rVal').value||0;closeModal();renderPage();">OK</button></div>`);
}

function openTextWrapModal() {
  if (!selectedEl) return;
  showModal(`<h3>Text Wrap</h3><div class="modal-row"><span>Wrap Option:</span><select id="twOpt"><option value="true">Wrap around object</option><option value="false">No wrap</option></select></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.textWrap=document.getElementById('twOpt').value==='true';closeModal();renderPage();">OK</button></div>`);
}

function openFillStrokeModal() {
  if (!selectedEl || selectedEl.item.locked) return;
  showModal(`<h3>Fill and Stroke</h3><div class="modal-row"><span>Fill:</span><input id="fsFill" type="color" value="${selectedEl.item.fill||'#ffffff'}"></div><div class="modal-row"><span>Stroke:</span><input id="fsStroke" type="color" value="${selectedEl.item.stroke||'#000000'}"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.fill=document.getElementById('fsFill').value;selectedEl.item.stroke=document.getElementById('fsStroke').value;closeModal();renderPage();">OK</button></div>`);
}

function openPasteMultiple() {
  if (!clipboardItem) return alert('आधी ऑब्जेक्ट Copy करा.');
  showModal(`<h3>Paste Multiple</h3><div class="modal-row"><span>Copies:</span><input id="pmN" type="number" min="1" max="20" value="3" style="width:65px"></div><div class="modal-row"><span>X offset:</span><input id="pmX" type="number" value="20" style="width:65px"></div><div class="modal-row"><span>Y offset:</span><input id="pmY" type="number" value="20" style="width:65px"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="runPasteMult()">OK</button></div>`);
}
function runPasteMult() {
  const n = +document.getElementById('pmN').value || 1;
  const dx = +document.getElementById('pmX').value || 20;
  const dy = +document.getElementById('pmY').value || 20;
  pushUndo();
  for (let i = 1; i <= n; i++) {
    const c = JSON.parse(JSON.stringify(clipboardItem));
    c.id = Date.now() + Math.random(); c.x += dx * i; c.y += dy * i; c.locked = false;
    getActiveItems().push(c);
  }
  closeModal(); renderPage();
}

function openTableModal() {
  showModal(`<h3>Insert Adobe Table</h3><div class="modal-row"><span>Rows:</span><input id="tbR" type="number" min="1" max="15" value="3" style="width:65px"></div><div class="modal-row"><span>Columns:</span><input id="tbC" type="number" min="1" max="10" value="3" style="width:65px"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="pushUndo();getActiveItems().push({id:Date.now()+Math.random(),type:'table',rows:+document.getElementById('tbR').value||3,cols:+document.getElementById('tbC').value||3,x:state.marginInside+10,y:state.marginTop+10,w:320,h:120,z:getActiveItems().length+3,layer:state.activeLayer});closeModal();renderPage();">OK</button></div>`);
}

function openInsertPagesModal() {
  showModal(`<h3>Insert Pages</h3><div class="modal-row"><span>Pages:</span><input id="insN" type="number" min="1" max="30" value="1" style="width:65px"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const n=+document.getElementById('insN').value||1;for(let i=0;i<n;i++)state.pages.push([]);closeModal();renderPage();">Insert</button></div>`);
}
function openRemovePagesModal() {
  showModal(`<h3>Remove Pages</h3><div class="modal-row"><span>From:</span><input id="rmF" type="number" value="1" style="width:55px"><span>Through:</span><input id="rmT" type="number" value="1" style="width:55px"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const f=Math.max(1,+document.getElementById('rmF').value),t=Math.min(state.pages.length,+document.getElementById('rmT').value);if(state.pages.length-(t-f+1)>=1){state.pages.splice(f-1,t-f+1);state.currentPage=0;}closeModal();renderPage();">OK</button></div>`);
}
function openAlignObjectsModal() {
  showModal(`<h3>Align Objects</h3><div class="modal-actions"><button onclick="getActiveItems().forEach(i=>{if(!i.locked)i.x=state.marginInside;});closeModal();renderPage();">Align Left</button><button onclick="getActiveItems().forEach(i=>{if(!i.locked)i.y=state.marginTop;});closeModal();renderPage();">Align Top</button><button onclick="closeModal()">Close</button></div>`);
}
function openPreferences() { showModal(`<h3>Preferences</h3><p>1/16" Rulers | Snap: ${state.snapToGuides ? 'ON' : 'OFF'} | Auto-Save: Active</p><div class="modal-actions"><button onclick="closeModal()">OK</button></div>`); }

function triggerCleanPrintPreview() {
  savedSnapshot = JSON.stringify(state);
  persistLocal();
  if (document.activeElement && document.activeElement.isContentEditable) {
    document.activeElement.blur();
  }
  selectedIds = [];
  selectedEl = null;
  renderPage();
  setTimeout(() => { window.print(); }, 180);
}

function openPrintModal() {
  showModal(`<h3>Print / Save as PDF</h3><div class="modal-row"><span>Pages:</span><span>All (${state.pages.length}) — Clean Text Only</span></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="closeModal();triggerCleanPrintPreview();">Open PDF / Print</button></div>`);
}

function openFindChangeModal() { showModal(`<h3>Find / Change</h3><div class="modal-row"><span>Find:</span><input id="fW" type="text"></div><div class="modal-row"><span>Change to:</span><input id="rW" type="text"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const a=document.getElementById('fW').value,b=document.getElementById('rW').value;if(a)state.pages.forEach(p=>p.forEach(i=>{if(i.text&&!i.locked)i.text=i.text.split(a).join(b);}));closeModal();renderPage();">Change All</button></div>`); }
function openAboutModal() { showModal(`<h3>Adobe PageMaker® 7.0</h3><p>Touch & Desktop Publishing Web Studio.</p><div class="modal-actions"><button onclick="closeModal()">OK</button></div>`); }

function runWordCounter() {
  let w = 0;
  state.pages.forEach(p => p.forEach(i => { if (i.text) w += i.text.trim().split(/\s+/).filter(Boolean).length; }));
  alert(`Word Count: ${w}`);
}

function toggleStoryView() {
  storyMode = !storyMode;
  const se = document.getElementById('storyEditor'), pb = document.getElementById('pasteboard'), ta = document.getElementById('storyTextarea');
  if (storyMode) {
    ta.value = getActiveItems().filter(i => i.type === 'text').map(i => i.text).join('\n---\n');
    se.style.display = 'flex'; pb.style.display = 'none';
  } else {
    const parts = ta.value.split('\n---\n');
    const objs = getActiveItems().filter(i => i.type === 'text' && !i.locked);
    parts.forEach((t, idx) => { if (objs[idx]) objs[idx].text = t; });
    se.style.display = 'none'; pb.style.display = 'flex'; renderPage();
  }
}

function saveJSON() {
  triggerCleanPrintPreview();
}

function saveAsJSON() {
  const n = (prompt('File name:', 'Untitled-1') || 'Untitled-1').trim();
  const cleanName = n.replace(/\.pmd(\.json)?$/i, '') || 'Untitled-1';
  state.recentFiles.unshift(cleanName + '.pmd');
  document.title = `${cleanName} - Adobe PageMaker 7.0`;
  document.getElementById('docTitleText').textContent = `Adobe PageMaker 7.0 - [${cleanName}.pmd]`;
  triggerCleanPrintPreview();
}

function loadJSON(e) {
  const f = e.target.files[0]; if (!f) return;
  state.recentFiles.unshift(f.name);
  const r = new FileReader();
  r.onload = () => { try { Object.assign(state, JSON.parse(r.result)); savedSnapshot = JSON.stringify(state); renderPage(); } catch { alert('Invalid file'); } };
  r.readAsText(f);
}
function revertPublication() { Object.assign(state, JSON.parse(savedSnapshot)); renderPage(); }
function closePublication() {
  if (confirm('Publication बंद करून नवीन पेज उघडायचे का?')) { state.pages = [[]]; state.masterItems = []; state.currentPage = 0; selectedIds = []; renderPage(); }
}

/* Floating Palettes */
function togglePalette(id) { const el = document.getElementById(id); el.style.display = el.style.display === 'none' ? 'flex' : 'none'; }
function toggleAllPalettes() {
  allPalettesHidden = !allPalettesHidden;
  const d = allPalettesHidden ? 'none' : '';
  document.getElementById('toolPalette').style.display = d;
  document.getElementById('controlPalette').style.display = allPalettesHidden ? 'none' : 'flex';
  if (allPalettesHidden) document.getElementById('floatingDock').style.display = 'none';
}
function openFloatingDock(tab) {
  activeDockTab = tab;
  const dock = document.getElementById('floatingDock');
  dock.style.display = 'flex';
  document.getElementById('dockTitle').textContent = tab.toUpperCase();
  renderDock();
}
function applySwatch(col, target) {
  if (target === 'stroke') {
    state.activeStroke = col;
    getActiveItems().forEach(it => { if (selectedIds.includes(it.id) && !it.locked) it.stroke = col; });
  } else {
    state.activeFill = col;
    getActiveItems().forEach(it => { if (selectedIds.includes(it.id) && !it.locked) it.fill = col; });
  }
  renderPage();
}

function renderDock() {
  const body = document.getElementById('dockBody');
  if (!body) return;
  if (activeDockTab === 'colors') {
    body.innerHTML = `
      <div class="panel-box">
        <h4>Colors</h4>
        <div>Stroke: <b>${state.activeStroke}</b> | Fill: <b>${state.activeFill}</b></div>
        <div class="swatch-grid">
          ${state.colors.map(c => `<div class="swatch" style="background:${c}" onclick="applySwatch('${c}','fill')" oncontextmenu="event.preventDefault();applySwatch('${c}','stroke');"></div>`).join('')}
        </div>
        <button onclick="openDefineColorsModal()">+ New Color...</button>
      </div>
    `;
  } else if (activeDockTab === 'styles') {
    body.innerHTML = `
      <div class="panel-box">
        <h4>Styles</h4>
        ${Object.keys(state.styles).map(name => `<div class="list-row"><span>${name}</span><button onclick="applyParagraphStyle('${name}')">Apply</button></div>`).join('')}
        <button onclick="openDefineStylesModal()" style="margin-top:4px;">Define Styles...</button>
      </div>
    `;
  } else if (activeDockTab === 'layers') {
    body.innerHTML = `
      <div class="panel-box">
        <h4>Layers</h4>
        <button onclick="const n=prompt('Layer Name:','Layer '+(state.layers.length+1));if(n){state.layers.push({name:n,visible:true,locked:false});state.activeLayer=n;renderDock();}" style="margin-bottom:5px;">+ New Layer</button>
        ${state.layers.map((l, idx) => `
          <div class="list-row">
            <span>
              <input type="checkbox" ${l.visible?'checked':''} onchange="state.layers[${idx}].visible=this.checked;renderPage();">
              <input type="checkbox" ${l.locked?'checked':''} onchange="state.layers[${idx}].locked=this.checked;renderPage();"> 🔒 ${l.name}
            </span>
            <button onclick="state.activeLayer='${l.name}';renderDock();">${state.activeLayer===l.name?'Active':'Use'}</button>
          </div>
        `).join('')}
      </div>
    `;
  } else if (activeDockTab === 'library') {
    body.innerHTML = `
      <div class="panel-box">
        <h4>Library</h4>
        <button onclick="if(selectedEl){state.library.push(JSON.parse(JSON.stringify(selectedEl.item)));renderDock();}else alert('ऑब्जेक्ट निवडा.');" style="margin-bottom:5px;">+ Add Selected</button>
        ${state.library.map((it, i) => `<div class="list-row"><span>${it.type}</span><button onclick="const c=JSON.parse(JSON.stringify(state.library[${i}]));c.id=Date.now()+Math.random();c.x+=20;c.y+=20;c.locked=false;getActiveItems().push(c);renderPage();">Place</button></div>`).join('') || '<p>Library रिकामी आहे.</p>'}
      </div>
    `;
  } else if (activeDockTab === 'hyperlinks') {
    body.innerHTML = `
      <div class="panel-box">
        <h4>Hyperlinks</h4>
        <button onclick="const u=prompt('URL:','https://');if(u){state.hyperlinks.push(u);renderDock();}">+ New Link</button>
        ${state.hyperlinks.map(u => `<div class="list-row"><span>${u}</span></div>`).join('')}
      </div>
    `;
  } else if (activeDockTab === 'shortcuts') {
    body.innerHTML = `<div class="panel-box"><h4>Touch & Keyboard</h4><p>पेज साईज किंवा Tall/Wide बदलल्यावर मार्जिन 72 व 54 कायम राहून अनलॉक बॉक्सेस आपोआप फिट होतात.</p></div>`;
  } else {
    body.innerHTML = `<div class="panel-box"><h4>PageMaker 7.0 Touch Guide</h4><p>• बॉक्सवर दाबून धरून (Long-Press) Width/Height बदला किंवा गुलाबी मार्जिन / कॉलम मार्जिन फिट करा.</p></div>`;
  }
}

/* Keyboard Shortcuts + Arrow Nudge */
document.addEventListener('keydown', (e) => {
  const tag = document.activeElement && document.activeElement.tagName;
  if (document.activeElement && (document.activeElement.isContentEditable || tag === 'TEXTAREA' || tag === 'INPUT')) return;
  const k = e.key.toLowerCase();
  const ctrl = e.ctrlKey || e.metaKey;

  if (['arrowup','arrowdown','arrowleft','arrowright'].includes(k) && selectedIds.length) {
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    getActiveItems().forEach(it => {
      if (!selectedIds.includes(it.id) || it.locked) return;
      if (k === 'arrowup') it.y -= step;
      if (k === 'arrowdown') it.y += step;
      if (k === 'arrowleft') it.x -= step;
      if (k === 'arrowright') it.x += step;
    });
    renderPage();
    return;
  }

  if (e.key === 'Tab') { e.preventDefault(); toggleAllPalettes(); }
  else if (ctrl && e.altKey && k === 'p') { e.preventDefault(); insertAutoPageNumMarker(); }
  else if (ctrl && !e.shiftKey && k === 'n') { e.preventDefault(); newPublication(); }
  else if (ctrl && e.shiftKey && k === 'p') { e.preventDefault(); openDocSetup(); }
  else if (ctrl && !e.shiftKey && k === 's') { e.preventDefault(); saveJSON(); }
  else if (ctrl && e.shiftKey && k === 's') { e.preventDefault(); saveAsJSON(); }
  else if (ctrl && !e.shiftKey && k === 'd') { e.preventDefault(); document.getElementById('placeFileInput').click(); }
  else if (ctrl && e.shiftKey && k === 'd') { e.preventDefault(); openLinksManager(); }
  else if (ctrl && !e.shiftKey && k === 'p') { e.preventDefault(); openPrintModal(); }
  else if (ctrl && !e.shiftKey && k === 'z') { e.preventDefault(); undoAction(); }
  else if (ctrl && e.shiftKey && k === 'z') { e.preventDefault(); redoAction(); }
  else if (ctrl && !e.shiftKey && k === 'x') { e.preventDefault(); cutItem(); }
  else if (ctrl && !e.shiftKey && k === 'c') { copyItem(); }
  else if (ctrl && !e.shiftKey && k === 'v') { pasteItem(); }
  else if (ctrl && !e.shiftKey && k === 'a') { e.preventDefault(); selectAllItems(); }
  else if (ctrl && e.shiftKey && k === 'a') { e.preventDefault(); deselectAllItems(); }
  else if (ctrl && !e.shiftKey && k === 'e') { e.preventDefault(); toggleStoryView(); }
  else if (ctrl && e.altKey && k === 'g') { e.preventDefault(); goToPagePrompt(); }
  else if (ctrl && e.shiftKey && k === 'b') { e.preventDefault(); toggleProp('bold'); }
  else if (ctrl && !e.shiftKey && k === 'b') { e.preventDefault(); openFloatingDock('styles'); }
  else if (ctrl && e.shiftKey && k === 'i') { e.preventDefault(); toggleProp('italic'); }
  else if (ctrl && !e.shiftKey && k === 'i') { e.preventDefault(); openIndentsModal(); }
  else if (ctrl && e.shiftKey && k === 'u') { e.preventDefault(); toggleProp('underline'); }
  else if (ctrl && !e.shiftKey && k === 'u') { e.preventDefault(); openFillStrokeModal(); }
  else if (ctrl && !e.shiftKey && k === 'g') { e.preventDefault(); groupSelected(); }
  else if (ctrl && e.shiftKey && k === 'g') { e.preventDefault(); ungroupSelected(); }
  else if (ctrl && !e.shiftKey && k === 'l') { e.preventDefault(); toggleLock(); }
  else if (ctrl && !e.shiftKey && k === '6') { e.preventDefault(); maskSelected(); }
  else if (ctrl && e.shiftKey && k === '6') { e.preventDefault(); unmaskSelected(); }
  else if (ctrl && !e.shiftKey && k === '8') { e.preventDefault(); openFloatingDock('layers'); }
  else if (ctrl && e.shiftKey && k === '8') { e.preventDefault(); switchToMaster(); }
  else if (ctrl && !e.shiftKey && k === '9') { e.preventDefault(); openFloatingDock('hyperlinks'); }
  else if (ctrl && !e.shiftKey && k === 'j') { e.preventDefault(); openFloatingDock('colors'); }
  else if (ctrl && !e.shiftKey && k === 'f') { e.preventDefault(); openFindChangeModal(); }
  else if (ctrl && !e.shiftKey && k === 'y') { e.preventDefault(); openIndexEntryModal(); }
  else if (ctrl && (k === '=' || k === '+')) { e.preventDefault(); zoomStep(0.25); }
  else if (ctrl && k === '-') { e.preventDefault(); zoomStep(-0.25); }
  else if (ctrl && k === '0') { e.preventDefault(); setZoom(1); }
  else if (ctrl && k === '1') { e.preventDefault(); setZoom(1); }
  else if (ctrl && k === '2') { e.preventDefault(); setZoom(2); }
  else if (ctrl && k === '4') { e.preventDefault(); setZoom(4); }
  else if (ctrl && k === '5') { e.preventDefault(); setZoom(0.5); }
  else if (ctrl && k === '7') { e.preventDefault(); setZoom(0.75); }
  else if (e.key === 'Delete') { deleteSelected(); }
});

renderPage();
