const state = {
  width: 595,
  height: 842,
  orientation: 'Tall',
  doubleSided: true,
  marginInside: 54,
  marginOutside: 36,
  marginTop: 36,
  marginBottom: 36,
  columns: 1,
  columnGap: 12,
  autoflow: false,
  isMaster: false,
  currentPage: 0,
  pages: [[]],
  masterItems: [],
  layers: [{ name: 'Default', visible: true }],
  activeLayer: 'Default',
  library: [],
  indexEntries: [],
  styles: {
    'Body text': { font: "'Times New Roman', serif", size: 12, bold: false, italic: false, align: 'left' },
    'Headline': { font: "Tahoma, Arial, sans-serif", size: 24, bold: true, italic: false, align: 'left' },
    'Subhead 1': { font: "Tahoma, Arial, sans-serif", size: 18, bold: true, italic: false, align: 'left' },
    'Subhead 2': { font: "Tahoma, Arial, sans-serif", size: 14, bold: true, italic: true, align: 'left' },
    'Caption': { font: "Tahoma, Arial, sans-serif", size: 10, bold: false, italic: true, align: 'left' }
  }
};

let historyStack = [];
let savedSnapshot = JSON.stringify(state);
let clipboardItem = null;
let currentTool = 'pointer';
let selectedEl = null;
let activeDockTab = 'layers';
let allPalettesHidden = false;
let storyMode = false;

const page = document.getElementById('page');
const marginBox = document.getElementById('marginBox');
const pageNumBadge = document.getElementById('pageNumBadge');
const masterBanner = document.getElementById('masterBanner');

function pushHistory() {
  historyStack.push(JSON.stringify({ pages: state.pages, masterItems: state.masterItems }));
  if (historyStack.length > 35) historyStack.shift();
}

function undoAction() {
  if (!historyStack.length) return;
  const prev = JSON.parse(historyStack.pop());
  state.pages = prev.pages;
  state.masterItems = prev.masterItems;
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
    const x = (50 + r * Math.cos(angle)).toFixed(1);
    const y = (50 + r * Math.sin(angle)).toFixed(1);
    pts.push(`${x}% ${y}%`);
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

  page.querySelectorAll('.column-guide').forEach(g => g.remove());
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

  masterBanner.style.display = state.isMaster ? 'block' : 'none';
  pageNumBadge.textContent = state.isMaster ? 'LM / RM' : `${state.currentPage + 1}`;

  page.querySelectorAll('.item').forEach(n => n.remove());
  selectedEl = null;

  const visibleLayerNames = new Set(state.layers.filter(l => l.visible).map(l => l.name));

  if (!state.isMaster) {
    state.masterItems.forEach(item => {
      if (!visibleLayerNames.has(item.layer || 'Default')) return;
      const el = createDomItem(item, true);
      page.appendChild(el);
    });
  }

  getActiveItems().forEach(item => {
    if (!visibleLayerNames.has(item.layer || 'Default')) return;
    const el = createDomItem(item, false);
    page.appendChild(el);
  });

  renderPageTabs();
  renderDock();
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
        html += `<td contenteditable="true">Cell ${r + 1},${c + 1}</td>`;
      }
      html += '</tr>';
    }
    html += '</table>';
    el.innerHTML = html;
  } else if (item.type === 'text' || isFrame) {
    el.textContent = item.text || (isFrame ? 'Frame (Attach Text/Graphic)' : 'मजकूर येथे लिहा');
    el.style.color = item.reverse ? '#ffffff' : (item.stroke || '#000000');
    if (item.reverse) el.style.background = '#000000';
    el.style.fontFamily = item.font || 'Tahoma, Arial, sans-serif';
    el.style.fontSize = (item.size || 14) + 'px';
    el.style.lineHeight = (item.leading || 18) + 'px';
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
    el.style.border = `2px solid ${item.stroke || '#000000'}`;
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
      pushHistory();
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
      if (currentTool !== 'pointer') return;
      if (el.isContentEditable) return;
      e.stopPropagation();
      selectDomItem(el, item);
      if (item.locked) return;

      pushHistory();
      const startX = e.clientX, startY = e.clientY;
      const origX = item.x, origY = item.y;
      const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;

      function onMove(ev) {
        item.x = Math.round(origX + (ev.clientX - startX) / zoom);
        item.y = Math.round(origY + (ev.clientY - startY) / zoom);
        el.style.left = item.x + 'px';
        el.style.top = item.y + 'px';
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
        renderDock();
      });
    }
  }

  return el;
}

function selectDomItem(el, item) {
  page.querySelectorAll('.item').forEach(n => n.classList.remove('selected'));
  selectedEl = el ? { el, item } : null;
  if (el) el.classList.add('selected');
}

document.querySelectorAll('.tool-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentTool = btn.dataset.tool;
  });
});

