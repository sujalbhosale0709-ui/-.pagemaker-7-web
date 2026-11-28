const state = {
  width: 595,
  height: 842,
  margin: 36,
  columns: 1,
  isMaster: false,
  currentPage: 0,
  pages: [[]],
  masterItems: [],
  layers: ['Layer 1', 'Layer 2'],
  activeLayer: 'Layer 1'
};

let currentTool = 'pointer';
let selectedEl = null;
let activeDockTab = 'layers';

const page = document.getElementById('page');
const marginBox = document.getElementById('marginBox');
const pageNumBadge = document.getElementById('pageNumBadge');
const masterBanner = document.getElementById('masterBanner');

function getActiveItems() {
  return state.isMaster ? state.masterItems : state.pages[state.currentPage];
}

function renderPage() {
  page.style.width = state.width + 'px';
  page.style.height = state.height + 'px';
  marginBox.style.top = state.margin + 'px';
  marginBox.style.left = state.margin + 'px';
  marginBox.style.right = state.margin + 'px';
  marginBox.style.bottom = state.margin + 'px';

  page.querySelectorAll('.column-guide').forEach(g => g.remove());
  if (state.columns > 1) {
    const usableW = state.width - state.margin * 2;
    const colW = usableW / state.columns;
    for (let i = 1; i < state.columns; i++) {
      const g = document.createElement('div');
      g.className = 'column-guide';
      g.style.left = (state.margin + colW * i) + 'px';
      page.appendChild(g);
    }
  }

  masterBanner.style.display = state.isMaster ? 'block' : 'none';
  pageNumBadge.textContent = state.isMaster ? 'Master Page' : `Page ${state.currentPage + 1} of ${state.pages.length}`;

  page.querySelectorAll('.item').forEach(n => n.remove());
  selectedEl = null;

  if (!state.isMaster) {
    state.masterItems.forEach(item => {
      const el = createDomItem(item, true);
      page.appendChild(el);
    });
  }

  getActiveItems().forEach(item => {
    const el = createDomItem(item, false);
    page.appendChild(el);
  });

  renderPageTabs();
  renderDock();
}

