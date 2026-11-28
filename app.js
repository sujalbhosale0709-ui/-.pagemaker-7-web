const state = {
  width: 595,
  height: 842,
  orientation: 'Tall',
  marginInside: 54,
  marginOutside: 36,
  marginTop: 36,
  marginBottom: 36,
  columns: 1,
  columnGap: 12,
  zeroX: 0,
  zeroY: 0,
  hGuides: [],
  vGuides: [],
  autoflow: false,
  isMaster: false,
  currentPage: 0,
  pages: [[]],
  masterItems: [],
  layers: [{ name: 'Default', visible: true }],
  activeLayer: 'Default',
  colors: ['#000000', '#ffffff', '#ff0000', '#008000', '#0000ff', '#ffff00', '#ff00ff', '#00ffff', '#808080', '#c0c0c0', '#800000', '#000080'],
  activeStroke: '#000000',
  activeFill: '#ffffff',
  library: [],
  hyperlinks: [],
  indexEntries: [],
  styles: {
    'Body text': { font: "'Times New Roman', serif", size: 12, leading: 14.4, bold: false, italic: false, align: 'left' },
    'Headline': { font: "Tahoma, Arial, sans-serif", size: 24, leading: 28.8, bold: true, italic: false, align: 'left' },
    'Subhead 1': { font: "Tahoma, Arial, sans-serif", size: 18, leading: 21.6, bold: true, italic: false, align: 'left' },
    'Subhead 2': { font: "Tahoma, Arial, sans-serif", size: 14, leading: 16.8, bold: true, italic: true, align: 'left' },
    'Caption': { font: "Tahoma, Arial, sans-serif", size: 10, leading: 12, bold: false, italic: true, align: 'left' }
  }
};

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

const page = document.getElementById('page');
const marginBox = document.getElementById('marginBox');
const pageNumBadge = document.getElementById('pageNumBadge');
const masterBanner = document.getElementById('masterBanner');

/* Draw Exact 1/16" Precision Rulers (15 sub-ticks between every 1 inch) */
function drawPrecisionRulers() {
  const topCanvas = document.getElementById('topRulerCanvas');
  const leftCanvas = document.getElementById('leftRulerCanvas');
  const pb = document.getElementById('pasteboard');
  const pageRect = page.getBoundingClientRect();
  const topRect = topCanvas.getBoundingClientRect();
  const leftRect = leftCanvas.getBoundingClientRect();

  topCanvas.width = topCanvas.parentElement.clientWidth - 20;
  topCanvas.height = 20;
  leftCanvas.width = 20;
  leftCanvas.height = leftCanvas.parentElement.clientHeight;

  const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
  const inchPx = 72 * zoom;
  const subPx = inchPx / 16;

  // Top Ruler
  const tCtx = topCanvas.getContext('2d');
  tCtx.clearRect(0, 0, topCanvas.width, 20);
  tCtx.fillStyle = '#000';
  tCtx.strokeStyle = '#000';
  tCtx.font = '9px Tahoma, Arial';

  const startX = (pageRect.left - topRect.left) + state.zeroX * zoom;
  const minTickX = Math.floor(-startX / subPx);
  const maxTickX = Math.ceil((topCanvas.width - startX) / subPx);

  for (let i = minTickX; i <= maxTickX; i++) {
    const x = Math.round(startX + i * subPx) + 0.5;
    const mod = ((i % 16) + 16) % 16;
    let tickH = 4;
    if (mod === 0) tickH = 18;
    else if (mod === 8) tickH = 12;
    else if (mod === 4 || mod === 12) tickH = 9;
    else if (mod % 2 === 0) tickH = 6;

    tCtx.beginPath();
    tCtx.moveTo(x, 20);
    tCtx.lineTo(x, 20 - tickH);
    tCtx.stroke();

    if (mod === 0) {
      const inchNum = Math.round(i / 16);
      tCtx.fillText(String(inchNum), x + 2, 10);
    }
  }

  // Left Ruler
  const lCtx = leftCanvas.getContext('2d');
  lCtx.clearRect(0, 0, 20, leftCanvas.height);
  lCtx.fillStyle = '#000';
  lCtx.strokeStyle = '#000';
  lCtx.font = '9px Tahoma, Arial';

  const startY = (pageRect.top - leftRect.top) + state.zeroY * zoom;
  const minTickY = Math.floor(-startY / subPx);
  const maxTickY = Math.ceil((leftCanvas.height - startY) / subPx);

  for (let i = minTickY; i <= maxTickY; i++) {
    const y = Math.round(startY + i * subPx) + 0.5;
    const mod = ((i % 16) + 16) % 16;
    let tickW = 4;
    if (mod === 0) tickW = 18;
    else if (mod === 8) tickW = 12;
    else if (mod === 4 || mod === 12) tickW = 9;
    else if (mod % 2 === 0) tickW = 6;

    lCtx.beginPath();
    lCtx.moveTo(20, y);
    lCtx.lineTo(20 - tickW, y);
    lCtx.stroke();

    if (mod === 0) {
      const inchNum = Math.round(i / 16);
      lCtx.fillText(String(inchNum), 2, y + 9);
    }
  }
}

function resetZeroPoint() {
  state.zeroX = 0;
  state.zeroY = 0;
  drawPrecisionRulers();
}

document.getElementById('pasteboard').addEventListener('scroll', drawPrecisionRulers);
window.addEventListener('resize', drawPrecisionRulers);