page.addEventListener('mousedown', (e) => {
  if (e.target !== page && e.target !== marginBox && e.target !== pageNumBadge) return;
  if (currentTool === 'pointer' || currentTool === 'hand') {
    selectDomItem(null, null);
    return;
  }
  if (currentTool === 'zoom') {
    zoomStep(0.25);
    return;
  }

  pushHistory();
  const rect = page.getBoundingClientRect();
  const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
  const x = Math.round((e.clientX - rect.left) / zoom);
  const y = Math.round((e.clientY - rect.top) / zoom);

  const newItem = {
    id: Date.now() + Math.random(),
    type: currentTool,
    x, y,
    z: getActiveItems().length + 3,
    layer: state.activeLayer,
    stroke: document.getElementById('strokeColor').value,
    fill: document.getElementById('fillColor').value,
    font: document.getElementById('fontFamily').value,
    size: parseInt(document.getElementById('fontSize').value, 10) || 14,
    leading: parseInt(document.getElementById('lineLeading').value, 10) || 18,
    align: document.getElementById('textAlign').value,
    rotate: parseInt(document.getElementById('rotateDeg').value, 10) || 0,
    sides: 6,
    inset: 0,
    text: currentTool === 'text' ? 'मजकूर येथे लिहा' : 'Frame'
  };

  getActiveItems().push(newItem);
  renderPage();
  const createdDom = page.querySelector(`.item[data-id="${newItem.id}"]`);
  if (createdDom) selectDomItem(createdDom, newItem);

  document.querySelector('.tool-btn[data-tool="pointer"]').click();
});

function placeExternalFile(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  if (file.type.startsWith('image/')) {
    reader.onload = () => {
      pushHistory();
      getActiveItems().push({
        id: Date.now() + Math.random(),
        type: 'image',
        src: reader.result,
        x: state.marginInside + 10,
        y: state.marginTop + 10,
        w: 180,
        h: 130,
        z: getActiveItems().length + 3,
        layer: state.activeLayer
      });
      renderPage();
    };
    reader.readAsDataURL(file);
  } else {
    reader.onload = () => {
      pushHistory();
      getActiveItems().push({
        id: Date.now() + Math.random(),
        type: 'text',
        text: reader.result.slice(0, 1500),
        x: state.marginInside + 10,
        y: state.marginTop + 10,
        w: 360,
        z: getActiveItems().length + 3,
        layer: state.activeLayer,
        font: "'Times New Roman', serif",
        size: 13
      });
      renderPage();
    };
    reader.readAsText(file);
  }
  e.target.value = '';
}

function applyFormat() {
  if (!selectedEl || selectedEl.item.locked) return;
  pushHistory();
  const it = selectedEl.item;
  it.stroke = document.getElementById('strokeColor').value;
  it.fill = document.getElementById('fillColor').value;
  it.font = document.getElementById('fontFamily').value;
  it.size = parseInt(document.getElementById('fontSize').value, 10) || 14;
  it.leading = parseInt(document.getElementById('lineLeading').value, 10) || 18;
  it.align = document.getElementById('textAlign').value;
  it.rotate = parseInt(document.getElementById('rotateDeg').value, 10) || 0;
  renderPage();
}

function toggleStyleProp(prop) {
  if (!selectedEl) return;
  pushHistory();
  selectedEl.item[prop] = !selectedEl.item[prop];
  renderPage();
}

function resetNormalType() {
  if (!selectedEl) return;
  pushHistory();
  Object.assign(selectedEl.item, { bold: false, italic: false, underline: false, strike: false, reverse: false, allcaps: false });
  renderPage();
}

function applyParagraphStyle() {
  if (!selectedEl) return;
  const st = state.styles[document.getElementById('stylePreset').value];
  if (!st) return;
  pushHistory();
  Object.assign(selectedEl.item, st);
  renderPage();
}

function applyBulletsOrNumbers(mode) {
  if (!selectedEl || !selectedEl.item.text) return;
  pushHistory();
  const lines = selectedEl.item.text.split('\n');
  selectedEl.item.text = lines.map((line, i) => mode === 'bullet' ? `• ${line}` : `${i + 1}. ${line}`).join('\n');
  renderPage();
}

function applyDropCap() {
  if (!selectedEl || !selectedEl.item.text) return;
  pushHistory();
  selectedEl.item.size = (selectedEl.item.size || 14) + 6;
  selectedEl.item.bold = true;
  renderPage();
}

function arrangeItem(dir) {
  if (!selectedEl) return;
  pushHistory();
  const items = getActiveItems();
  const zVals = items.map(i => i.z || 3);
  if (dir === 'front') selectedEl.item.z = Math.max(3, ...zVals) + 1;
  else if (dir === 'back') selectedEl.item.z = 2;
  else if (dir === 'forward') selectedEl.item.z = (selectedEl.item.z || 3) + 1;
  else if (dir === 'backward') selectedEl.item.z = Math.max(2, (selectedEl.item.z || 3) - 1);
  renderPage();
}