function createDomItem(item, isMasterGhost) {
  const el = document.createElement('div');
  el.className = `item ${item.type}-item` + (item.locked ? ' locked' : '');
  el.dataset.id = item.id;
  el.style.left = item.x + 'px';
  el.style.top = item.y + 'px';
  el.style.zIndex = item.z || 3;

  if (isMasterGhost) {
    el.style.pointerEvents = 'none';
    el.style.opacity = '0.85';
  }

  if (item.type === 'text') {
    el.textContent = item.text || 'मजकूर येथे लिहा';
    el.style.color = item.stroke || '#000000';
    el.style.fontFamily = item.font || 'Tahoma, Arial, sans-serif';
    el.style.fontSize = (item.size || 16) + 'px';
    el.style.fontWeight = item.bold ? 'bold' : 'normal';
    el.style.fontStyle = item.italic ? 'italic' : 'normal';
    el.style.textDecoration = item.underline ? 'underline' : 'none';
    el.style.textAlign = item.align || 'left';
  } else if (item.type === 'line') {
    el.style.background = item.stroke || '#000000';
  } else if (item.type === 'frame') {
    el.textContent = item.text || 'Frame';
    el.style.borderColor = item.stroke || '#2563eb';
  } else {
    el.style.border = `2px solid ${item.stroke || '#000000'}`;
    el.style.background = item.fill || '#ffffff';
  }

  if (!isMasterGhost) {
    el.addEventListener('mousedown', (e) => {
      if (currentTool !== 'pointer') return;
      if (item.type === 'text' && el.isContentEditable) return;
      e.stopPropagation();
      selectDomItem(el, item);
      if (item.locked) return;

      const startX = e.clientX, startY = e.clientY;
      const origX = item.x, origY = item.y;

      function onMove(ev) {
        item.x = origX + ev.clientX - startX;
        item.y = origY + ev.clientY - startY;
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

    if (item.type === 'text') {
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
  if (currentTool === 'pointer') {
    selectDomItem(null, null);
    return;
  }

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
    size: parseInt(document.getElementById('fontSize').value, 10) || 16,
    align: document.getElementById('textAlign').value,
    text: currentTool === 'text' ? 'मजकूर येथे लिहा' : 'Frame'
  };

  getActiveItems().push(newItem);
  renderPage();
  const createdDom = page.querySelector(`.item[data-id="${newItem.id}"]`);
  if (createdDom) selectDomItem(createdDom, newItem);

  document.querySelector('.tool-btn[data-tool="pointer"]').click();
});

function applyFormat() {
  if (!selectedEl || selectedEl.item.locked) return;
  const it = selectedEl.item;
  it.stroke = document.getElementById('strokeColor').value;
  it.fill = document.getElementById('fillColor').value;
  it.font = document.getElementById('fontFamily').value;
  it.size = parseInt(document.getElementById('fontSize').value, 10) || 16;
  it.align = document.getElementById('textAlign').value;
  renderPage();
}

function toggleBold() {
  if (!selectedEl || selectedEl.item.type !== 'text') return;
  selectedEl.item.bold = !selectedEl.item.bold;
  renderPage();
}
function toggleItalic() {
  if (!selectedEl || selectedEl.item.type !== 'text') return;
  selectedEl.item.italic = !selectedEl.item.italic;
  renderPage();
}
function toggleUnderline() {
  if (!selectedEl || selectedEl.item.type !== 'text') return;
  selectedEl.item.underline = !selectedEl.item.underline;
  renderPage();
}

function arrangeItem(dir) {
  if (!selectedEl) return;
  const items = getActiveItems();
  const maxZ = Math.max(3, ...items.map(i => i.z || 3));
  const minZ = Math.min(3, ...items.map(i => i.z || 3));
  selectedEl.item.z = dir === 'front' ? maxZ + 1 : minZ;
  renderPage();
}

function toggleLock() {
  if (!selectedEl) return;
  selectedEl.item.locked = !selectedEl.item.locked;
  renderPage();
}

function deleteSelected() {
  if (!selectedEl) return;
  const arr = getActiveItems();
  const idx = arr.findIndex(i => i.id === selectedEl.item.id);
  if (idx > -1) arr.splice(idx, 1);
  selectedEl = null;
  renderPage();
}

function addPage() {
  state.pages.push([]);
  state.currentPage = state.pages.length - 1;
  state.isMaster = false;
  renderPage();
}

function removeCurrentPage() {
  if (state.isMaster || state.pages.length <= 1) return;
  state.pages.splice(state.currentPage, 1);
  state.currentPage = Math.max(0, state.currentPage - 1);
  renderPage();
}

function switchToMaster() {
  state.isMaster = !state.isMaster;
  renderPage();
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

function openColumnGuide() {
  const c = prompt('Columns संख्या टाका (1 ते 6):', state.columns);
  const num = parseInt(c, 10);
  if (num >= 1 && num <= 6) {
    state.columns = num;
    renderPage();
  }
}

function setZoom(val) {
  document.getElementById('pageStage').style.transform = `scale(${val})`;
}

function openDocSetup() { document.getElementById('docModal').style.display = 'flex'; }
function closeDocSetup() { document.getElementById('docModal').style.display = 'none'; }
function presetSize() {
  const v = document.getElementById('pageSizeSelect').value;
  document.getElementById('docWidth').value = v === 'a4' ? 595 : 612;
  document.getElementById('docHeight').value = v === 'a4' ? 842 : 792;
}
function applyDocSetup() {
  state.width = parseInt(document.getElementById('docWidth').value, 10) || 595;
  state.height = parseInt(document.getElementById('docHeight').value, 10) || 842;
  state.margin = parseInt(document.getElementById('docMargin').value, 10) || 0;
  closeDocSetup();
  renderPage();
}

function saveJSON() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'pagemaker7-project.json';
  a.click();
}

function loadJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      Object.assign(state, JSON.parse(reader.result));
      renderPage();
    } catch { alert('Invalid JSON file'); }
  };
  reader.readAsText(file);
}

function toggleSideDock() {
  const dock = document.getElementById('sideDock');
  dock.style.display = dock.style.display === 'none' ? 'flex' : 'none';
}

function switchDock(tab, btn) {
  activeDockTab = tab;
  document.querySelectorAll('.dock-tabs button').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderDock();
}