/* Drag Ruler Guides */
document.getElementById('topRulerCanvas').addEventListener('mousedown', () => {
  const rect = page.getBoundingClientRect();
  const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
  function onDrop(ev) {
    const y = Math.round((ev.clientY - rect.top) / zoom);
    if (y >= 0 && y <= page.offsetHeight) {
      state.hGuides.push(y);
      renderPage();
    }
    window.removeEventListener('mouseup', onDrop);
  }
  window.addEventListener('mouseup', onDrop);
});

document.getElementById('leftRulerCanvas').addEventListener('mousedown', () => {
  const rect = page.getBoundingClientRect();
  const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
  function onDrop(ev) {
    const x = Math.round((ev.clientX - rect.left) / zoom);
    if (x >= 0 && x <= page.offsetWidth) {
      state.vGuides.push(x);
      renderPage();
    }
    window.removeEventListener('mouseup', onDrop);
  }
  window.addEventListener('mouseup', onDrop);
});

function pushUndo() {
  undoStack.push(JSON.stringify({ pages: state.pages, masterItems: state.masterItems }));
  if (undoStack.length > 40) undoStack.shift();
  redoStack = [];
}

function undoAction() {
  if (!undoStack.length) return;
  redoStack.push(JSON.stringify({ pages: state.pages, masterItems: state.masterItems }));
  const prev = JSON.parse(undoStack.pop());
  state.pages = prev.pages;
  state.masterItems = prev.masterItems;
  selectedIds = [];
  selectedEl = null;
  renderPage();
}

function redoAction() {
  if (!redoStack.length) return;
  undoStack.push(JSON.stringify({ pages: state.pages, masterItems: state.masterItems }));
  const next = JSON.parse(redoStack.pop());
  state.pages = next.pages;
  state.masterItems = next.masterItems;
  selectedIds = [];
  selectedEl = null;
  renderPage();
}

function getActiveItems() {
  return state.isMaster ? state.masterItems : state.pages[state.currentPage];
}