function toggleLock() {
  if (!selectedEl) return;
  selectedEl.item.locked = !selectedEl.item.locked;
  renderPage();
}

function toggleNonPrinting() {
  if (!selectedEl) return;
  selectedEl.item.nonprinting = !selectedEl.item.nonprinting;
  renderPage();
}

function removeTransformations() {
  if (!selectedEl) return;
  selectedEl.item.rotate = 0;
  renderPage();
}

function maskSelected() {
  if (!selectedEl) return;
  selectedEl.item.masked = true;
  renderPage();
}

function unmaskSelected() {
  if (!selectedEl) return;
  selectedEl.item.masked = false;
  renderPage();
}

function groupSelected() {
  if (!selectedEl) return;
  selectedEl.item.grouped = true;
  document.getElementById('statusInfo').textContent = 'Object Grouped';
}

function ungroupSelected() {
  if (!selectedEl) return;
  selectedEl.item.grouped = false;
  document.getElementById('statusInfo').textContent = 'Object Ungrouped';
}

function attachContentToFrame() {
  if (!selectedEl) return;
  selectedEl.item.isFrame = true;
  renderPage();
}

function separateFrameContent() {
  if (!selectedEl) return;
  selectedEl.item.isFrame = false;
  renderPage();
}

function cutItem() { copyItem(); deleteSelected(); }
function copyItem() { if (selectedEl) clipboardItem = JSON.parse(JSON.stringify(selectedEl.item)); }
function pasteItem() {
  if (!clipboardItem) return;
  pushHistory();
  const c = JSON.parse(JSON.stringify(clipboardItem));
  c.id = Date.now() + Math.random();
  c.x += 18; c.y += 18;
  getActiveItems().push(c);
  renderPage();
}

function selectAllItems() {
  page.querySelectorAll('.item').forEach(n => n.classList.add('selected'));
}
function deselectAllItems() { selectDomItem(null, null); }

function deleteSelected() {
  if (!selectedEl) return;
  pushHistory();
  const arr = getActiveItems();
  const idx = arr.findIndex(i => i.id === selectedEl.item.id);
  if (idx > -1) arr.splice(idx, 1);
  selectedEl = null;
  renderPage();
}

/* Modals for PDF Dialog Boxes */
function showModal(html) {
  document.getElementById('modalContent').innerHTML = html;
  document.getElementById('universalModal').style.display = 'flex';
}
function closeModal() { document.getElementById('universalModal').style.display = 'none'; }

function openDocSetup() {
  showModal(`
    <h3>Document Setup (Shift+Ctrl+P)</h3>
    <div class="modal-row"><span>Page Size:</span>
      <select id="mSize" onchange="document.getElementById('mW').value=this.value==='a4'?595:612;document.getElementById('mH').value=this.value==='a4'?842:792;">
        <option value="a4">A4 (595 x 842)</option>
        <option value="letter">Letter (612 x 792)</option>
      </select>
    </div>
    <div class="modal-row"><span>Dimensions:</span>
      <span><input id="mW" type="number" value="${state.width}" style="width:65px"> x <input id="mH" type="number" value="${state.height}" style="width:65px"></span>
    </div>
    <div class="modal-row"><span>Orientation:</span>
      <select id="mOrient">
        <option value="Tall" ${state.orientation==='Tall'?'selected':''}>Tall</option>
        <option value="Wide" ${state.orientation==='Wide'?'selected':''}>Wide</option>
      </select>
    </div>
    <div class="modal-row"><span>Margins (Inside / Outside):</span>
      <span><input id="mIn" type="number" value="${state.marginInside}" style="width:55px"> / <input id="mOut" type="number" value="${state.marginOutside}" style="width:55px"></span>
    </div>
    <div class="modal-row"><span>Margins (Top / Bottom):</span>
      <span><input id="mTop" type="number" value="${state.marginTop}" style="width:55px"> / <input id="mBot" type="number" value="${state.marginBottom}" style="width:55px"></span>
    </div>
    <div class="modal-actions">
      <button onclick="closeModal()">Cancel</button>
      <button onclick="saveDocSetup()">OK</button>
    </div>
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
    <div class="modal-row"><span>Number of columns:</span><input id="mCols" type="number" min="1" max="8" value="${state.columns}" style="width:70px"></div>
    <div class="modal-row"><span>Space between columns (px):</span><input id="mGap" type="number" min="0" max="60" value="${state.columnGap}" style="width:70px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="state.columns=+document.getElementById('mCols').value||1;state.columnGap=+document.getElementById('mGap').value||12;closeModal();renderPage();">OK</button></div>
  `);
}