function renderDock() {
  const body = document.getElementById('dockBody');
  if (activeDockTab === 'layers') {
    const textItems = getActiveItems().filter(i => i.type === 'text');
    body.innerHTML = `
      <div class="guide-card">
        <h4>Layers (${state.activeLayer})</h4>
        ${state.layers.map(l => `
          <div class="layer-row">
            <span>${l}</span>
            <button onclick="state.activeLayer='${l}'; renderDock();">${state.activeLayer === l ? 'Active' : 'Select'}</button>
          </div>
        `).join('')}
      </div>
      <div class="guide-card">
        <h4>Table of Contents / Text Blocks</h4>
        ${textItems.length ? textItems.map(t => `<div>• ${t.text.slice(0, 32)} (Page ${state.currentPage + 1})</div>`).join('') : '<div>कोणताही मजकूर नाही.</div>'}
      </div>
    `;
  } else if (activeDockTab === 'guide') {
    body.innerHTML = `
      <div class="guide-card">
        <h4>Adobe PageMaker 7.0 परिचय</h4>
        <p>डेस्कटॉप पब्लिशिंग (DTP) प्रोग्राम—डॉक्युमेंट, न्यूजपेपर, पुस्तक तयार करण्यासाठी[span_0](start_span)[span_0](end_span). मुख्य भाग: Title bar, Tool palette, Control palette[span_1](start_span)[span_1](end_span).</p>
      </div>
      <div class="guide-card">
        <h4>Document Setup व Page Layout</h4>
        <p>Page size (A4, Letter), Tall/Wide orientation, Double-sided/Facing pages, Margins, Insert/Remove/Sort pages, Column Guides व Autoflow[span_2](start_span)[span_2](end_span)[span_3](start_span)[span_3](end_span)[span_4](start_span)[span_4](end_span)[span_5](start_span)[span_5](end_span).</p>
      </div>
      <div class="guide-card">
        <h4>Text, Styles, TOC & Index</h4>
        <p>Font, Size, Leading, Bold/Italic/Underline, Alignment, Define Styles, Create TOC आणि Create Index[span_6](start_span)[span_6](end_span)[span_7](start_span)[span_7](end_span)[span_8](start_span)[span_8](end_span)[span_9](start_span)[span_9](end_span)[span_10](start_span)[span_10](end_span)[span_11](start_span)[span_11](end_span)[span_12](start_span)[span_12](end_span)[span_13](start_span)[span_13](end_span).</p>
      </div>
      <div class="guide-card">
        <h4>Objects, Frame, Text Wrap & Master Page</h4>
        <p>Line, Rectangle, Ellipse, Polygon, Rounded Corners, Fill/Stroke, Attach/Separate Frame, Arrange, Group, Lock, Mask/Unmask, Text Wrap, Layers आणि Master Page (L/R)[span_14](start_span)[span_14](end_span)[span_15](start_span)[span_15](end_span)[span_16](start_span)[span_16](end_span)[span_17](start_span)[span_17](end_span)[span_18](start_span)[span_18](end_span)[span_19](start_span)[span_19](end_span)[span_20](start_span)[span_20](end_span)[span_21](start_span)[span_21](end_span)[span_22](start_span)[span_22](end_span)[span_23](start_span)[span_23](end_span)[span_24](start_span)[span_24](end_span).</p>
      </div>
    `;
  } else {
    body.innerHTML = `
      <div class="guide-card">
        <h4>PDF मधील महत्त्वाचे Shortcuts</h4>
        <table>
          <tr><th>Key</th><th>Function</th></tr>
          <tr><td>Ctrl + N / O / S / P</td><td>New / Open / Save / Print[span_25](start_span)[span_25](end_span)</td></tr>
          <tr><td>Ctrl + Z / X / C / V</td><td>Undo / Cut / Copy / Paste[span_26](start_span)[span_26](end_span)[span_27](start_span)[span_27](end_span)</td></tr>
          <tr><td>Ctrl + G / Shift+Ctrl+G</td><td>Group / Ungroup[span_28](start_span)[span_28](end_span)</td></tr>
          <tr><td>Ctrl + L / Ctrl+Alt+L</td><td>Lock / Unlock[span_29](start_span)[span_29](end_span)</td></tr>
          <tr><td>Ctrl + 6 / Ctrl+Shift+6</td><td>Mask / Unmask[span_30](start_span)[span_30](end_span)</td></tr>
          <tr><td>Ctrl + 8 / Ctrl+Shift+8</td><td>Layers / Master Pages[span_31](start_span)[span_31](end_span)</td></tr>
          <tr><td>Ctrl + 0 / 1 / 5 / 7 / 2</td><td>Fit / 100% / 50% / 75% / 200%[span_32](start_span)[span_32](end_span)[span_33](start_span)[span_33](end_span)</td></tr>
        </table>
      </div>
    `;
  }
}

renderPage();