function makePolygonClip(sides = 6, inset = 0) {
  const pts = [];
  const total = sides * 2;
  for (let i = 0; i < total; i++) {
    const r = (i % 2 === 0) ? 50 : 50 * (1 - inset / 100);
    const angle = (Math.PI * 2 * i) / total - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(angle)).toFixed(1)}% ${(50 + r * Math.sin(angle)).toFixed(1)}%`);
  }
  return `polygon(${pts.join(', ')})`;
}

function renderPage() {
  const w = state.orientation === 'Tall' ? state.width : state.height;
  const h = state.orientation === 'Tall' ? state.height : state.width;
  page.style.width = w + 'px';
  page.style.height = h + 'px';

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
      if (i > 0) {
        const g1 = document.createElement('div');
        g1.className = 'column-guide';
        g1.style.left = leftPos + 'px';
        page.appendChild(g1);
      }
      if (i < state.columns - 1) {
        const g2 = document.createElement('div');
        g2.className = 'column-guide';
        g2.style.left = (leftPos + colW) + 'px';
        page.appendChild(g2);
      }
    }
  }

  state.hGuides.forEach(yPos => {
    const hg = document.createElement('div');
    hg.className = 'ruler-guide-h';
    hg.style.top = yPos + 'px';
    page.appendChild(hg);
  });
  state.vGuides.forEach(xPos => {
    const vg = document.createElement('div');
    vg.className = 'ruler-guide-v';
    vg.style.left = xPos + 'px';
    page.appendChild(vg);
  });

  masterBanner.style.display = state.isMaster ? 'block' : 'none';
  pageNumBadge.textContent = state.isMaster ? 'LM / RM' : `${state.currentPage + 1}`;

  page.querySelectorAll('.item').forEach(n => n.remove());
  selectedEl = null;

  const visibleLayers = new Set(state.layers.filter(l => l.visible).map(l => l.name));

  if (!state.isMaster) {
    state.masterItems.forEach(item => {
      if (!visibleLayers.has(item.layer || 'Default')) return;
      page.appendChild(createDomItem(item, true));
    });
  }

  getActiveItems().forEach(item => {
    if (!visibleLayers.has(item.layer || 'Default')) return;
    const dom = createDomItem(item, false);
    if (selectedIds.includes(item.id)) {
      dom.classList.add('selected');
      selectedEl = { el: dom, item };
    }
    page.appendChild(dom);
  });

  const zoomPct = Math.round((parseFloat(document.getElementById('zoomSelect').value) || 1) * 100);
  document.getElementById('statusBar').textContent =
    `${state.isMaster ? 'Master Page' : 'Page ' + (state.currentPage + 1) + ' of ' + state.pages.length} | ${zoomPct}%`;

  renderPageTabs();
  renderDock();
  requestAnimationFrame(drawPrecisionRulers);
}

function createDomItem(item, isMasterGhost) {
  const el = document.createElement(item.type === 'image' ? 'img' : 'div');
  const isFrame = item.type.endsWith('Frame') || item.isFrame;
  el.className = `item ${item.type}-item` +
    (isFrame ? ' frame-item' : '') +
    (item.locked ? ' locked' : '') +
    (item.nonprinting ? ' nonprinting' : '') +
    (item.textWrap ? ' text-wrap' : '') +
    (item.masked ? ' masked' : '');

  el.dataset.id = item.id;
  el.style.left = item.x + 'px';
  el.style.top = item.y + 'px';
  if (item.w) el.style.width = item.w + 'px';
  if (item.h) el.style.height = item.h + 'px';
  if (item.rotate) el.style.transform = `rotate(${item.rotate}deg)`;
  el.style.zIndex = item.z || 3;

  if (isMasterGhost) {
    el.style.pointerEvents = 'none';
    el.style.opacity = '0.85';
  }

  if (item.type === 'image') {
    el.src = item.src;
  } else if (item.type === 'table') {
    let html = '<table>';
    for (let r = 0; r < (item.rows || 3); r++) {
      html += '<tr>';
      for (let c = 0; c < (item.cols || 3); c++) {
        html += `<td contenteditable="true">R${r + 1}C${c + 1}</td>`;
      }
      html += '</tr>';
    }
    html += '</table>';
    el.innerHTML = html;
  } else if (item.type === 'text' || isFrame) {
    el.textContent = item.text || (isFrame ? 'Frame' : 'मजकूर येथे लिहा');
    el.style.color = item.reverse ? '#ffffff' : (item.stroke || '#000000');
    if (item.reverse) el.style.background = '#000000';
    el.style.fontFamily = item.font || "'Times New Roman', serif";
    el.style.fontSize = (item.size || 12) + 'px';
    el.style.lineHeight = (item.leading || 14.4) + 'px';
    el.style.letterSpacing = (item.tracking || 0) + 'px';
    el.style.fontWeight = item.bold ? 'bold' : 'normal';
    el.style.fontStyle = item.italic ? 'italic' : 'normal';
    el.style.textDecoration = [
      item.underline ? 'underline' : '',
      item.strike ? 'line-through' : ''
    ].filter(Boolean).join(' ') || 'none';
    el.style.textTransform = item.allcaps ? 'uppercase' : 'none';
    el.style.textAlign = item.align || 'left';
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
    const handle = document.createElement('div');
    handle.className = 'resize-handle';
    handle.addEventListener('mousedown', (e) => {
      if (item.locked) return;
      e.stopPropagation();
      pushUndo();
      const startX = e.clientX, startY = e.clientY;
      const rect = el.getBoundingClientRect();
      const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
      const startW = rect.width / zoom;
      const startH = rect.height / zoom;

      function onResize(ev) {
        item.w = Math.max(20, Math.round(startW + (ev.clientX - startX) / zoom));
        item.h = Math.max(10, Math.round(startH + (ev.clientY - startY) / zoom));
        el.style.width = item.w + 'px';
        el.style.height = item.h + 'px';
        document.getElementById('objW').value = item.w;
        document.getElementById('objH').value = item.h;
      }
      function onStop() {
        window.removeEventListener('mousemove', onResize);
        window.removeEventListener('mouseup', onStop);
      }
      window.addEventListener('mousemove', onResize);
      window.addEventListener('mouseup', onStop);
    });
    el.appendChild(handle);

    el.addEventListener('mousedown', (e) => {
      if (currentTool !== 'pointer' && currentTool !== 'rotate' && currentTool !== 'crop') return;
      if (el.isContentEditable) return;
      e.stopPropagation();

      if (e.shiftKey) {
        if (selectedIds.includes(item.id)) {
          selectedIds = selectedIds.filter(id => id !== item.id);
        } else {
          selectedIds.push(item.id);
        }
      } else if (item.groupId) {
        selectedIds = getActiveItems().filter(i => i.groupId === item.groupId).map(i => i.id);
      } else if (!selectedIds.includes(item.id)) {
        selectedIds = [item.id];
      }

      renderPage();
      const activeDom = page.querySelector(`.item[data-id="${item.id}"]`);
      if (activeDom) {
        selectedEl = { el: activeDom, item };
        document.getElementById('objX').value = item.x;
        document.getElementById('objY').value = item.y;
        document.getElementById('objW').value = item.w || '';
        document.getElementById('objH').value = item.h || '';
        document.getElementById('rotateDeg').value = item.rotate || 0;
      }

      if (item.locked) return;
      pushUndo();

      const startX = e.clientX, startY = e.clientY;
      const origRot = item.rotate || 0;
      const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
      const movingItems = getActiveItems().filter(i => selectedIds.includes(i.id)).map(i => ({
        item: i,
        origX: i.x,
        origY: i.y,
        dom: page.querySelector(`.item[data-id="${i.id}"]`)
      }));

      function onMove(ev) {
        if (currentTool === 'rotate') {
          item.rotate = Math.round(origRot + (ev.clientX - startX));
          if (selectedEl) selectedEl.el.style.transform = `rotate(${item.rotate}deg)`;
          document.getElementById('rotateDeg').value = item.rotate;
        } else if (currentTool === 'crop') {
          item.w = Math.max(24, Math.round((item.w || 150) + (ev.clientX - startX) / zoom));
          item.h = Math.max(20, Math.round((item.h || 95) + (ev.clientY - startY) / zoom));
          if (selectedEl) {
            selectedEl.el.style.overflow = 'hidden';
            selectedEl.el.style.width = item.w + 'px';
            selectedEl.el.style.height = item.h + 'px';
          }
        } else {
          const dx = Math.round((ev.clientX - startX) / zoom);
          const dy = Math.round((ev.clientY - startY) / zoom);
          movingItems.forEach(m => {
            m.item.x = m.origX + dx;
            m.item.y = m.origY + dy;
            if (m.dom) {
              m.dom.style.left = m.item.x + 'px';
              m.dom.style.top = m.item.y + 'px';
            }
          });
          document.getElementById('objX').value = item.x;
          document.getElementById('objY').value = item.y;
        }
      }
      function onUp() {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });

    if (item.type === 'text' || isFrame) {
      el.addEventListener('dblclick', (e) => {
        if (item.locked) return;
        e.stopPropagation();
        el.contentEditable = 'true';
        el.focus();
      });
      el.addEventListener('blur', () => {
        el.contentEditable = 'false';
        item.text = el.textContent;
      });
    }
  }

  return el;
}

document.querySelectorAll('.tool-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentTool = btn.dataset.tool;
    document.getElementById('cpModeBadge').textContent = currentTool === 'text' ? 'T' : '↖';
  });
});

page.addEventListener('mousedown', (e) => {
  if (e.target !== page && e.target !== marginBox && e.target !== pageNumBadge) return;
  if (currentTool === 'pointer' || currentTool === 'hand' || currentTool === 'rotate' || currentTool === 'crop') {
    selectedIds = [];
    selectedEl = null;
    renderPage();
    return;
  }
  if (currentTool === 'zoom') {
    zoomStep(0.25);
    return;
  }

  pushUndo();
  const rect = page.getBoundingClientRect();
  const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
  const x = Math.round((e.clientX - rect.left) / zoom);
  const y = Math.round((e.clientY - rect.top) / zoom);

  const newItem = {
    id: Date.now() + Math.random(),
    type: currentTool,
    x, y,
    w: currentTool === 'cline' ? 200 : undefined,
    h: currentTool === 'cline' ? 2 : undefined,
    z: getActiveItems().length + 3,
    layer: state.activeLayer,
    stroke: state.activeStroke,
    fill: state.activeFill,
    font: document.getElementById('fontFamily').value,
    size: parseFloat(document.getElementById('fontSize').value) || 12,
    leading: parseFloat(document.getElementById('lineLeading').value) || 14.4,
    tracking: parseFloat(document.getElementById('trackPreset').value) || 0,
    rotate: parseInt(document.getElementById('rotateDeg').value, 10) || 0,
    sides: 6,
    inset: 0,
    text: currentTool === 'text' ? 'मजकूर येथे लिहा' : 'Frame'
  };

  getActiveItems().push(newItem);
  selectedIds = [newItem.id];
  renderPage();
  document.querySelector('.tool-btn[data-tool="pointer"]').click();
});

function applyFormat() {
  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => {
    if (!selectedIds.includes(it.id) || it.locked) return;
    it.font = document.getElementById('fontFamily').value;
    it.size = parseFloat(document.getElementById('fontSize').value) || 12;
    it.leading = parseFloat(document.getElementById('lineLeading').value) || 14.4;
    it.rotate = parseInt(document.getElementById('rotateDeg').value, 10) || 0;
  });
  renderPage();
}

function applyTracking() {
  if (!selectedIds.length) return;
  pushUndo();
  const tr = parseFloat(document.getElementById('trackPreset').value) || 0;
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) it.tracking = tr; });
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
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) it[prop] = !it[prop]; });
  renderPage();
}

function setAlign(al) {
  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) it.align = al; });
  renderPage();
}

function resetTypeStyle() {
  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => {
    if (selectedIds.includes(it.id)) {
      Object.assign(it, { bold: false, italic: false, underline: false, strike: false, reverse: false, allcaps: false });
    }
  });
  renderPage();
}

function applyParagraphStyle(name) {
  const st = state.styles[name];
  if (!st || !selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) Object.assign(it, st); });
  renderPage();
}

function applyList(mode) {
  if (!selectedEl || !selectedEl.item.text) return;
  pushUndo();
  selectedEl.item.text = selectedEl.item.text.split('\n').map((line, i) => mode === 'bullet' ? `• ${line}` : `${i + 1}. ${line}`).join('\n');
  renderPage();
}

function applyDropCap() {
  if (!selectedEl || !selectedEl.item.text) return;
  pushUndo();
  selectedEl.item.size = (selectedEl.item.size || 12) + 8;
  selectedEl.item.bold = true;
  renderPage();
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
function removeTransformations() { getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) it.rotate = 0; }); renderPage(); }

function maskSelected() {
  if (selectedIds.length < 2) return alert('Shift दाबून किमान २ ऑब्जेक्ट्स निवडा.');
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
  if (selectedIds.length < 2) return alert('Shift दाबून किमान २ ऑब्जेक्ट्स निवडा.');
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
  if (selectedIds.length < 2) return alert('Shift दाबून Frame आणि Content निवडा.');
  pushUndo();
  const chosen = getActiveItems().filter(it => selectedIds.includes(it.id));
  const frameObj = chosen.find(it => it.type.endsWith('Frame') || it.isFrame) || chosen[0];
  const contentObj = chosen.find(it => it.id !== frameObj.id);
  if (frameObj && contentObj) {
    frameObj.isFrame = true;
    contentObj.x = frameObj.x + 6;
    contentObj.y = frameObj.y + 6;
    contentObj.groupId = 'frame_' + frameObj.id;
    frameObj.groupId = 'frame_' + frameObj.id;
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
  c.id = Date.now() + Math.random();
  c.x += 18; c.y += 18;
  getActiveItems().push(c);
  selectedIds = [c.id];
  renderPage();
}
function selectAllItems() { selectedIds = getActiveItems().map(i => i.id); renderPage(); }
function deselectAllItems() { selectedIds = []; selectedEl = null; renderPage(); }
function deleteSelected() {
  if (!selectedIds.length) return;
  pushUndo();
  const arr = getActiveItems();
  for (let i = arr.length - 1; i >= 0; i--) {
    if (selectedIds.includes(arr[i].id)) arr.splice(i, 1);
  }
  selectedIds = [];
  selectedEl = null;
  renderPage();
}

function placeExternalFile(e) {
  const file = e.target.files[0];
  if (!file) return;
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
      const obj = { id: Date.now() + Math.random(), type: 'text', text: reader.result.slice(0, 2500), x: state.marginInside + 10, y: state.marginTop + 10, w: 380, z: getActiveItems().length + 3, layer: state.activeLayer };
      getActiveItems().push(obj); selectedIds = [obj.id]; renderPage();
    };
    reader.readAsText(file);
  }
  e.target.value = '';
}

function clearGuides() { state.hGuides = []; state.vGuides = []; renderPage(); }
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
  document.getElementById('btnMaster').classList.toggle('active', state.isMaster);
  renderPage();
}
function toggleAutoflow() {
  state.autoflow = !state.autoflow;
  document.getElementById('autoflowLabel').textContent = state.autoflow ? 'ON' : 'OFF';
}

/* Folded-Corner Page Strip (Exact Screenshot Style) */
function renderPageTabs() {
  const wrap = document.getElementById('pageTabs');
  wrap.innerHTML = '';
  state.pages.forEach((_, i) => {
    const b = document.createElement('button');
    b.className = 'pm-page-icon' + (!state.isMaster && state.currentPage === i ? ' active' : '');
    b.textContent = i + 1;
    b.onclick = () => {
      state.isMaster = false;
      document.getElementById('btnMaster').classList.remove('active');
      state.currentPage = i;
      renderPage();
    };
    wrap.appendChild(b);
  });
}

function setZoom(val) {
  const z = Math.min(4, Math.max(0.25, parseFloat(val) || 1));
  document.getElementById('zoomSelect').value = String(z);
  document.getElementById('pageStage').style.transform = `scale(${z})`;
  renderPage();
}
function zoomStep(delta) {
  const cur = parseFloat(document.getElementById('zoomSelect').value) || 1;
  setZoom(cur + delta);
}

/* Modals */
function showModal(html) {
  document.getElementById('modalContent').innerHTML = html;
  document.getElementById('universalModal').style.display = 'flex';
}
function closeModal() { document.getElementById('universalModal').style.display = 'none'; }

function openDocSetup() {
  showModal(`
    <h3>Document Setup</h3>
    <div class="modal-row"><span>Page Size:</span>
      <select onchange="document.getElementById('mW').value=this.value==='a4'?595:612;document.getElementById('mH').value=this.value==='a4'?842:792;">
        <option value="a4">A4 (595 x 842)</option>
        <option value="letter">Letter (612 x 792)</option>
      </select>
    </div>
    <div class="modal-row"><span>Dimensions:</span><span><input id="mW" type="number" value="${state.width}" style="width:65px"> x <input id="mH" type="number" value="${state.height}" style="width:65px"></span></div>
    <div class="modal-row"><span>Orientation:</span>
      <select id="mOrient"><option value="Tall" ${state.orientation==='Tall'?'selected':''}>Tall</option><option value="Wide" ${state.orientation==='Wide'?'selected':''}>Wide</option></select>
    </div>
    <div class="modal-row"><span>Inside / Outside Margin:</span><span><input id="mIn" type="number" value="${state.marginInside}" style="width:55px"> / <input id="mOut" type="number" value="${state.marginOutside}" style="width:55px"></span></div>
    <div class="modal-row"><span>Top / Bottom Margin:</span><span><input id="mTop" type="number" value="${state.marginTop}" style="width:55px"> / <input id="mBot" type="number" value="${state.marginBottom}" style="width:55px"></span></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="saveDocSetup()">OK</button></div>
  `);
}
function saveDocSetup() {
  state.width = +document.getElementById('mW').value || 595;
  state.height = +document.getElementById('mH').value || 842;
  state.orientation = document.getElementById('mOrient').value;
  state.marginInside = +document.getElementById('mIn').value || 36;
  state.marginOutside = +document.getElementById('mOut').value || 36;
  state.marginTop = +document.getElementById('mTop').value || 36;
  state.marginBottom = +document.getElementById('mBot').value || 36;
  closeModal(); renderPage();
}

function openColumnGuide() {
  showModal(`
    <h3>Column Guides</h3>
    <div class="modal-row"><span>Number of columns:</span><input id="mCols" type="number" min="1" max="8" value="${state.columns}" style="width:65px"></div>
    <div class="modal-row"><span>Space between columns:</span><input id="mGap" type="number" min="0" max="60" value="${state.columnGap}" style="width:65px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="state.columns=+document.getElementById('mCols').value||1;state.columnGap=+document.getElementById('mGap').value||12;closeModal();renderPage();">OK</button></div>
  `);
}

function openPolygonModal() {
  if (!selectedEl) return;
  showModal(`
    <h3>Polygon Settings</h3>
    <div class="modal-row"><span>Number of sides:</span><input id="pSides" type="number" min="3" max="24" value="${selectedEl.item.sides||6}" style="width:65px"></div>
    <div class="modal-row"><span>Star inset (%):</span><input id="pInset" type="number" min="0" max="80" value="${selectedEl.item.inset||0}" style="width:65px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.sides=+document.getElementById('pSides').value||6;selectedEl.item.inset=+document.getElementById('pInset').value||0;closeModal();renderPage();">OK</button></div>
  `);
}

function openRoundedModal() {
  if (!selectedEl) return;
  showModal(`
    <h3>Rounded Corners</h3>
    <div class="modal-row"><span>Corner Radius (px):</span><input id="rVal" type="number" min="0" max="90" value="${selectedEl.item.radius||12}" style="width:65px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.radius=+document.getElementById('rVal').value||0;closeModal();renderPage();">OK</button></div>
  `);
}

function openTextWrapModal() {
  if (!selectedEl) return;
  showModal(`
    <h3>Text Wrap</h3>
    <div class="modal-row"><span>Wrap Option:</span><select id="twOpt"><option value="true">Wrap around object</option><option value="false">No wrap</option></select></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.textWrap=document.getElementById('twOpt').value==='true';closeModal();renderPage();">OK</button></div>
  `);
}

function openFillStrokeModal() {
  if (!selectedEl) return;
  showModal(`
    <h3>Fill and Stroke</h3>
    <div class="modal-row"><span>Fill:</span><input id="fsFill" type="color" value="${selectedEl.item.fill||'#ffffff'}"></div>
    <div class="modal-row"><span>Stroke:</span><input id="fsStroke" type="color" value="${selectedEl.item.stroke||'#000000'}"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.fill=document.getElementById('fsFill').value;selectedEl.item.stroke=document.getElementById('fsStroke').value;closeModal();renderPage();">OK</button></div>
  `);
}

function openPasteMultiple() {
  if (!clipboardItem) return alert('आधी ऑब्जेक्ट Copy करा.');
  showModal(`
    <h3>Paste Multiple</h3>
    <div class="modal-row"><span>Copies:</span><input id="pmN" type="number" min="1" max="20" value="3" style="width:65px"></div>
    <div class="modal-row"><span>Horizontal offset:</span><input id="pmX" type="number" value="20" style="width:65px"></div>
    <div class="modal-row"><span>Vertical offset:</span><input id="pmY" type="number" value="20" style="width:65px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="runPasteMult()">OK</button></div>
  `);
}
function runPasteMult() {
  const n = +document.getElementById('pmN').value || 1;
  const dx = +document.getElementById('pmX').value || 20;
  const dy = +document.getElementById('pmY').value || 20;
  pushUndo();
  for (let i = 1; i <= n; i++) {
    const c = JSON.parse(JSON.stringify(clipboardItem));
    c.id = Date.now() + Math.random(); c.x += dx * i; c.y += dy * i;
    getActiveItems().push(c);
  }
  closeModal(); renderPage();
}

function openTableModal() {
  showModal(`
    <h3>Insert Adobe Table</h3>
    <div class="modal-row"><span>Rows:</span><input id="tbR" type="number" min="1" max="15" value="3" style="width:65px"></div>
    <div class="modal-row"><span>Columns:</span><input id="tbC" type="number" min="1" max="10" value="3" style="width:65px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="pushUndo();getActiveItems().push({id:Date.now()+Math.random(),type:'table',rows:+document.getElementById('tbR').value||3,cols:+document.getElementById('tbC').value||3,x:state.marginInside+10,y:state.marginTop+10,w:320,h:120,z:getActiveItems().length+3,layer:state.activeLayer});closeModal();renderPage();">OK</button></div>
  `);
}

function openInsertPagesModal() {
  showModal(`<h3>Insert Pages</h3><div class="modal-row"><span>Pages:</span><input id="insN" type="number" min="1" max="30" value="1" style="width:65px"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const n=+document.getElementById('insN').value||1;for(let i=0;i<n;i++)state.pages.push([]);closeModal();renderPage();">Insert</button></div>`);
}
function openRemovePagesModal() {
  showModal(`<h3>Remove Pages</h3><div class="modal-row"><span>From:</span><input id="rmF" type="number" value="1" style="width:55px"><span>Through:</span><input id="rmT" type="number" value="1" style="width:55px"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const f=Math.max(1,+document.getElementById('rmF').value),t=Math.min(state.pages.length,+document.getElementById('rmT').value);if(state.pages.length-(t-f+1)>=1){state.pages.splice(f-1,t-f+1);state.currentPage=0;}closeModal();renderPage();">OK</button></div>`);
}
function openSortPagesModal() {
  showModal(`<h3>Sort Pages</h3><p>Total Pages: ${state.pages.length}</p><div class="modal-actions"><button onclick="state.pages.reverse();closeModal();renderPage();">Reverse Order</button><button onclick="closeModal()">OK</button></div>`);
}
function openAlignObjectsModal() {
  showModal(`<h3>Align Objects</h3><div class="modal-actions"><button onclick="getActiveItems().forEach(i=>i.x=state.marginInside);closeModal();renderPage();">Align Left</button><button onclick="getActiveItems().forEach(i=>i.y=state.marginTop);closeModal();renderPage();">Align Top</button><button onclick="closeModal()">Close</button></div>`);
}
function openIndentsModal() {
  if (!selectedEl) return;
  showModal(`<h3>Indents / Tabs</h3><div class="modal-actions"><button onclick="selectedEl.item.text='    '+(selectedEl.item.text||'');closeModal();renderPage();">Add Tab Indent</button><button onclick="closeModal()">Cancel</button></div>`);
}
function openDefineStylesModal() {
  showModal(`<h3>Define Styles</h3><p>Body text, Headline, Subhead 1, Subhead 2, Caption हे स्टाईल्स Window → Show Styles (Ctrl+B) मधून लागू करता येतात.</p><div class="modal-actions"><button onclick="closeModal()">OK</button></div>`);
}
function openPreferences() {
  showModal(`<h3>Preferences</h3><p>Measurements in: Inches (1/16" ticks) | Zero Point: Active</p><div class="modal-actions"><button onclick="closeModal()">OK</button></div>`);
}
function openPrintModal() {
  showModal(`<h3>Print Document</h3><div class="modal-row"><span>Pages:</span><span>All (${state.pages.length})</span></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="closeModal();setTimeout(()=>window.print(),150);">Print</button></div>`);
}
function openFindChangeModal() {
  showModal(`<h3>Find / Change</h3><div class="modal-row"><span>Find:</span><input id="fW" type="text"></div><div class="modal-row"><span>Change to:</span><input id="rW" type="text"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const a=document.getElementById('fW').value,b=document.getElementById('rW').value;if(a)state.pages.forEach(p=>p.forEach(i=>{if(i.text)i.text=i.text.split(a).join(b);}));closeModal();renderPage();">Change All</button></div>`);
}
function openAboutModal() { showModal(`<h3>Adobe PageMaker® 7.0</h3><p>Desktop Publishing Studio — Complete A to Z Workspace.</p><div class="modal-actions"><button onclick="closeModal()">OK</button></div>`); }