function openPolygonModal() {
  if (!selectedEl) return;
  showModal(`
    <h3>Polygon Settings</h3>
    <div class="modal-row"><span>Number of sides:</span><input id="pSides" type="number" min="3" max="20" value="${selectedEl.item.sides||6}" style="width:70px"></div>
    <div class="modal-row"><span>Star inset (%):</span><input id="pInset" type="number" min="0" max="80" value="${selectedEl.item.inset||0}" style="width:70px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.sides=+document.getElementById('pSides').value||6;selectedEl.item.inset=+document.getElementById('pInset').value||0;closeModal();renderPage();">OK</button></div>
  `);
}

function openRoundedModal() {
  if (!selectedEl) return;
  showModal(`
    <h3>Rounded Corners</h3>
    <div class="modal-row"><span>Corner Radius (px):</span><input id="rVal" type="number" min="0" max="80" value="${selectedEl.item.radius||12}" style="width:70px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.radius=+document.getElementById('rVal').value||0;closeModal();renderPage();">OK</button></div>
  `);
}

function openTextWrapModal() {
  if (!selectedEl) return;
  showModal(`
    <h3>Text Wrap (Ctrl+Alt+E)</h3>
    <div class="modal-row"><span>Wrap Option:</span>
      <select id="twOpt"><option value="true">Rectangular Wrap</option><option value="false">No Wrap</option></select>
    </div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.textWrap=document.getElementById('twOpt').value==='true';closeModal();renderPage();">OK</button></div>
  `);
}

function openFillStrokeModal() {
  if (!selectedEl) return;
  showModal(`
    <h3>Fill and Stroke (Ctrl+U)</h3>
    <div class="modal-row"><span>Fill Color:</span><input id="fsFill" type="color" value="${selectedEl.item.fill||'#ffffff'}"></div>
    <div class="modal-row"><span>Stroke Color:</span><input id="fsStroke" type="color" value="${selectedEl.item.stroke||'#000000'}"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.fill=document.getElementById('fsFill').value;selectedEl.item.stroke=document.getElementById('fsStroke').value;closeModal();renderPage();">OK</button></div>
  `);
}

function openPasteMultiple() {
  if (!clipboardItem) return alert('आधी कोणताही ऑब्जेक्ट Copy (Ctrl+C) करा.');
  showModal(`
    <h3>Paste Multiple</h3>
    <div class="modal-row"><span>Paste copies:</span><input id="pmCount" type="number" min="1" max="20" value="3" style="width:65px"></div>
    <div class="modal-row"><span>Horizontal offset (px):</span><input id="pmX" type="number" value="20" style="width:65px"></div>
    <div class="modal-row"><span>Vertical offset (px):</span><input id="pmY" type="number" value="20" style="width:65px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="runPasteMultiple()">OK</button></div>
  `);
}
function runPasteMultiple() {
  const n = +document.getElementById('pmCount').value || 1;
  const dx = +document.getElementById('pmX').value || 20;
  const dy = +document.getElementById('pmY').value || 20;
  pushHistory();
  for (let i = 1; i <= n; i++) {
    const c = JSON.parse(JSON.stringify(clipboardItem));
    c.id = Date.now() + Math.random();
    c.x += dx * i; c.y += dy * i;
    getActiveItems().push(c);
  }
  closeModal(); renderPage();
}

function openTableModal() {
  showModal(`
    <h3>Insert Adobe Table</h3>
    <div class="modal-row"><span>Rows:</span><input id="tbRows" type="number" min="1" max="15" value="3" style="width:65px"></div>
    <div class="modal-row"><span>Columns:</span><input id="tbCols" type="number" min="1" max="10" value="3" style="width:65px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="insertTableObj()">OK</button></div>
  `);
}
function insertTableObj() {
  pushHistory();
  getActiveItems().push({
    id: Date.now() + Math.random(),
    type: 'table',
    rows: +document.getElementById('tbRows').value || 3,
    cols: +document.getElementById('tbCols').value || 3,
    x: state.marginInside + 15, y: state.marginTop + 15, w: 320, h: 120,
    z: getActiveItems().length + 3, layer: state.activeLayer
  });
  closeModal(); renderPage();
}

function openInsertPagesModal() {
  showModal(`
    <h3>Insert Pages</h3>
    <div class="modal-row"><span>Insert pages:</span><input id="insCnt" type="number" min="1" max="20" value="2" style="width:65px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const c=+document.getElementById('insCnt').value||1;for(let i=0;i<c;i++)state.pages.push([]);closeModal();renderPage();">Insert</button></div>
  `);
}

function openRemovePagesModal() {
  showModal(`
    <h3>Remove Pages</h3>
    <div class="modal-row"><span>From page:</span><input id="rmFrom" type="number" min="1" max="${state.pages.length}" value="${state.currentPage+1}" style="width:65px"></div>
    <div class="modal-row"><span>Through page:</span><input id="rmTo" type="number" min="1" max="${state.pages.length}" value="${state.currentPage+1}" style="width:65px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="runRemoveRange()">OK</button></div>
  `);
}
function runRemoveRange() {
  const f = Math.max(1, +document.getElementById('rmFrom').value);
  const t = Math.min(state.pages.length, +document.getElementById('rmTo').value);
  if (state.pages.length - (t - f + 1) >= 1) {
    state.pages.splice(f - 1, t - f + 1);
    state.currentPage = 0;
  }
  closeModal(); renderPage();
}

function openSortPagesModal() {
  showModal(`
    <h3>Sort Pages</h3>
    <p>सध्याची एकूण पाने: ${state.pages.length}</p>
    <div class="modal-actions"><button onclick="state.pages.reverse();closeModal();renderPage();">Reverse Order</button><button onclick="closeModal()">OK</button></div>
  `);
}

function openAlignModal() {
  showModal(`
    <h3>Align Objects (Shift+Ctrl+E)</h3>
    <div class="modal-actions">
      <button onclick="getActiveItems().forEach(i=>i.x=state.marginInside);closeModal();renderPage();">Align Left</button>
      <button onclick="getActiveItems().forEach(i=>i.y=state.marginTop);closeModal();renderPage();">Align Top</button>
      <button onclick="closeModal()">Cancel</button>
    </div>
  `);
}

function openIndentsModal() {
  if (!selectedEl) return;
  showModal(`
    <h3>Indents / Tabs (Ctrl+I)</h3>
    <div class="modal-row"><span>Left Indent (px):</span><input id="indVal" type="number" value="24" style="width:70px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="selectedEl.item.text='    '+(selectedEl.item.text||'');closeModal();renderPage();">Apply</button></div>
  `);
}

function openDefineStylesModal() {
  showModal(`
    <h3>Define Styles (Ctrl+3)</h3>
    <p>उपलब्ध स्टाईल्स: Body text, Headline, Subhead 1, Subhead 2, Caption (Control Palette मधून निवडा).</p>
    <div class="modal-actions"><button onclick="closeModal()">OK</button></div>
  `);
}

function openFindChangeModal() {
  showModal(`
    <h3>Find / Change (Ctrl+F / Ctrl+H)</h3>
    <div class="modal-row"><span>Find what:</span><input id="fWord" type="text"></div>
    <div class="modal-row"><span>Change to:</span><input id="rWord" type="text"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="runFindReplace()">Change All</button></div>
  `);
}
function runFindReplace() {
  const fw = document.getElementById('fWord').value;
  const rw = document.getElementById('rWord').value;
  if (fw) {
    state.pages.forEach(p => p.forEach(it => { if (it.text) it.text = it.text.split(fw).join(rw); }));
  }
  closeModal(); renderPage();
}

function openPrintModal() {
  showModal(`
    <h3>Print Document (Ctrl+P)</h3>
    <div class="modal-row"><span>Printer:</span><span>Default / Save as PDF</span></div>
    <div class="modal-row"><span>Copies:</span><input type="number" value="1" min="1" style="width:60px"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="closeModal();setTimeout(()=>window.print(),150);">Print</button></div>
  `);
}

/* Utilities: TOC, Index, Word Counter, Story View */
function runWordCounter() {
  let words = 0;
  state.pages.forEach(p => p.forEach(it => {
    if (it.text) words += it.text.trim().split(/\s+/).filter(Boolean).length;
  }));
  alert(`Total Words in Publication: ${words}`);
}

function addIndexEntry() {
  if (!selectedEl || !selectedEl.item.text) return alert('आधी कोणताही टेक्स्ट बॉक्स निवडा.');
  state.indexEntries.push({ topic: selectedEl.item.text.slice(0, 28), page: state.currentPage + 1 });
  alert('Index Entry जोडली गेली!');
}

function createIndexBlock() {
  const list = state.indexEntries.length
    ? state.indexEntries.map(e => `${e.topic} ........ ${e.page}`).join('\n')
    : 'No Index Entries added yet.';
  pushHistory();
  getActiveItems().push({
    id: Date.now() + Math.random(), type: 'text',
    text: `INDEX\n${list}`, x: state.marginInside, y: state.marginTop,
    z: getActiveItems().length + 3, layer: state.activeLayer, bold: true
  });
  renderPage();
}

function createTOCBlock() {
  const lines = [];
  state.pages.forEach((p, idx) => {
    p.filter(it => it.type === 'text').forEach(it => {
      lines.push(`${it.text.split('\n')[0].slice(0, 32)} ........ Page ${idx + 1}`);
    });
  });
  pushHistory();
  getActiveItems().push({
    id: Date.now() + Math.random(), type: 'text',
    text: `CONTENTS\n${lines.join('\n') || 'Empty Publication'}`,
    x: state.marginInside, y: state.marginTop,
    z: getActiveItems().length + 3, layer: state.activeLayer
  });
  renderPage();
}