/* Utilities */
function runWordCounter() {
  let w = 0;
  state.pages.forEach(p => p.forEach(i => { if (i.text) w += i.text.trim().split(/\s+/).filter(Boolean).length; }));
  alert(`Word Count: ${w}`);
}
function addIndexEntry() {
  if (!selectedEl || !selectedEl.item.text) return alert('Text block निवडा.');
  state.indexEntries.push({ topic: selectedEl.item.text.slice(0, 30), page: state.currentPage + 1 });
  alert('Index Entry added.');
}
function createIndexBlock() {
  const txt = state.indexEntries.length ? state.indexEntries.map(e => `${e.topic} .... ${e.page}`).join('\n') : 'No Index Entries.';
  pushUndo();
  getActiveItems().push({ id: Date.now() + Math.random(), type: 'text', text: `INDEX\n${txt}`, x: state.marginInside, y: state.marginTop, z: getActiveItems().length + 3, layer: state.activeLayer, bold: true });
  renderPage();
}
function createTOCBlock() {
  const lines = [];
  state.pages.forEach((p, idx) => p.filter(i => i.type === 'text').forEach(i => lines.push(`${i.text.split('\n')[0].slice(0, 30)} .... Page ${idx + 1}`)));
  pushUndo();
  getActiveItems().push({ id: Date.now() + Math.random(), type: 'text', text: `CONTENTS\n${lines.join('\n') || 'Empty'}`, x: state.marginInside, y: state.marginTop, z: getActiveItems().length + 3, layer: state.activeLayer });
  renderPage();
}
function toggleStoryView() {
  storyMode = !storyMode;
  const se = document.getElementById('storyEditor'), pb = document.getElementById('pasteboard'), ta = document.getElementById('storyTextarea');
  if (storyMode) {
    ta.value = getActiveItems().filter(i => i.type === 'text').map(i => i.text).join('\n---\n');
    se.style.display = 'flex'; pb.style.display = 'none';
  } else {
    const parts = ta.value.split('\n---\n');
    const objs = getActiveItems().filter(i => i.type === 'text');
    parts.forEach((t, idx) => { if (objs[idx]) objs[idx].text = t; });
    se.style.display = 'none'; pb.style.display = 'flex'; renderPage();
  }
}