function toggleStoryView() {
  storyMode = !storyMode;
  const se = document.getElementById('storyEditor');
  const pb = document.getElementById('pasteboard');
  const ta = document.getElementById('storyTextarea');
  if (storyMode) {
    ta.value = getActiveItems().filter(i => i.type === 'text').map(i => i.text).join('\n---\n');
    se.style.display = 'flex';
    pb.style.display = 'none';
  } else {
    const parts = ta.value.split('\n---\n');
    const textObjs = getActiveItems().filter(i => i.type === 'text');
    parts.forEach((txt, idx) => { if (textObjs[idx]) textObjs[idx].text = txt; });
    se.style.display = 'none';
    pb.style.display = 'flex';
    renderPage();
  }
}

/* Page Navigation & Master */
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
function switchToMaster() { state.isMaster = !state.isMaster; renderPage(); }
function toggleAutoflow() {
  state.autoflow = !state.autoflow;
  document.getElementById('autoflowState').textContent = state.autoflow ? 'ON' : 'OFF';
}

function renderPageTabs() {
  const wrap = document.getElementById('pageTabs');
  wrap.innerHTML = '';
  state.pages.forEach((_, i) => {
    const b = document.createElement('button');
    b.className = 'page-tab' + (!state.isMaster && state.currentPage === i ? ' active' : '');
    b.textContent = i + 1;
    b.onclick = () => { state.isMaster = false; state.currentPage = i; renderPage(); };
    wrap.appendChild(b);
  });
}

function setZoom(val) {
  const z = Math.min(4, Math.max(0.25, parseFloat(val) || 1));
  document.getElementById('zoomSelect').value = String(z);
  document.getElementById('pageStage').style.transform = `scale(${z})`;
}
function zoomStep(delta) {
  const cur = parseFloat(document.getElementById('zoomSelect').value) || 1;
  setZoom(cur + delta);
}

/* Save / Open / Revert / Close */
function saveJSON() {
  savedSnapshot = JSON.stringify(state);
  const blob = new Blob([savedSnapshot], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'pagemaker7-publication.json';
  a.click();
}
function saveAsJSON() {
  const name = prompt('Save As file name:', 'my-publication') || 'my-publication';
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name + '.json';
  a.click();
}
function loadJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try { Object.assign(state, JSON.parse(r.result)); savedSnapshot = JSON.stringify(state); renderPage(); }
    catch { alert('Invalid file'); }
  };
  r.readAsText(file);
}
function revertPublication() { Object.assign(state, JSON.parse(savedSnapshot)); renderPage(); }
function closePublication() {
  if (confirm('सध्याचे पान बंद करून नवीन कोरे पान उघडायचे का?')) {
    state.pages = [[]]; state.masterItems = []; state.currentPage = 0; renderPage();
  }
}

/* Palettes & Dock (Complete 48-Page PDF Content) */
function togglePalette(id) {
  const el = document.getElementById(id);
  el.style.display = el.style.display === 'none' ? '' : 'none';
}
function toggleAllPalettes() {
  allPalettesHidden = !allPalettesHidden;
  const disp = allPalettesHidden ? 'none' : '';
  document.getElementById('toolPalette').style.display = disp;
  document.getElementById('controlPalette').style.display = disp;
  document.getElementById('sideDock').style.display = allPalettesHidden ? 'none' : 'flex';
}
function switchDockByName(tab) {
  document.getElementById('sideDock').style.display = 'flex';
  const btn = document.querySelector(`.dock-tabs button[data-dock="${tab}"]`);
  if (btn) switchDock(tab, btn);
}
function switchDock(tab, btn) {
  activeDockTab = tab;
  document.querySelectorAll('.dock-tabs button').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderDock();
}

function addNewLayer() {
  const name = prompt('New Layer Name:', `Layer ${state.layers.length + 1}`);
  if (name) { state.layers.push({ name, visible: true }); state.activeLayer = name; renderDock(); }
}

function addToLibrary() {
  if (!selectedEl) return alert('आधी पानावरील एखादा ऑब्जेक्ट निवडा.');
  state.library.push(JSON.parse(JSON.stringify(selectedEl.item)));
  renderDock();
}
function placeFromLibrary(idx) {
  const item = JSON.parse(JSON.stringify(state.library[idx]));
  item.id = Date.now() + Math.random();
  item.x += 20; item.y += 20;
  getActiveItems().push(item);
  renderPage();
}

function renderDock() {
  const body = document.getElementById('dockBody');
  if (activeDockTab === 'layers') {
    body.innerHTML = `
      <div class="guide-card">
        <h4>Layers Palette (Ctrl+8)</h4>
        <button onclick="addNewLayer()" style="margin-bottom:6px;">+ New Layer</button>
        ${state.layers.map((l, idx) => `
          <div class="layer-row">
            <span><input type="checkbox" ${l.visible?'checked':''} onchange="state.layers[${idx}].visible=this.checked;renderPage();"> ${l.name}</span>
            <button onclick="state.activeLayer='${l.name}';renderDock();">${state.activeLayer===l.name?'Active':'Use'}</button>
          </div>
        `).join('')}
      </div>
    `;
  } else if (activeDockTab === 'library') {
    body.innerHTML = `
      <div class="guide-card">
        <h4>Library Palette</h4>
        <button onclick="addToLibrary()" style="margin-bottom:6px;">+ Keep Selected Object in Library</button>
        ${state.library.length ? state.library.map((it, i) => `
          <div class="layer-row">
            <span>${it.type.toUpperCase()} (${it.text ? it.text.slice(0,14) : 'Object'})</span>
            <button onclick="placeFromLibrary(${i})">Place</button>
          </div>
        `).join('') : '<p>Library रिकामी आहे. ऑब्जेक्ट निवडून (+) दाबा.</p>'}
      </div>
    `;
  } else if (activeDockTab === 'guide') {
    body.innerHTML = `
      <div class="guide-card"><h4>१. Adobe PageMaker 7.0 परिचय (पृष्ठ १-२)</h4><p>Desktop Publishing (DTP) प्रोग्राम—Documents, Newspaper, Book तयार करण्यासाठी. मुख्य भाग: Title bar, Tool palette, Control palette. Start → Programs → Adobe → PageMaker.</p></div>
      <div class="guide-card"><h4>२. Document Setup & New Page (पृष्ठ ३-४)</h4><p>File → New (Ctrl+N): Page size (A4, Letter), Orientation (Tall/Wide), Double-sided/Facing pages, Number of pages, Margins (Inside, Outside, Top, Bottom), Target output resolution (300 dpi). Tab दाबून Palettes Hide/Show होतात.</p></div>
      <div class="guide-card"><h4>३. File Management & Printing (पृष्ठ ५-७)</h4><p>Save (Ctrl+S), Save As (Shift+Ctrl+S), Open (Ctrl+O), Recent Publications (८ फाईल्स), Close (Ctrl+W), Print (Ctrl+P: Printer, Copies, All/Ranges, Collate, Reverse, Proof).</p></div>
      <div class="guide-card"><h4>४. Formatting Text, Paragraph, Styles, TOC & Index (पृष्ठ ८-१३)</h4><p>Type → Character (Ctrl+T), Paragraph (Ctrl+M), Leading, Type Style (Normal, Bold, Italic, Underline, Strikethru, Reverse), Utilities → Plug-ins → Bullets and Numbering, Define Styles (Ctrl+3), Create TOC, Create Index (Ctrl+Y).</p></div>
      <div class="guide-card"><h4>५. Objects, Table, Word File & Frame (पृष्ठ १४-२२)</h4><p>Edit → Insert Object, File → Place (Ctrl+D), Edit → Insert Adobe Table, Rich Text Format (.rtf) Word फाईल Place करणे. Fill & Stroke (Ctrl+U), Frame Attach/Separate Content, Arrange (Front/Back), Align Objects (Shift+Ctrl+E), Paste Multiple (Alt+Ctrl+Drag), Group/Ungroup (Ctrl+G), Library Palette.</p></div>
      <div class="guide-card"><h4>६. Text Wrap, Lock, Mask, Polygon, Rounded Corners & Nonprinting (पृष्ठ २३-२९)</h4><p>Text Wrap (Ctrl+Alt+E: Standoff Left/Right/Top/Bottom), Lock/Unlock (Ctrl+L), Mask & Group (Ctrl+6) / Unmask (Shift+Ctrl+6), Polygon Settings (Sides & Star inset), Rounded Corners (फक्त Rectangle साठी), Nonprinting Setting, Remove Transformations.</p></div>
      <div class="guide-card"><h4>७. Page Layout, Master Page, Tabs & Layers (पृष्ठ ३०-३७)</h4><p>Go to Page (Alt+Ctrl+G), Insert Pages, Remove Pages, Sort Pages, Column Guides, Autoflow, Master Page (L|R वर क्लिक करून Ctrl+Alt+P दाबल्यास LM/RM पेज नंबर येतो), Indents/Tabs (Ctrl+I), Layers (Ctrl+8).</p></div>
    `;
  } else {
    body.innerHTML = `
      <div class="guide-card">
        <h4>PDF मधील A to Z सर्व Shortcuts (पृष्ठ ३८-४८)</h4>
        <table class="ref-table">
          <tr><th>Shortcut</th><th>Command</th></tr>
          <tr><td>TAB / SHIFT+TAB</td><td>Hide/Show All Palettes / Except Tools</td></tr>
          <tr><td>CTRL+' / J / B / 3</td><td>Control / Colors / Styles / Define Styles</td></tr>
          <tr><td>CTRL+8 / SHIFT+CTRL+8 / 9</td><td>Layers / Master Pages / Hyperlinks</td></tr>
          <tr><td>SHIFT+F2..F7</td><td>Rotate / Line / Rect / Ellipse / Polygon / Hand</td></tr>
          <tr><td>SHIFT+ALT+F1..F7</td><td>Text / Crop / Constrained / Frames / Zoom</td></tr>
          <tr><td>CTRL+N / O / W / S / P</td><td>New / Open / Close / Save / Print</td></tr>
          <tr><td>CTRL+D / SHIFT+CTRL+D / P</td><td>Place / Links / Document Setup</td></tr>
          <tr><td>CTRL+Z / X / C / V / A / E</td><td>Undo / Cut / Copy / Paste / Select All / Story</td></tr>
          <tr><td>ALT+CTRL+G / PGUP / PGDN</td><td>Go to Page / Previous / Next Page</td></tr>
          <tr><td>CTRL+SHIFT+B / I / U / K / / / V</td><td>Bold / Italic / Underline / All Caps / Strike / Reverse</td></tr>
          <tr><td>CTRL+T / M / I</td><td>Character / Paragraph / Indents & Tabs</td></tr>
          <tr><td>CTRL+SHIFT+L / C / R / J / F</td><td>Left / Center / Right / Justify / Force Justify</td></tr>
          <tr><td>CTRL+U / ALT+CTRL+F</td><td>Fill & Stroke / Attach Content / Frame Option</td></tr>
          <tr><td>CTRL+] / [ / G / L / 6</td><td>Arrange / Group / Lock / Mask</td></tr>
          <tr><td>CTRL+F / G / H / Y</td><td>Find / Find Next / Change / Index Entry</td></tr>
          <tr><td>CTRL++ / - / 0 / 5 / 7 / 1 / 2 / 4</td><td>Zoom In / Out / Fit / 50% / 75% / 100% / 200% / 400%</td></tr>
        </table>
      </div>
    `;
  }
}