/* Save / Open / Revert / Close */
function saveJSON() {
  savedSnapshot = JSON.stringify(state);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([savedSnapshot], { type: 'application/json' }));
  a.download = 'publication.pmd.json'; a.click();
}
function saveAsJSON() {
  const n = prompt('File name:', 'Untitled-1') || 'Untitled-1';
  document.getElementById('docTitleText').textContent = `Adobe PageMaker 7.0 - [${n}.pmd]`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
  a.download = n + '.pmd.json'; a.click();
}
function loadJSON(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { try { Object.assign(state, JSON.parse(r.result)); savedSnapshot = JSON.stringify(state); renderPage(); } catch { alert('Invalid file'); } };
  r.readAsText(f);
}
function revertPublication() { Object.assign(state, JSON.parse(savedSnapshot)); renderPage(); }
function closePublication() {
  if (confirm('Publication बंद करून नवीन पेज उघडायचे का?')) { state.pages = [[]]; state.masterItems = []; state.currentPage = 0; selectedIds = []; renderPage(); }
}

/* Floating Palettes */
function togglePalette(id) { const el = document.getElementById(id); el.style.display = el.style.display === 'none' ? '' : 'none'; }
function toggleAllPalettes() {
  allPalettesHidden = !allPalettesHidden;
  const d = allPalettesHidden ? 'none' : '';
  document.getElementById('toolPalette').style.display = d;
  document.getElementById('controlPalette').style.display = d;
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
    getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) it.stroke = col; });
  } else {
    state.activeFill = col;
    getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) it.fill = col; });
  }
  renderPage();
}