/* Complete Keyboard Shortcut Listener */
document.addEventListener('keydown', (e) => {
  if (document.activeElement && (document.activeElement.isContentEditable || document.activeElement.tagName === 'TEXTAREA' || document.activeElement.tagName === 'INPUT')) return;
  const k = e.key.toLowerCase();
  const ctrl = e.ctrlKey || e.metaKey;

  if (e.key === 'Tab') { e.preventDefault(); toggleAllPalettes(); }
  else if (ctrl && !e.shiftKey && k === 'n') { e.preventDefault(); openDocSetup(); }
  else if (ctrl && e.shiftKey && k === 'p') { e.preventDefault(); openDocSetup(); }
  else if (ctrl && !e.shiftKey && k === 's') { e.preventDefault(); saveJSON(); }
  else if (ctrl && e.shiftKey && k === 's') { e.preventDefault(); saveAsJSON(); }
  else if (ctrl && !e.shiftKey && k === 'd') { e.preventDefault(); document.getElementById('placeImgInput').click(); }
  else if (ctrl && !e.shiftKey && k === 'p') { e.preventDefault(); openPrintModal(); }
  else if (ctrl && !e.shiftKey && k === 'z') { e.preventDefault(); undoAction(); }
  else if (ctrl && !e.shiftKey && k === 'x') { e.preventDefault(); cutItem(); }
  else if (ctrl && !e.shiftKey && k === 'c') { copyItem(); }
  else if (ctrl && !e.shiftKey && k === 'v') { pasteItem(); }
  else if (ctrl && !e.shiftKey && k === 'a') { e.preventDefault(); selectAllItems(); }
  else if (ctrl && e.shiftKey && k === 'a') { e.preventDefault(); deselectAllItems(); }
  else if (ctrl && !e.shiftKey && k === 'e') { e.preventDefault(); toggleStoryView(); }
  else if (ctrl && e.altKey && k === 'g') { e.preventDefault(); goToPagePrompt(); }
  else if (ctrl && e.shiftKey && k === 'b') { e.preventDefault(); toggleStyleProp('bold'); }
  else if (ctrl && e.shiftKey && k === 'i') { e.preventDefault(); toggleStyleProp('italic'); }
  else if (ctrl && e.shiftKey && k === 'u') { e.preventDefault(); toggleStyleProp('underline'); }
  else if (ctrl && !e.shiftKey && k === 'u') { e.preventDefault(); openFillStrokeModal(); }
  else if (ctrl && !e.shiftKey && k === 'g') { e.preventDefault(); groupSelected(); }
  else if (ctrl && e.shiftKey && k === 'g') { e.preventDefault(); ungroupSelected(); }
  else if (ctrl && !e.shiftKey && k === 'l') { e.preventDefault(); toggleLock(); }
  else if (ctrl && !e.shiftKey && k === '6') { e.preventDefault(); maskSelected(); }
  else if (ctrl && e.shiftKey && k === '6') { e.preventDefault(); unmaskSelected(); }
  else if (ctrl && !e.shiftKey && k === '8') { e.preventDefault(); switchDockByName('layers'); }
  else if (ctrl && e.shiftKey && k === '8') { e.preventDefault(); switchToMaster(); }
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