function renderDock() {
  const body = document.getElementById('dockBody');
  if (!body) return;
  if (activeDockTab === 'colors') {
    body.innerHTML = `
      <div class="panel-box">
        <h4>Colors (Ctrl+J)</h4>
        <div>Stroke: <b>${state.activeStroke}</b> | Fill: <b>${state.activeFill}</b></div>
        <div class="swatch-grid">
          ${state.colors.map(c => `<div class="swatch" style="background:${c}" onclick="applySwatch('${c}','fill')" oncontextmenu="event.preventDefault();applySwatch('${c}','stroke');"></div>`).join('')}
        </div>
        <input type="color" value="${state.activeFill}" onchange="applySwatch(this.value,'fill');applySwatch(this.value,'stroke');">
        <div><small>Click = Fill | Right-click = Stroke</small></div>
      </div>
    `;
  } else if (activeDockTab === 'styles') {
    body.innerHTML = `
      <div class="panel-box">
        <h4>Styles (Ctrl+B)</h4>
        ${Object.keys(state.styles).map(name => `
          <div class="list-row"><span>${name}</span><button onclick="applyParagraphStyle('${name}')">Apply</button></div>
        `).join('')}
      </div>
    `;
  } else if (activeDockTab === 'layers') {
    body.innerHTML = `
      <div class="panel-box">
        <h4>Layers (Ctrl+8)</h4>
        <button onclick="const n=prompt('Layer Name:','Layer '+(state.layers.length+1));if(n){state.layers.push({name:n,visible:true});state.activeLayer=n;renderDock();}" style="margin-bottom:5px;">+ New Layer</button>
        ${state.layers.map((l, idx) => `
          <div class="list-row">
            <span><input type="checkbox" ${l.visible?'checked':''} onchange="state.layers[${idx}].visible=this.checked;renderPage();"> ${l.name}</span>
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
        ${state.library.map((it, i) => `
          <div class="list-row"><span>${it.type}</span><button onclick="const c=JSON.parse(JSON.stringify(state.library[${i}]));c.id=Date.now()+Math.random();c.x+=20;c.y+=20;getActiveItems().push(c);renderPage();">Place</button></div>
        `).join('') || '<p>Library रिकामी आहे.</p>'}
      </div>
    `;
  } else if (activeDockTab === 'hyperlinks') {
    body.innerHTML = `
      <div class="panel-box">
        <h4>Hyperlinks (Ctrl+9)</h4>
        <button onclick="const u=prompt('URL:','https://');if(u){state.hyperlinks.push(u);renderDock();}">+ New Link</button>
        ${state.hyperlinks.map(u => `<div class="list-row"><span>${u}</span></div>`).join('')}
      </div>
    `;
  } else if (activeDockTab === 'shortcuts') {
    body.innerHTML = `
      <div class="panel-box">
        <h4>All Shortcuts</h4>
        <p>Tab: Hide/Show Palettes | Ctrl+N/O/S/P | Ctrl+Z/Shift+Ctrl+Z | Ctrl+X/C/V/A/E | Ctrl+G/L/6/8/9/J/B | Ctrl+0/1/2/4/5/7</p>
      </div>
    `;
  } else {
    body.innerHTML = `
      <div class="panel-box">
        <h4>A-Z PageMaker 7.0 Guide</h4>
        <p>• 1/16" Precision Rulers: वरच्या किंवा डाव्या रूलरवरून ओढल्यास गाईड रेषा येतात.</p>
        <p>• 14 Tools: Pointer, Text, Rotate, Crop, Line, Constrained Line, Rect, Rect Frame, Ellipse, Ellipse Frame, Polygon, Polygon Frame, Hand, Zoom.</p>
        <p>• Master Pages (L | R), Layers, Styles, Colors, TOC, Index व Story Editor (Ctrl+E).</p>
      </div>
    `;
  }
}

/* Complete Shortcuts */
document.addEventListener('keydown', (e) => {
  const tag = document.activeElement && document.activeElement.tagName;
  if (document.activeElement && (document.activeElement.isContentEditable || tag === 'TEXTAREA' || tag === 'INPUT')) return;
  const k = e.key.toLowerCase();
  const ctrl = e.ctrlKey || e.metaKey;

  if (e.key === 'Tab') { e.preventDefault(); toggleAllPalettes(); }
  else if (ctrl && !e.shiftKey && k === 'n') { e.preventDefault(); newPublication(); }
  else if (ctrl && e.shiftKey && k === 'p') { e.preventDefault(); openDocSetup(); }
  else if (ctrl && !e.shiftKey && k === 's') { e.preventDefault(); saveJSON(); }
  else if (ctrl && e.shiftKey && k === 's') { e.preventDefault(); saveAsJSON(); }
  else if (ctrl && !e.shiftKey && k === 'd') { e.preventDefault(); document.getElementById('placeFileInput').click(); }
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
  else if (ctrl && !e.shiftKey && k === 'y') { e.preventDefault(); addIndexEntry(); }
  else if (ctrl && (k === '=' || k === '+')) { e.preventDefault(); zoomStep(0.25); }
  else if (ctrl && k === '-') { e.preventDefault(); zoomStep(-0.25); }
  else if (ctrl && k === '0') { e.preventDefault(); setZoom(0.75); }
  else if (ctrl && k === '1') { e.preventDefault(); setZoom(1); }
  else if (ctrl && k === '2') { e.preventDefault(); setZoom(2); }
  else if (ctrl && k === '4') { e.preventDefault(); setZoom(4); }
  else if (ctrl && k === '5') { e.preventDefault(); setZoom(0.5); }
  else if (ctrl && k === '7') { e.preventDefault(); setZoom(0.75); }
  else if (e.key === 'Delete') { deleteSelected(); }
});

renderPage();
