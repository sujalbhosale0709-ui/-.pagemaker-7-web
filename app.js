const STORAGE_KEY = 'pm7_autosave_v1';
const REMOTE_CHANGES_ALL_URL = 'changes/changes.all';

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
  activeMasterSide: 'L', // 'L' किंवा 'R'
  currentPage: 0,
  pages: [[]],
  pageMasterConfig: [{ L: false, R: false }],
  changeFolders: [],
  activeFolderIndex: -1,
  masterItems: [],
  masterItemsL: [],
  masterItemsR: [],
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

// वेबसाइट उघडल्यावर नेहमी कोरे पांढरे पान दिसेल; changes.all मधील फोल्डर्स खाली शेजारी येतील
state.pages = [[]];
state.pageMasterConfig = [{ L: false, R: false }];
state.currentPage = 0;
state.isMaster = false;
state.activeFolderIndex = -1;
if (!Array.isArray(state.masterItemsL)) state.masterItemsL = Array.isArray(state.masterItems) ? [...state.masterItems] : [];
if (!Array.isArray(state.masterItemsR)) state.masterItemsR = [];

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
let savedTextRange = null; // सिलेक्ट केलेल्या अक्षर/शब्द/ओळींची रेंज
let pinnedContextMenuPos = null; // टूलबॉक्स एका जागी स्थिर ठेवण्यासाठी

/* =========================================================
   SPECIAL FONT FILE (SERIAL 1-45) + ALLFONT LOADER & FONT LOCK
   ========================================================= */
const SPECIAL_FONT_FILES_ORDERED = [
  'Arial Black.ttf',
  'Arial Regular.ttf',
  'Mangal Regular.ttf',
  'Nirmala Regular.ttf',
  'Times New Roman Regular.ttf',
  'Shreelipi_0706 (1).TTF',
  'Shreelipi_0708 (1).TTF',
  'Shreelipi_0711.TTF',
  'Shreelipi_0712.TTF',
  'Shreelipi_0714.TTF',
  'Shreelipi_0715.TTF',
  'Shreelipi_2446.TTF',
  'Shreelipi_4670.TTF',
  'Shreelipi_4671.TTF',
  'Shreelipi_4672.TTF',
  'Shreelipi_4673.TTF',
  'Shreelipi_4674.TTF',
  'Shreelipi_4676.TTF',
  'Shreelipi_4684.TTF',
  'Shreelipi_5032.TTF',
  'Shivaji01.ttf',
  'Shivaji02.ttf',
  'Shivaji05.ttf',
  'K011.TTF',
  'K012.TTF',
  'K014.TTF',
  'K016.TTF',
  'K017.TTF',
  'K050.ttf',
  'KRDEV010.ttf',
  'KRDEV011.ttf',
  'KRDEV016.TTF',
  'KRDEV040 BOLD.ttf',
  'KRDEV080.TTF',
  'KRDEV40.ttf',
  'Kruti Dev 016.ttf',
  'KF-Kiran Normal.ttf',
  'Priya Normal.ttf',
  'DVW-TTGanesh Normal.ttf',
  'DVW-TTYogesh Normal.ttf',
  'ARJUN_TH.TTF',
  'ARJUN_WD.TTF',
  'Marathi Sharada Normal.ttf',
  'Marathi-Kanak Normal.ttf',
  'Priya.ttf'
];

let specialFontToolEnabled = false;
let activeSpecialFontFamily = '';

const DIRECT_TTF_SOURCES = [
  { url: 'allfont/newlipi220709.TTF', groupId: 'zipGroup_newlipi', name: 'newlipi220709', legacy: true },
  { url: 'allfont/ARJUN_TH.TTF', groupId: 'zipGroup_newlipi', name: 'ARJUN_TH', legacy: true },
  { url: 'allfont/ARJUN_WD.TTF', groupId: 'zipGroup_newlipi', name: 'ARJUN_WD', legacy: true },
  { url: 'allfont/Marathi Sharada Normal.ttf', groupId: 'zipGroup_newlipi', name: 'Marathi Sharada Normal', legacy: true },
  { url: 'allfont/Marathi-Kanak Normal.ttf', groupId: 'zipGroup_newlipi', name: 'Marathi-Kanak Normal', legacy: true },
  { url: 'allfont/Priya.ttf', groupId: 'zipGroup_newlipi', name: 'Priya', legacy: true },
  { url: 'allfont/Shreelipi_0714.TTF', groupId: 'zipGroup_shreelipi', name: 'Font30714', legacy: true }
];

const ALLFONT_ZIP_SOURCES = [
  { url: 'allfont/shreelipi.ttf.zip', groupId: 'zipGroup_shreelipi' },
  { url: 'allfont/shivaji.ttf.zip', groupId: 'zipGroup_shivaji' },
  { url: 'allfont/krutidev.ttf.zip', groupId: 'zipGroup_krutidev' },
  { url: 'allfont/kiran.ttf.zip', groupId: 'zipGroup_kiran' },
  { url: 'allfont/dvbw.ttf.zip', groupId: 'zipGroup_dvbw' }
];

const registeredFontSet = new Set();
const loadedFontFaces = [];

function getEffectiveTypingFont(itemFont) {
  if (specialFontToolEnabled && activeSpecialFontFamily) {
    return activeSpecialFontFamily;
  }
  return itemFont || document.getElementById('fontFamily').value || "'Noto Sans Devanagari', Mangal, sans-serif";
}

function resolveRenderedFontFamily(el, fallbackFont) {
  if (!el) return fallbackFont || '';
  if (el.dataset && el.dataset.lockedFont) return el.dataset.lockedFont;
  const hostItem = el.closest ? el.closest('.item') : null;
  if (hostItem) {
    const id = parseFloat(hostItem.dataset.id);
    const obj = getActiveItems().find(i => i.id === id);
    if (obj && obj.font) return obj.font;
  }
  const inlineFont = el.style && el.style.fontFamily;
  if (inlineFont) return inlineFont;
  const compFont = window.getComputedStyle ? window.getComputedStyle(el).fontFamily : '';
  return compFont || fallbackFont || '';
}

function lockDomFontFamily(el, fontStr) {
  if (!el || !fontStr) return;
  el.dataset.lockedFont = fontStr;
  el.style.setProperty('font-family', fontStr, 'important');
}

function enforceAllLockedFonts() {
  document.querySelectorAll('[data-locked-font]').forEach(el => {
    const f = el.dataset.lockedFont;
    if (f) el.style.setProperty('font-family', f, 'important');
  });
}

function isLegacyNonUnicodeFont(fontFamilyStr) {
  if (!fontFamilyStr) return false;
  const f = String(fontFamilyStr).toLowerCase();
  return (
    f.includes('newlipi') ||
    f.includes('arjun') ||
    f.includes('sharada') ||
    f.includes('kanak') ||
    f.includes('priya') ||
    f.includes('30714') ||
    f.includes('shreelipi') ||
    f.includes('shivaji') ||
    f.includes('krutidev') ||
    f.includes('kiran') ||
    f.includes('dvbw') ||
    f.includes('k01') ||
    f.includes('k050') ||
    f.includes('krdev') ||
    f.includes('kruti') ||
    f.includes('dvw-')
  );
}

const ROMAN_CONJUNCTS = [
  ['ksh', 'क्ष'], ['gy', 'ज्ञ'], ['dny', 'ज्ञ'], ['sh', 'श'], ['ch', 'छ'],
  ['kh', 'ख'], ['gh', 'घ'], ['th', 'थ'], ['dh', 'ध'], ['ph', 'फ'], ['bh', 'भ'],
  ['tr', 'त्र'], ['shr', 'श्र'], ['ny', 'ञ'], ['ng', 'ङ']
];

const ROMAN_VOWELS_INDEPENDENT = {
  'aa': 'आ', 'ee': 'ई', 'ii': 'ई', 'oo': 'ऊ', 'uu': 'ऊ',
  'ai': 'ऐ', 'au': 'औ', 'ri': 'ऋ', 'ru': 'ऋ',
  'a': 'अ', 'i': 'इ', 'u': 'उ', 'e': 'ए', 'o': 'ओ'
};

const ROMAN_MATRAS = {
  'aa': 'ा', 'ee': 'ी', 'ii': 'ी', 'oo': 'ू', 'uu': 'ू',
  'ai': 'ै', 'au': 'ौ', 'ri': 'ृ', 'ru': 'ृ',
  'a': '', 'i': 'ि', 'u': 'ु', 'e': 'े', 'o': 'ो'
};

const ROMAN_CONSONANTS = {
  'k': 'क', 'g': 'ग', 'c': 'क', 'j': 'ज', 'z': 'झ',
  't': 'त', 'd': 'द', 'n': 'न', 'p': 'प', 'b': 'ब',
  'm': 'म', 'y': 'य', 'r': 'र', 'l': 'ल', 'v': 'व',
  'w': 'व', 's': 'स', 'h': 'ह'
};

function romanWordToDevanagari(word) {
  if (!word) return '';
  const lower = word.toLowerCase();
  let out = '';
  let i = 0;

  while (i < lower.length) {
    let cons = '';
    let consLen = 0;

    for (const [pat, dev] of ROMAN_CONJUNCTS) {
      if (lower.startsWith(pat, i)) {
        cons = dev;
        consLen = pat.length;
        break;
      }
    }

    if (!cons && Object.prototype.hasOwnProperty.call(ROMAN_CONSONANTS, lower[i])) {
      cons = ROMAN_CONSONANTS[lower[i]];
      consLen = 1;
    }

    if (cons) {
      i += consLen;
      let matra = '';
      let hasExplicitVowel = false;
      for (const mKey of ['aa', 'ee', 'ii', 'oo', 'uu', 'ai', 'au', 'ri', 'ru', 'a', 'i', 'u', 'e', 'o']) {
        if (lower.startsWith(mKey, i)) {
          matra = ROMAN_MATRAS[mKey];
          i += mKey.length;
          hasExplicitVowel = true;
          break;
        }
      }

      if (!hasExplicitVowel) {
        const nextIsCons = i < lower.length && (
          ROMAN_CONJUNCTS.some(([p]) => lower.startsWith(p, i)) ||
          Object.prototype.hasOwnProperty.call(ROMAN_CONSONANTS, lower[i])
        );
        if (nextIsCons) {
          out += cons + '्';
        } else {
          out += cons;
        }
      } else {
        out += cons + matra;
      }
      continue;
    }

    let vowelMatched = false;
    for (const vKey of ['aa', 'ee', 'ii', 'oo', 'uu', 'ai', 'au', 'ri', 'ru', 'a', 'i', 'u', 'e', 'o']) {
      if (lower.startsWith(vKey, i)) {
        out += ROMAN_VOWELS_INDEPENDENT[vKey];
        i += vKey.length;
        vowelMatched = true;
        break;
      }
    }
    if (vowelMatched) continue;

    out += word[i];
    i += 1;
  }

  return out;
}

function autoConvertForSelectedFont(text, fontFamilyStr) {
  if (!text) return '';
  if (isLegacyNonUnicodeFont(fontFamilyStr)) return text;
  return text.replace(/[A-Za-z]+/g, (w) => romanWordToDevanagari(w));
}

function appendFontOptionToGroup(groupId, fontName, isLegacy = false) {
  const sel = document.getElementById('fontFamily');
  const grp = document.getElementById(groupId);
  if (!sel || !grp || !fontName) return;
  const key = `${groupId}::${fontName}`;
  if (registeredFontSet.has(key)) return;
  registeredFontSet.add(key);

  const opt = document.createElement('option');
  opt.value = isLegacy ? `'${fontName}'` : `'${fontName}', 'Tiro Devanagari Marathi', 'Mukta', 'Noto Sans Devanagari', serif`;
  opt.textContent = fontName;
  grp.appendChild(opt);
}

function extractCleanFontName(entryName) {
  const leaf = (entryName.split('/').pop() || '').replace(/\.(ttf|otf)$/i, '').trim();
  if (!leaf || leaf.startsWith('._')) return '';
  return leaf;
}

function buildFontCssValue(cleanName) {
  if (!cleanName) return "'Noto Sans Devanagari', Mangal, sans-serif";
  if (isLegacyNonUnicodeFont(cleanName)) {
    return `'${cleanName}'`;
  }
  return `'${cleanName}', 'Tiro Devanagari Marathi', 'Mukta', 'Noto Sans Devanagari', serif`;
}

async function registerExtractedFont(cleanName, arrayBuffer, groupId, isLegacy = false) {
  if (!cleanName) return;
  try {
    const face = new FontFace(cleanName, arrayBuffer);
    await face.load();
    document.fonts.add(face);
    loadedFontFaces.push(face);
    if (groupId) appendFontOptionToGroup(groupId, cleanName, isLegacy);
    enforceAllLockedFonts();
  } catch {
    if (groupId) appendFontOptionToGroup(groupId, cleanName, isLegacy);
  }
}

function renderSpecialFontListUI() {
  const listEl = document.getElementById('specialFontList');
  const toggleBtn = document.getElementById('btnSpecialFontToggle');
  const toolBtn = document.getElementById('btnFontTool');
  if (toggleBtn) {
    toggleBtn.classList.toggle('on', specialFontToolEnabled);
    toggleBtn.textContent = specialFontToolEnabled ? 'ON' : 'OFF';
  }
  if (toolBtn) {
    toolBtn.classList.toggle('active-on', specialFontToolEnabled);
  }
  if (!listEl) return;

  listEl.innerHTML = '';
  SPECIAL_FONT_FILES_ORDERED.forEach((fileName, idx) => {
    const cleanName = extractCleanFontName(fileName);
    const fontCss = buildFontCssValue(cleanName);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sfp-item' + (activeSpecialFontFamily === fontCss ? ' selected-sfp' : '');
    btn.onmousedown = (e) => e.preventDefault();
    btn.innerHTML = `<span class="sfp-num">${idx + 1}.</span><span>${cleanName}</span>`;
    btn.onclick = () => selectSpecialFontFromList(fontCss);
    listEl.appendChild(btn);
  });
}

function toggleSpecialFontPanel(e) {
  if (e) e.stopPropagation();
  const panel = document.getElementById('specialFontPanel');
  if (!panel) return;
  const isHidden = panel.style.display === 'none';
  panel.style.display = isHidden ? 'flex' : 'none';
  renderSpecialFontListUI();
}

function toggleSpecialFontMaster() {
  specialFontToolEnabled = !specialFontToolEnabled;
  if (specialFontToolEnabled && !activeSpecialFontFamily) {
    const firstClean = extractCleanFontName(SPECIAL_FONT_FILES_ORDERED[0]);
    activeSpecialFontFamily = buildFontCssValue(firstClean);
  }
  renderSpecialFontListUI();
  if (specialFontToolEnabled && activeSpecialFontFamily) {
    applySpecialFontToCurrentCursorOrSelection(activeSpecialFontFamily);
  } else if (!specialFontToolEnabled) {
    const panel = document.getElementById('specialFontPanel');
    if (panel) panel.style.display = 'none';
  }
}

function selectSpecialFontFromList(fontCss) {
  activeSpecialFontFamily = fontCss;
  specialFontToolEnabled = true;
  renderSpecialFontListUI();
  applySpecialFontToCurrentCursorOrSelection(fontCss);
  const panel = document.getElementById('specialFontPanel');
  if (panel) panel.style.display = 'none';
}

function applySpecialFontToCurrentCursorOrSelection(fontCss) {
  const editableEl = getEditableTargetForSelection();
  if (editableEl) {
    const applied = applyStyleToSelectedRange(editableEl, (span) => {
      lockDomFontFamily(span, fontCss);
    });
    if (!applied) {
      const hostDom = editableEl.closest('.item');
      const hostId = hostDom ? parseFloat(hostDom.dataset.id) : null;
      const hostObj = hostId ? getActiveItems().find(i => i.id === hostId) : null;
      if (hostObj) {
        pushUndo();
        hostObj.font = fontCss;
      }
      lockDomFontFamily(editableEl, fontCss);
      syncHostFromEditable(editableEl);
    }
    return;
  }
  if (selectedIds.length) {
    pushUndo();
    getActiveItems().forEach(it => {
      if (selectedIds.includes(it.id)) it.font = fontCss;
    });
    renderPage();
  }
}

async function loadSpecialFontFolderOrdered() {
  for (const fileName of SPECIAL_FONT_FILES_ORDERED) {
    const cleanName = extractCleanFontName(fileName);
    if (!cleanName) continue;
    try {
      const encodedUrl = encodeURI(`special font file/${fileName}`);
      const resp = await fetch(`${encodedUrl}?v=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) continue;
      const buf = await resp.arrayBuffer();
      await registerExtractedFont(cleanName, buf, null, isLegacyNonUnicodeFont(cleanName));
    } catch {}
  }
}

async function loadDirectTtfFonts() {
  for (const src of DIRECT_TTF_SOURCES) {
    try {
      const encodedUrl = encodeURI(src.url);
      const resp = await fetch(`${encodedUrl}?v=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) continue;
      const buf = await resp.arrayBuffer();
      const cleanName = src.name || extractCleanFontName(src.url);
      await registerExtractedFont(cleanName, buf, src.groupId, !!src.legacy);
    } catch {}
  }
}

async function loadSingleZipFonts(src) {
  try {
    const resp = await fetch(`${src.url}?v=${Date.now()}`, { cache: 'no-store' });
    if (!resp.ok) return;
    const buf = await resp.arrayBuffer();
    const zip = await JSZip.loadAsync(buf);
    const entries = Object.values(zip.files).filter(entry => {
      if (entry.dir) return false;
      if (entry.name.startsWith('__MACOSX/')) return false;
      return /\.(ttf|otf)$/i.test(entry.name);
    });

    const batchSize = 20;
    for (let i = 0; i < entries.length; i += batchSize) {
      const batch = entries.slice(i, i + batchSize);
      await Promise.all(batch.map(async (entry) => {
        const cleanName = extractCleanFontName(entry.name);
        if (!cleanName) return;
        const fontBuf = await entry.async('arraybuffer');
        await registerExtractedFont(cleanName, fontBuf, src.groupId, true);
      }));
    }
  } catch {}
}

async function loadFontsFromAllfontZips() {
  await loadSpecialFontFolderOrdered();
  await loadDirectTtfFonts();
  if (typeof JSZip !== 'undefined') {
    await Promise.all(ALLFONT_ZIP_SOURCES.map(src => loadSingleZipFonts(src)));
  }
  renderPage();
}

window.addEventListener('beforeprint', () => {
  loadedFontFaces.forEach(f => {
    try { document.fonts.add(f); } catch {}
  });
  enforceAllLockedFonts();
});

const page = document.getElementById('page');
const marginBox = document.getElementById('marginBox');
const pageNumBadge = document.getElementById('pageNumBadge');
const masterBanner = document.getElementById('masterBanner');

// सिलेक्ट केलेल्या मजकुराची रेंज सतत जतन ठेवणे (पुनः सिलेक्ट केल्यावरही अचूक अपडेट होईल)
document.addEventListener('selectionchange', () => {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
  const range = sel.getRangeAt(0);
  const container = range.commonAncestorContainer.nodeType === 1
    ? range.commonAncestorContainer
    : range.commonAncestorContainer.parentElement;
  if (container && container.closest && (container.closest('[contenteditable="true"]') || container.closest('.pagemaker-textbox') || container.closest('.shape-inner-text'))) {
    savedTextRange = range.cloneRange();
  }
});

// पानावर कुठेही कर्सर आल्यावर Special Font Tool ON असल्यास तोच फॉन्ट लागू करणे
document.addEventListener('focusin', (e) => {
  if (!specialFontToolEnabled || !activeSpecialFontFamily) return;
  const target = e.target;
  if (!target || !target.closest) return;
  if (target.closest('.special-font-panel, #controlPalette, .touch-strip, .menubar')) return;
  if (target.isContentEditable || target.classList.contains('text-item') || target.classList.contains('shape-inner-text')) {
    const hostDom = target.closest('.item');
    const hostId = hostDom ? parseFloat(hostDom.dataset.id) : null;
    const hostObj = hostId ? getActiveItems().find(i => i.id === hostId) : null;
    if (hostObj && !hostObj.font) {
      hostObj.font = activeSpecialFontFamily;
    }
    if (!target.dataset.lockedFont) {
      lockDomFontFamily(target, activeSpecialFontFamily);
    }
  }
});

function getEditableTargetForSelection() {
  if (document.activeElement && document.activeElement.isContentEditable) {
    return document.activeElement;
  }
  const sel = window.getSelection();
  if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
    const r = sel.getRangeAt(0);
    const c = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
    const box = c && c.closest ? c.closest('[contenteditable="true"], .shape-inner-text') : null;
    if (box && document.body.contains(box)) return box;
  }
  if (savedTextRange) {
    const c = savedTextRange.commonAncestorContainer.nodeType === 1
      ? savedTextRange.commonAncestorContainer
      : savedTextRange.commonAncestorContainer.parentElement;
    const ed = c && c.closest ? c.closest('[contenteditable="true"], .shape-inner-text') : null;
    if (ed && document.body.contains(ed)) return ed;
  }
  return null;
}

function getActiveSelectionRange(editableEl) {
  const sel = window.getSelection();
  if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
    const r = sel.getRangeAt(0);
    if (editableEl.contains(r.commonAncestorContainer)) return r.cloneRange();
  }
  if (savedTextRange && editableEl.contains(savedTextRange.commonAncestorContainer) && !savedTextRange.collapsed) {
    return savedTextRange.cloneRange();
  }
  return null;
}

function syncHostFromEditable(editableEl) {
  const hostItemDom = editableEl.closest('.item');
  const hostId = hostItemDom ? parseFloat(hostItemDom.dataset.id) : null;
  const hostObj = hostId ? getActiveItems().find(i => i.id === hostId) : null;
  if (hostObj) {
    hostObj.richHtml = editableEl.innerHTML;
    hostObj.text = editableEl.textContent;
    if (editableEl.dataset && editableEl.dataset.lockedFont) {
      hostObj.font = editableEl.dataset.lockedFont;
    }
    persistLocal();
  }
}

function restoreSelectionOnElement(el) {
  const sel = window.getSelection();
  if (!sel || !el) return;
  sel.removeAllRanges();
  const r = document.createRange();
  r.selectNodeContents(el);
  sel.addRange(r);
  savedTextRange = r.cloneRange();
}

// सिलेक्ट केलेल्या अक्षर/शब्द/ओळींवर span लावून त्यावर स्टाईल लागू करणे (कितीही वेळा पुन्हा सिलेक्ट करून बदलता येते)
function applyStyleToSelectedRange(editableEl, applyFn) {
  const range = getActiveSelectionRange(editableEl);
  if (!range) return false;

  pushUndo();
  const baseFont = resolveRenderedFontFamily(editableEl, document.getElementById('fontFamily').value);
  const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
  const endEl = range.endContainer.nodeType === 1 ? range.endContainer : range.endContainer.parentElement;
  const startSpan = startEl && startEl.closest ? startEl.closest('.pm-sel-span') : null;
  const endSpan = endEl && endEl.closest ? endEl.closest('.pm-sel-span') : null;

  const selectedTextStr = range.toString();
  let targetSpan = null;

  if (startSpan && startSpan === endSpan && startSpan.textContent.trim() === selectedTextStr.trim()) {
    targetSpan = startSpan;
  } else {
    const span = document.createElement('span');
    span.className = 'pm-sel-span';
    const frag = range.extractContents();
    // आधीच्या आतील spans मधील अनावश्यक font-size / जुने spans स्वच्छ करून नव्या स्पॅनमध्ये घ्या
    frag.querySelectorAll('.pm-sel-span').forEach(innerSp => {
      const innerFont = resolveRenderedFontFamily(innerSp, baseFont);
      const innerTextNode = document.createTextNode(innerSp.textContent);
      if (innerFont && innerFont !== baseFont) {
        const keepFontSp = document.createElement('span');
        keepFontSp.className = 'pm-sel-span';
        lockDomFontFamily(keepFontSp, innerFont);
        keepFontSp.appendChild(innerTextNode);
        innerSp.replaceWith(keepFontSp);
      } else {
        innerSp.replaceWith(innerTextNode);
      }
    });
    span.appendChild(frag);
    range.insertNode(span);
    targetSpan = span;
  }

  const existingSpanFont = resolveRenderedFontFamily(targetSpan, baseFont);
  if (existingSpanFont) lockDomFontFamily(targetSpan, existingSpanFont);
  applyFn(targetSpan);
  if (targetSpan.dataset && targetSpan.dataset.lockedFont) {
    targetSpan.style.setProperty('font-family', targetSpan.dataset.lockedFont, 'important');
  }
  restoreSelectionOnElement(targetSpan);
  syncHostFromEditable(editableEl);
  return true;
}

/* =========================================================
   + / − स्टेप बटणे व सिलेक्ट केलेल्या भागावर Lead / Word / Char
   ========================================================= */
function stepSpacing(kind, delta) {
  const inputId = kind === 'lead' ? 'lineLeading' : (kind === 'word' ? 'wordSpacingInput' : 'charSpacingInput');
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const cur = parseFloat(inp.value) || 0;
  const nextVal = Math.round((cur + delta) * 100) / 100;
  inp.value = nextVal;
  applySelectionSpacing(kind, nextVal);
}

function applySelectionSpacing(kind, rawVal) {
  const num = parseFloat(rawVal);
  if (isNaN(num)) return;

  const editableEl = getEditableTargetForSelection();
  if (editableEl) {
    const applied = applyStyleToSelectedRange(editableEl, (span) => {
      if (kind === 'lead') {
        span.style.lineHeight = Math.max(4, num) + 'px';
      } else if (kind === 'word') {
        span.style.wordSpacing = num + 'px';
      } else if (kind === 'char') {
        span.style.letterSpacing = num + 'px';
      }
    });
    if (applied) return;
  }

  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => {
    if (!selectedIds.includes(it.id)) return;
    if (kind === 'lead') it.leading = Math.max(4, num);
    else if (kind === 'word') it.wordSpacing = num;
    else if (kind === 'char') it.tracking = num;
  });
  renderPage();
}

function ensurePageMasterConfig(pageIdx) {
  if (!Array.isArray(state.pageMasterConfig)) state.pageMasterConfig = [];
  while (state.pageMasterConfig.length <= pageIdx) {
    state.pageMasterConfig.push({ L: false, R: false });
  }
  if (!state.pageMasterConfig[pageIdx]) {
    state.pageMasterConfig[pageIdx] = { L: false, R: false };
  }
  return state.pageMasterConfig[pageIdx];
}

function togglePageMaster(side) {
  if (state.isMaster) {
    alert('आधी खालील पान नंबर (उदा. 1) वर टच करा, मग त्या पानासाठी L किंवा R ON/OFF करा.');
    return;
  }
  const cfg = ensurePageMasterConfig(state.currentPage);
  cfg[side] = !cfg[side];
  persistLocal();
  renderPage();
}

/* =========================================================
   changes/changes.all फोल्डर्स बंडल, Export, Load व Clear Cache
   ========================================================= */
async function loadRemoteChangesAll() {
  try {
    const res = await fetch(`${REMOTE_CHANGES_ALL_URL}?v=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const text = await res.text();
    const data = JSON.parse(text || '{}');
    if (Array.isArray(data.changeFolders)) {
      state.changeFolders = data.changeFolders;
      if (Array.isArray(data.masterItemsL)) state.masterItemsL = data.masterItemsL;
      if (Array.isArray(data.masterItemsR)) state.masterItemsR = data.masterItemsR;
      state.pages = [[]];
      state.pageMasterConfig = [{ L: false, R: false }];
      state.currentPage = 0;
      state.activeFolderIndex = -1;
      persistLocal();
      renderPage();
    }
  } catch {}
}

function saveBundleToFolders() {
  const nonEmptyPages = [];
  const nonEmptyMasterCfg = [];
  state.pages.forEach((p, idx) => {
    if (Array.isArray(p) && p.length > 0) {
      nonEmptyPages.push(p);
      nonEmptyMasterCfg.push(ensurePageMasterConfig(idx));
    }
  });
  const pagesToStore = nonEmptyPages.length ? nonEmptyPages : [[]];
  const cfgToStore = nonEmptyMasterCfg.length ? nonEmptyMasterCfg : [ensurePageMasterConfig(0)];

  const nextIdx = state.changeFolders.length + 1;
  const folderObj = {
    id: 'folder_' + Date.now() + '_' + nextIdx,
    name: `File ${nextIdx}`,
    pageCount: pagesToStore.length,
    updatedAt: Date.now(),
    pages: JSON.parse(JSON.stringify(pagesToStore)),
    pageMasterConfig: JSON.parse(JSON.stringify(cfgToStore))
  };
  state.changeFolders.push(folderObj);
  state.pages = [[]];
  state.pageMasterConfig = [{ L: false, R: false }];
  state.currentPage = 0;
  state.activeFolderIndex = -1;
  selectedIds = [];
  selectedEl = null;
  persistLocal();
  renderPage();
}

function exportChangesAll() {
  const hasWorkOnCurrent = state.pages.some(p => Array.isArray(p) && p.length > 0);
  if (hasWorkOnCurrent) {
    saveBundleToFolders();
  }
  const payload = {
    version: 3,
    fileName: 'changes.all',
    updatedAt: Date.now(),
    masterItemsL: state.masterItemsL,
    masterItemsR: state.masterItemsR,
    changeFolders: state.changeFolders
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'changes.all';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
  persistLocal();
  renderPage();
}

function loadChangesAllFromFile(e) {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(r.result || '{}');
      if (Array.isArray(data.changeFolders)) {
        state.changeFolders = data.changeFolders;
        if (Array.isArray(data.masterItemsL)) state.masterItemsL = data.masterItemsL;
        if (Array.isArray(data.masterItemsR)) state.masterItemsR = data.masterItemsR;
        state.pages = [[]];
        state.pageMasterConfig = [{ L: false, R: false }];
        state.currentPage = 0;
        state.activeFolderIndex = -1;
        persistLocal();
        renderPage();
      } else {
        alert('या changes.all फाईलमध्ये वैध फोल्डर्स नाहीत.');
      }
    } catch {
      alert('changes.all फाईल वाचताना त्रुटी आली.');
    }
  };
  r.readAsText(f);
  e.target.value = '';
}

function openChangeFolder(folderIdx) {
  const folder = state.changeFolders[folderIdx];
  if (!folder || !Array.isArray(folder.pages) || !folder.pages.length) return;
  pushUndo();
  state.isMaster = false;
  state.activeFolderIndex = folderIdx;
  state.pages = JSON.parse(JSON.stringify(folder.pages));
  state.pageMasterConfig = Array.isArray(folder.pageMasterConfig)
    ? JSON.parse(JSON.stringify(folder.pageMasterConfig))
    : state.pages.map(() => ({ L: false, R: false }));
  state.currentPage = 0;
  selectedIds = [];
  selectedEl = null;
  renderPage();
}

function clearSavedCache() {
  if (!confirm('जुना Saved Cache साफ करायचा का?')) return;
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  state.pages = [[]];
  state.pageMasterConfig = [{ L: false, R: false }];
  state.masterItems = [];
  state.masterItemsL = [];
  state.masterItemsR = [];
  state.changeFolders = [];
  state.currentPage = 0;
  state.activeFolderIndex = -1;
  state.isMaster = false;
  selectedIds = [];
  selectedEl = null;
  renderPage();
}

/* =========================================================
   मराठी फॉन्ट व झटपट साईज, Duplicate, PixelLab Position & 0.1/0.10 Nudge
   ========================================================= */
function setQuickFontSize(sz) {
  const inp = document.getElementById('fontSize');
  if (inp) inp.value = sz;
  applySizeToActiveStyle(sz);
}

function applySizeToActiveStyle(rawSize) {
  const sizeVal = Math.max(4, Math.min(300, parseFloat(rawSize) || 12));
  const editableEl = getEditableTargetForSelection();
  if (editableEl) {
    const applied = applyStyleToSelectedRange(editableEl, (span) => {
      span.style.fontSize = sizeVal + 'px';
    });
    if (applied) return;

    const hostDom = editableEl.closest('.item');
    const hostId = hostDom ? parseFloat(hostDom.dataset.id) : null;
    const hostObj = hostId ? getActiveItems().find(i => i.id === hostId) : null;
    if (hostObj) {
      pushUndo();
      hostObj.size = sizeVal;
      editableEl.style.fontSize = sizeVal + 'px';
      syncHostFromEditable(editableEl);
      return;
    }
  }

  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => {
    if (!selectedIds.includes(it.id)) return;
    it.size = sizeVal;
  });
  renderPage();
}

function duplicateSelected() {
  if (!selectedIds.length) return alert('Duplicate करण्यासाठी आधी ऑब्जेक्ट निवडा.');
  pushUndo();
  const arr = getActiveItems();
  const nextSel = [];
  arr.forEach(it => {
    if (!selectedIds.includes(it.id)) return;
    const copy = JSON.parse(JSON.stringify(it));
    copy.id = Date.now() + Math.random();
    copy.x = Math.round(((copy.x || 0) + 18) * 100) / 100;
    copy.y = Math.round(((copy.y || 0) + 18) * 100) / 100;
    copy.locked = false;
    copy.z = arr.length + nextSel.length + 3;
    arr.push(copy);
    nextSel.push(copy.id);
  });
  selectedIds = nextSel;
  renderPage();
}

function togglePositionDrawer() {
  const drawer = document.getElementById('positionDrawer');
  const btn = document.getElementById('btnPositionBar');
  const show = drawer.style.display === 'none';
  drawer.style.display = show ? 'flex' : 'none';
  if (btn) btn.classList.toggle('active-mode', show);
  updatePosReadout();
}

function updatePosReadout() {
  const el = document.getElementById('posReadout');
  if (!el) return;
  if (selectedEl && selectedEl.item) {
    el.textContent = `X: ${Number(selectedEl.item.x || 0).toFixed(2)} | Y: ${Number(selectedEl.item.y || 0).toFixed(2)}`;
  } else {
    el.textContent = 'X: 0.00 | Y: 0.00';
  }
}

function getItemDimensions(it, dom) {
  const w = it.w || (dom ? dom.offsetWidth : 100);
  const h = it.h || (dom ? dom.offsetHeight : 30);
  return { w, h };
}

function centerSelectedOnPage() {
  if (!selectedIds.length) return alert('आधी पानावरील घटक निवडा.');
  pushUndo();
  const pW = state.orientation === 'Tall' ? state.width : state.height;
  const pH = state.orientation === 'Tall' ? state.height : state.width;
  getActiveItems().forEach(it => {
    if (!selectedIds.includes(it.id) || it.locked) return;
    const dom = page.querySelector(`.item[data-id="${it.id}"]`);
    const { w, h } = getItemDimensions(it, dom);
    it.x = Math.round(((pW - w) / 2) * 100) / 100;
    it.y = Math.round(((pH - h) / 2) * 100) / 100;
  });
  renderPage();
}

function alignSelectedTo9Point(posKey) {
  if (!selectedIds.length) return alert('आधी पानावरील घटक निवडा.');
  pushUndo();
  const pW = state.orientation === 'Tall' ? state.width : state.height;
  const pH = state.orientation === 'Tall' ? state.height : state.width;
  const leftEdge = state.marginInside;
  const rightEdge = pW - state.marginOutside;
  const topEdge = state.marginTop;
  const botEdge = pH - state.marginBottom;

  getActiveItems().forEach(it => {
    if (!selectedIds.includes(it.id) || it.locked) return;
    const dom = page.querySelector(`.item[data-id="${it.id}"]`);
    const { w, h } = getItemDimensions(it, dom);

    if (posKey.endsWith('left')) it.x = leftEdge;
    else if (posKey.endsWith('right')) it.x = Math.max(leftEdge, rightEdge - w);
    else it.x = Math.round(((pW - w) / 2) * 100) / 100;

    if (posKey.startsWith('top')) it.y = topEdge;
    else if (posKey.startsWith('bot')) it.y = Math.max(topEdge, botEdge - h);
    else it.y = Math.round(((pH - h) / 2) * 100) / 100;

    it.x = Math.round(it.x * 100) / 100;
    it.y = Math.round(it.y * 100) / 100;
  });
  renderPage();
}

function nudgeSelectedFine(dxSign, dySign) {
  if (!selectedIds.length) return alert('आधी पानावरील घटक निवडा.');
  const step = parseFloat(document.getElementById('nudgeStepSelect').value) || 0.1;
  pushUndo();
  getActiveItems().forEach(it => {
    if (!selectedIds.includes(it.id) || it.locked) return;
    it.x = Math.round(((it.x || 0) + dxSign * step) * 100) / 100;
    it.y = Math.round(((it.y || 0) + dySign * step) * 100) / 100;
  });
  renderPage();
}

/* =========================================================
   A-TO-Z SHAPES LIBRARY (PageMaker 7.0 + MS Word + Symbols)
   ========================================================= */
const ALL_SHAPES_CATALOG = [
  { id: 'rect', name: 'Rectangle', cat: 'Basic', svg: '<rect x="6" y="14" width="88" height="72" />' },
  { id: 'roundRect', name: 'Rounded Box', cat: 'Basic', svg: '<rect x="6" y="14" width="88" height="72" rx="16" ry="16" />' },
  { id: 'oval', name: 'Oval / Circle', cat: 'Basic', svg: '<ellipse cx="50" cy="50" rx="44" ry="38" />' },
  { id: 'triangle', name: 'Triangle', cat: 'Basic', svg: '<polygon points="50,8 94,90 6,90" />' },
  { id: 'rightTriangle', name: 'Right Triangle', cat: 'Basic', svg: '<polygon points="10,10 10,90 92,90" />' },
  { id: 'diamond', name: 'Diamond', cat: 'Basic', svg: '<polygon points="50,6 94,50 50,94 6,50" />' },
  { id: 'pentagon', name: 'Pentagon', cat: 'Basic', svg: '<polygon points="50,6 95,38 78,92 22,92 5,38" />' },
  { id: 'hexagon', name: 'Hexagon', cat: 'Basic', svg: '<polygon points="26,8 74,8 96,50 74,92 26,92 4,50" />' },
  { id: 'heptagon', name: 'Heptagon', cat: 'Basic', svg: '<polygon points="50,6 86,23 95,62 70,93 30,93 5,62 14,23" />' },
  { id: 'octagon', name: 'Octagon', cat: 'Basic', svg: '<polygon points="30,6 70,6 94,30 94,70 70,94 30,94 6,70 6,30" />' },
  { id: 'parallelogram', name: 'Parallelogram', cat: 'Basic', svg: '<polygon points="24,14 94,14 76,86 6,86" />' },
  { id: 'trapezoid', name: 'Trapezoid', cat: 'Basic', svg: '<polygon points="24,14 76,14 94,86 6,86" />' },
  { id: 'cross', name: 'Cross (+)', cat: 'Basic', svg: '<polygon points="36,6 64,6 64,36 94,36 94,64 64,64 64,94 36,94 36,64 6,64 6,36 36,36" />' },
  { id: 'frame', name: 'Hollow Frame', cat: 'Basic', svg: '<path fill-rule="evenodd" d="M6,10 H94 V90 H6 Z M20,24 V76 H80 V24 Z" />' },
  { id: 'donut', name: 'Ring / Donut', cat: 'Basic', svg: '<path fill-rule="evenodd" d="M50,6 A44,44 0 1,0 50,94 A44,44 0 1,0 50,6 Z M50,24 A26,26 0 1,1 50,76 A26,26 0 1,1 50,24 Z" />' },
  { id: 'semicircle', name: 'Semi-Circle', cat: 'Basic', svg: '<path d="M6,72 A44,44 0 0,1 94,72 Z" />' },
  { id: 'crescent', name: 'Moon Crescent', cat: 'Basic', svg: '<path d="M66,10 A42,42 0 1,0 66,90 A32,38 0 1,1 66,10 Z" />' },
  { id: 'heart', name: 'Heart', cat: 'Basic', svg: '<path d="M50,88 C20,66 6,48 6,30 A20,20 0 0,1 50,24 A20,20 0 0,1 94,30 C94,48 80,66 50,88 Z" />' },
  { id: 'lightning', name: 'Lightning Bolt', cat: 'Basic', svg: '<polygon points="44,6 14,54 44,54 32,94 86,42 54,42 70,6" />' },
  { id: 'cloud', name: 'Cloud', cat: 'Basic', svg: '<path d="M26,78 H76 A18,18 0 0,0 78,42 A24,24 0 0,0 32,36 A20,20 0 0,0 26,78 Z" />' },
  { id: 'teardrop', name: 'Teardrop', cat: 'Basic', svg: '<path d="M50,8 C50,8 86,46 86,66 A36,30 0 1,1 14,66 C14,46 50,8 50,8 Z" />' },
  { id: 'shield', name: 'Shield Badge', cat: 'Basic', svg: '<path d="M12,10 H88 V46 C88,72 50,92 50,92 C50,92 12,72 12,46 Z" />' },
  { id: 'cylinder', name: 'Cylinder / DB', cat: 'Basic', svg: '<path d="M12,22 A38,12 0 1,0 88,22 A38,12 0 1,0 12,22 V78 A38,12 0 0,0 88,78 V22" />' },

  { id: 'arrowRight', name: 'Right Arrow', cat: 'Arrows', svg: '<polygon points="6,32 58,32 58,14 94,50 58,86 58,68 6,68" />' },
  { id: 'arrowLeft', name: 'Left Arrow', cat: 'Arrows', svg: '<polygon points="94,32 42,32 42,14 6,50 42,86 42,68 94,68" />' },
  { id: 'arrowUp', name: 'Up Arrow', cat: 'Arrows', svg: '<polygon points="32,94 32,42 14,42 50,6 86,42 68,42 68,94" />' },
  { id: 'arrowDown', name: 'Down Arrow', cat: 'Arrows', svg: '<polygon points="32,6 32,58 14,58 50,94 86,58 68,58 68,6" />' },
  { id: 'arrowLR', name: 'Left-Right Arrow', cat: 'Arrows', svg: '<polygon points="6,50 28,22 28,38 72,38 72,22 94,50 72,78 72,62 28,62 28,78" />' },
  { id: 'arrowUD', name: 'Up-Down Arrow', cat: 'Arrows', svg: '<polygon points="50,6 78,28 62,28 62,72 78,72 50,94 22,72 38,72 38,28 22,28" />' },
  { id: 'arrow4Way', name: '4-Way Arrow', cat: 'Arrows', svg: '<polygon points="50,4 66,20 57,20 57,43 80,43 80,34 96,50 80,66 80,57 57,57 57,80 66,80 50,96 34,80 43,80 43,57 20,57 20,66 4,50 20,34 20,43 43,43 43,20 34,20" />' },
  { id: 'chevronRight', name: 'Chevron Arrow', cat: 'Arrows', svg: '<polygon points="8,16 66,16 92,50 66,84 8,84 34,50" />' },
  { id: 'pentagonArrow', name: 'Home Plate Arrow', cat: 'Arrows', svg: '<polygon points="6,16 68,16 94,50 68,84 6,84" />' },
  { id: 'notchedArrow', name: 'Notched Arrow', cat: 'Arrows', svg: '<polygon points="6,30 60,30 60,14 94,50 60,86 60,70 6,70 20,50" />' },

  { id: 'star4', name: '4-Point Star', cat: 'Stars', svg: '<polygon points="50,4 62,38 96,50 62,62 50,96 38,62 4,50 38,38" />' },
  { id: 'star5', name: '5-Point Star', cat: 'Stars', svg: '<polygon points="50,6 61,36 94,36 67,56 77,90 50,70 23,90 33,56 6,36 39,36" />' },
  { id: 'star6', name: '6-Point Star', cat: 'Stars', svg: '<polygon points="50,4 63,28 90,28 76,50 90,72 63,72 50,96 37,72 10,72 24,50 10,28 37,28" />' },
  { id: 'star8', name: '8-Point Star', cat: 'Stars', svg: '<polygon points="50,4 61,24 83,17 76,39 96,50 76,61 83,83 61,76 50,96 39,76 17,83 24,61 4,50 24,39 17,17 39,24" />' },
  { id: 'starburst12', name: '12-Point Burst', cat: 'Stars', svg: '<polygon points="50,4 58,22 73,10 71,29 90,27 78,42 96,50 78,58 90,73 71,71 73,90 58,78 50,96 42,78 27,90 29,71 10,73 22,58 4,50 22,42 10,27 29,29 27,10 42,22" />' },
  { id: 'ribbonBanner', name: 'Ribbon Banner', cat: 'Stars', svg: '<polygon points="4,28 20,28 20,16 80,16 80,28 96,28 86,52 96,76 74,76 74,64 26,64 26,76 4,76 14,52" />' },
  { id: 'scrollBanner', name: 'Horizontal Scroll', cat: 'Stars', svg: '<path d="M16,14 H88 A8,8 0 0,1 88,30 H84 V78 A8,8 0 0,1 68,78 H12 A8,8 0 0,1 12,62 H16 Z" />' },
  { id: 'waveBanner', name: 'Wave Banner', cat: 'Stars', svg: '<path d="M6,24 Q28,8 50,24 T94,24 V76 Q72,92 50,76 T6,76 Z" />' },
  { id: 'crown', name: 'Crown', cat: 'Stars', svg: '<polygon points="8,82 8,28 30,52 50,18 70,52 92,28 92,82" />' },

  { id: 'calloutRect', name: 'Speech Box', cat: 'Callouts', svg: '<polygon points="6,10 94,10 94,68 44,68 24,90 28,68 6,68" />' },
  { id: 'calloutOval', name: 'Speech Oval', cat: 'Callouts', svg: '<path d="M50,10 A44,30 0 1,1 26,65 L14,88 L38,68 A44,30 0 0,1 50,10 Z" />' },
  { id: 'calloutCloud', name: 'Thought Bubble', cat: 'Callouts', svg: '<path d="M26,66 H76 A16,16 0 0,0 78,34 A22,22 0 0,0 34,28 A18,18 0 0,0 26,66 Z" /><circle cx="24" cy="78" r="5" /><circle cx="15" cy="88" r="3" />' },
  { id: 'checkMark', name: 'Check Mark (✔)', cat: 'Callouts', svg: '<polygon points="10,54 22,42 40,60 78,18 90,30 40,84" />' },
  { id: 'xMark', name: 'Cross Mark (✖)', cat: 'Callouts', svg: '<polygon points="18,10 50,42 82,10 90,18 58,50 90,82 82,90 50,58 18,90 10,82 42,50 10,18" />' },
  { id: 'locationPin', name: 'Location Pin', cat: 'Callouts', svg: '<path d="M50,6 A30,30 0 0,1 80,36 C80,58 50,94 50,94 C50,94 20,58 20,36 A30,30 0 0,1 50,6 Z" /><circle cx="50" cy="36" r="10" />' },
  { id: 'plusMath', name: 'Plus Sign (+)', cat: 'Callouts', svg: '<polygon points="40,12 60,12 60,40 88,40 88,60 60,60 60,88 40,88 40,60 12,60 12,40 40,40" />' },
  { id: 'minusMath', name: 'Minus Sign (−)', cat: 'Callouts', svg: '<rect x="12" y="40" width="76" height="20" />' }
];

const DECORATIVE_BORDERS = [
  { id: 'doubleClassic', name: 'Double Classic Line', svg: '<rect x="3" y="3" width="94" height="94" fill="none" stroke-width="2.5" /><rect x="8" y="8" width="84" height="84" fill="none" stroke-width="1" />' },
  { id: 'cornerOrnament', name: 'Wedding Corner Frame', svg: '<rect x="4" y="4" width="92" height="92" fill="none" stroke-width="1.5" /><path d="M4,20 H20 V4 M80,4 V20 H96 M4,80 H20 V96 M80,96 V80 H96" fill="none" stroke-width="2.2" />' },
  { id: 'dashedRoyal', name: 'Dashed Certificate', svg: '<rect x="4" y="4" width="92" height="92" fill="none" stroke-width="2" stroke-dasharray="6,3" /><rect x="9" y="9" width="82" height="82" fill="none" stroke-width="1" />' },
  { id: 'thickTriple', name: 'Thick & Thin Triple', svg: '<rect x="2" y="2" width="96" height="96" fill="none" stroke-width="3" /><rect x="7" y="7" width="86" height="86" fill="none" stroke-width="1" /><rect x="11" y="11" width="78" height="78" fill="none" stroke-width="1" />' }
];

function syncMasterButtons() {
  const lBtn = document.getElementById('btnMasterL');
  const rBtn = document.getElementById('btnMasterR');
  if (lBtn) lBtn.classList.toggle('active', !!state.isMaster && state.activeMasterSide === 'L');
  if (rBtn) rBtn.classList.toggle('active', !!state.isMaster && state.activeMasterSide === 'R');

  const cfg = ensurePageMasterConfig(state.currentPage);
  const tL = document.getElementById('btnToggleMasterL');
  const tR = document.getElementById('btnToggleMasterR');
  if (tL) {
    tL.classList.toggle('on', !state.isMaster && !!cfg.L);
    tL.textContent = cfg.L ? 'L: ON' : 'L: OFF';
  }
  if (tR) {
    tR.classList.toggle('on', !state.isMaster && !!cfg.R);
    tR.textContent = cfg.R ? 'R: ON' : 'R: OFF';
  }
}

function switchActiveTool(toolName) {
  currentTool = toolName;
  document.querySelectorAll('.tool-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tool === toolName);
  });
}

function toggleMenuDropdown(e, btn) {
  e.stopPropagation();
  const group = btn.parentElement;
  const wasOpen = group.classList.contains('open');
  document.querySelectorAll('.menu-group.open').forEach(g => g.classList.remove('open'));
  if (!wasOpen) group.classList.add('open');
}
document.addEventListener('click', () => {
  document.querySelectorAll('.menu-group.open').forEach(g => g.classList.remove('open'));
});

function toggleMultiSelectMode() {
  multiSelectTouch = !multiSelectTouch;
  document.getElementById('btnMultiTouch').classList.toggle('active-mode', multiSelectTouch);
}

function enterTextEditModeOnDom(el, item) {
  if (!el || !item) return;
  selectedIds = [item.id];
  selectedEl = { el, item };
  updateSelectionVisuals();
  el.classList.add('editing-text');
  el.contentEditable = 'true';
  if (specialFontToolEnabled && activeSpecialFontFamily) {
    item.font = activeSpecialFontFamily;
    lockDomFontFamily(el, activeSpecialFontFamily);
  }
  el.focus();
}

function editSelectedTextNow() {
  if (!selectedEl) return;
  if (selectedEl.item.type === 'customShape' || selectedEl.item.type === 'borderFrame') {
    editShapeTextNow();
    return;
  }
  const isTextOrFrame = selectedEl.item.type === 'text' || selectedEl.item.type.endsWith('Frame') || selectedEl.item.isFrame;
  if (!isTextOrFrame) return;
  enterTextEditModeOnDom(selectedEl.el, selectedEl.item);
}

// मार्जिनच्या उजव्या-डाव्या आणि वर-खाली पूर्ण चौकोनात थेट लिहिण्यासाठी टेक्स्ट बॉक्स
function startDirectMarginTextBox() {
  pushUndo();
  const box = getEffectivePageBox();
  const existing = getActiveItems().find(i => i.type === 'text');
  let targetObj = existing;

  if (!targetObj) {
    targetObj = {
      id: Date.now() + Math.random(),
      type: 'text',
      text: '',
      align: 'left',
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      font: getEffectiveTypingFont(document.getElementById('fontFamily').value),
      size: parseFloat(document.getElementById('fontSize').value) || 14,
      leading: parseFloat(document.getElementById('lineLeading').value) || 18,
      tracking: parseFloat(document.getElementById('charSpacingInput').value) || 0,
      wordSpacing: parseFloat(document.getElementById('wordSpacingInput').value) || 0,
      z: getActiveItems().length + 3,
      layer: state.activeLayer
    };
    getActiveItems().push(targetObj);
  } else if (!targetObj.locked) {
    targetObj.x = box.x;
    targetObj.y = box.y;
    targetObj.w = box.w;
    targetObj.h = box.h;
  }

  selectedIds = [targetObj.id];
  switchActiveTool('pointer');
  renderPage();

  const dom = page.querySelector(`.item[data-id="${targetObj.id}"]`);
  if (dom) {
    enterTextEditModeOnDom(dom, targetObj);
  }
}

function editShapeTextNow() {
  if (!selectedEl) return;
  const inner = selectedEl.el.querySelector('.shape-inner-text');
  if (!inner) return;
  selectedEl.el.classList.add('editing-text');
  inner.contentEditable = 'true';
  if (specialFontToolEnabled && activeSpecialFontFamily) {
    selectedEl.item.font = activeSpecialFontFamily;
    lockDomFontFamily(inner, activeSpecialFontFamily);
  }
  inner.focus();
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

/* Draggable Floating Object Toolbox (Drag to Pin at Any Position) */
(function initDraggableContextMenu() {
  const cm = document.getElementById('contextMenu');
  const grip = document.getElementById('cmDragGrip');
  if (!cm || !grip) return;
  grip.addEventListener('pointerdown', (e) => {
    if (e.target && e.target.closest('.cm-close')) return;
    e.preventDefault();
    e.stopPropagation();
    const sx = e.clientX, sy = e.clientY;
    const ox = cm.offsetLeft, oy = cm.offsetTop;
    function move(ev) {
      ev.preventDefault();
      const nx = Math.min(window.innerWidth - cm.offsetWidth - 4, Math.max(4, ox + (ev.clientX - sx)));
      const ny = Math.min(window.innerHeight - cm.offsetHeight - 4, Math.max(4, oy + (ev.clientY - sy)));
      cm.style.left = nx + 'px';
      cm.style.top = ny + 'px';
      pinnedContextMenuPos = { x: nx, y: ny };
    }
    function up() {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    }
    window.addEventListener('pointermove', move, { passive: false });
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
  undoStack.push(JSON.stringify({
    pages: state.pages,
    masterItemsL: state.masterItemsL,
    masterItemsR: state.masterItemsR
  }));
  if (undoStack.length > 40) undoStack.shift();
  redoStack = [];
}
function undoAction() {
  if (!undoStack.length) return;
  redoStack.push(JSON.stringify({
    pages: state.pages,
    masterItemsL: state.masterItemsL,
    masterItemsR: state.masterItemsR
  }));
  const prev = JSON.parse(undoStack.pop());
  state.pages = prev.pages;
  state.masterItemsL = prev.masterItemsL || [];
  state.masterItemsR = prev.masterItemsR || [];
  selectedIds = []; selectedEl = null; renderPage();
}
function redoAction() {
  if (!redoStack.length) return;
  undoStack.push(JSON.stringify({
    pages: state.pages,
    masterItemsL: state.masterItemsL,
    masterItemsR: state.masterItemsR
  }));
  const next = JSON.parse(redoStack.pop());
  state.pages = next.pages;
  state.masterItemsL = next.masterItemsL || [];
  state.masterItemsR = next.masterItemsR || [];
  selectedIds = []; selectedEl = null; renderPage();
}

function getActiveItems() {
  if (state.isMaster) {
    return state.activeMasterSide === 'R' ? state.masterItemsR : state.masterItemsL;
  }
  return state.pages[state.currentPage];
}

function makePolygonClip(sides = 6, inset = 0) {
  const pts = [], total = sides * 2;
  for (let i = 0; i < total; i++) {
    const r = (i % 2 === 0) ? 50 : 50 * (1 - inset / 100);
    const angle = (Math.PI * 2 * i) / total - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(angle)).toFixed(1)}% ${(50 + r * Math.sin(angle)).toFixed(1)}%`);
  }
  return `polygon(${pts.join(', ')})`;
}

/* =========================================================
   SHAPES GALLERY (A to Z) & DECORATIVE BORDERS MODALS
   ========================================================= */
let activeShapeCat = 'All';

function openShapesGallery(cat = 'All') {
  activeShapeCat = cat;
  const cats = ['All', 'Basic', 'Arrows', 'Stars', 'Callouts'];
  const filtered = cat === 'All' ? ALL_SHAPES_CATALOG : ALL_SHAPES_CATALOG.filter(s => s.cat === cat);

  const catButtons = cats.map(c =>
    `<button class="${c === cat ? 'active' : ''}" onclick="openShapesGallery('${c}')">${c}</button>`
  ).join('');

  const cardsHtml = filtered.map(sh => `
    <div class="shape-card" onclick="insertCustomShape('${sh.id}')">
      <svg viewBox="0 0 100 100" fill="#ffffff" stroke="#000000" stroke-width="4">${sh.svg}</svg>
      <span>${sh.name}</span>
    </div>
  `).join('');

  showModal(`
    <h3>Shapes Gallery (A to Z — टच करा)</h3>
    <div class="cat-tabs">${catButtons}</div>
    <div class="shapes-grid">${cardsHtml}</div>
    <div class="modal-actions"><button onclick="closeModal()">Close</button></div>
  `);
}

function insertCustomShape(shapeId) {
  const def = ALL_SHAPES_CATALOG.find(s => s.id === shapeId);
  if (!def) return;
  pushUndo();
  const obj = {
    id: Date.now() + Math.random(),
    type: 'customShape',
    shapeId: def.id,
    svgMarkup: def.svg,
    text: '',
    x: state.marginInside + 40,
    y: state.marginTop + 40,
    w: 140,
    h: 110,
    stroke: state.activeStroke || '#000000',
    fill: state.activeFill || '#ffffff',
    strokeWidth: 2,
    z: getActiveItems().length + 3,
    layer: state.activeLayer
  };
  getActiveItems().push(obj);
  selectedIds = [obj.id];
  switchActiveTool('pointer');
  closeModal();
  renderPage();
}

function openBorderFramesModal() {
  const cardsHtml = DECORATIVE_BORDERS.map(b => `
    <div class="shape-card" onclick="insertPageBorderFrame('${b.id}')">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" stroke="#000000">${b.svg}</svg>
      <span>${b.name}</span>
    </div>
  `).join('');

  showModal(`
    <h3>Decorative Page Borders & Frames</h3>
    <p style="margin:0 0 6px;font-size:11px;color:#444;">बॉर्डर निवडताच ती गुलाबी मार्जिनमध्ये फिट होईल व मजकुराच्या मागे राहील.</p>
    <div class="shapes-grid">${cardsHtml}</div>
    <div class="modal-actions"><button onclick="closeModal()">Close</button></div>
  `);
}

function insertPageBorderFrame(borderId) {
  const def = DECORATIVE_BORDERS.find(b => b.id === borderId);
  if (!def) return;
  pushUndo();
  const box = getEffectivePageBox();
  const obj = {
    id: Date.now() + Math.random(),
    type: 'borderFrame',
    borderId: def.id,
    svgMarkup: def.svg,
    text: '',
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    stroke: state.activeStroke || '#000000',
    fill: 'none',
    strokeWidth: 2,
    z: 2,
    layer: state.activeLayer
  };
  getActiveItems().push(obj);
  selectedIds = [obj.id];
  switchActiveTool('pointer');
  closeModal();
  renderPage();
}

/* =========================================================
   वंशावळ (FAMILY TREE / BRANCHING CONNECTOR) BUILDER & LOGIC
   ========================================================= */
function clampLineThickness(val) {
  const n = parseFloat(val);
  if (isNaN(n)) return 2;
  return Math.max(0.1, Math.min(15, Math.round(n * 10) / 10));
}

function openTreeBuilderModal(isEditing = false) {
  const existing = (isEditing && selectedEl && selectedEl.item.type === 'familyTree') ? selectedEl.item : null;
  const topVal = existing ? existing.topBranches : 1;
  const botVal = existing ? existing.botBranches : 2;
  const stubVal = existing ? existing.stubHeight : 34;
  const thickVal = existing ? (existing.strokeWidth ?? 2) : 2;

  showModal(`
    <h3>🌳 वंशावळ (Family Tree) Connector</h3>
    <div class="modal-row">
      <span>वर किती टोके / उभ्या रेषा (Top):</span>
      <input id="ftTopCount" type="number" min="0" max="10" value="${topVal}" style="width:65px">
    </div>
    <div class="modal-row">
      <span>खाली किती टोके / उभ्या रेषा (Bottom):</span>
      <input id="ftBotCount" type="number" min="1" max="12" value="${botVal}" style="width:65px">
    </div>
    <div class="modal-row">
      <span>वरच्या व खालच्या टोकांची उंची (Stub Height):</span>
      <input id="ftStubH" type="number" min="3" max="140" value="${stubVal}" style="width:65px">
    </div>
    <div class="modal-row">
      <span>रेषेची जाडी (0.1 ते 15):</span>
      <input id="ftThick" type="number" min="0.1" max="15" step="0.1" value="${thickVal}" style="width:65px">
    </div>
    <div class="modal-actions">
      <button onclick="closeModal()">Cancel</button>
      <button onclick="saveFamilyTreeConnector(${existing ? 'true' : 'false'})">${existing ? 'Update वंशावळ' : 'Insert वंशावळ'}</button>
    </div>
  `);
}

function saveFamilyTreeConnector(isUpdate) {
  const topBranches = Math.max(0, Math.min(10, parseInt(document.getElementById('ftTopCount').value, 10) || 0));
  const botBranches = Math.max(1, Math.min(12, parseInt(document.getElementById('ftBotCount').value, 10) || 2));
  const stubHeight = Math.max(3, Math.min(140, parseInt(document.getElementById('ftStubH').value, 10) || 12));
  const strokeWidth = clampLineThickness(document.getElementById('ftThick').value);

  pushUndo();
  if (isUpdate && selectedEl && selectedEl.item.type === 'familyTree') {
    const it = selectedEl.item;
    it.topBranches = topBranches;
    it.botBranches = botBranches;
    it.stubHeight = stubHeight;
    it.strokeWidth = strokeWidth;
    it.h = Math.max(it.h, stubHeight * 2 + 4);
  } else {
    const defaultW = Math.max(220, Math.max(topBranches, botBranches) * 90);
    const obj = {
      id: Date.now() + Math.random(),
      type: 'familyTree',
      topBranches,
      botBranches,
      stubHeight,
      strokeWidth,
      x: state.marginInside + 40,
      y: state.marginTop + 70,
      w: defaultW,
      h: stubHeight * 2 + 4,
      stroke: '#000000',
      z: getActiveItems().length + 4,
      layer: state.activeLayer
    };
    getActiveItems().push(obj);
    selectedIds = [obj.id];
  }
  switchActiveTool('pointer');
  closeModal();
  renderPage();
}

function computeBranchXPositions(count, totalW) {
  if (count <= 0) return [];
  if (count === 1) return [Math.round(totalW / 2)];
  const pad = 16;
  const usable = Math.max(20, totalW - pad * 2);
  const step = usable / (count - 1);
  const arr = [];
  for (let i = 0; i < count; i++) {
    arr.push(Math.round(pad + i * step));
  }
  return arr;
}

function addTextAtTreeTip(treeItem, tipXOnPage, tipYOnPage, isTop) {
  pushUndo();
  const boxW = 110;
  const boxH = 38;
  const x = Math.max(4, Math.min(page.offsetWidth - boxW - 4, Math.round(tipXOnPage - boxW / 2)));
  const y = isTop
    ? Math.max(4, Math.round(tipYOnPage - boxH - 4))
    : Math.min(page.offsetHeight - boxH - 4, Math.round(tipYOnPage + 4));

  const txtObj = {
    id: Date.now() + Math.random(),
    type: 'text',
    text: '',
    align: 'center',
    x,
    y,
    w: boxW,
    h: boxH,
    font: getEffectiveTypingFont(document.getElementById('fontFamily').value),
    size: 11,
    leading: 13.5,
    z: getActiveItems().length + 5,
    layer: state.activeLayer
  };
  getActiveItems().push(txtObj);
  selectedIds = [txtObj.id];
  renderPage();

  const dom = page.querySelector(`.item[data-id="${txtObj.id}"]`);
  if (dom) {
    enterTextEditModeOnDom(dom, txtObj);
  }
}

/* Floating Toolbox (Long-Press to Open, Drag to Pin at Any Position) */
function hideContextMenu() { document.getElementById('contextMenu').style.display = 'none'; }

function showContextMenuAt(x, y) {
  const cm = document.getElementById('contextMenu');
  const treeBtn = document.getElementById('cmTreeConfigBtn');
  const shapeTxtBtn = document.getElementById('cmEditShapeTextBtn');

  if (selectedEl && selectedEl.item) {
    const curW = selectedEl.item.w || selectedEl.el.offsetWidth || 150;
    const curH = selectedEl.item.h || selectedEl.el.offsetHeight || 48;
    document.getElementById('cmWidthInput').value = curW;
    document.getElementById('cmHeightInput').value = curH;

    if (treeBtn) treeBtn.style.display = selectedEl.item.type === 'familyTree' ? 'flex' : 'none';
    if (shapeTxtBtn) {
      const isShape = selectedEl.item.type === 'customShape' || selectedEl.item.type === 'borderFrame';
      shapeTxtBtn.style.display = isShape ? 'flex' : 'none';
    }
  }
  cm.style.display = 'flex';
  const targetX = pinnedContextMenuPos ? pinnedContextMenuPos.x : Math.min(window.innerWidth - 250, Math.max(8, x));
  const targetY = pinnedContextMenuPos ? pinnedContextMenuPos.y : Math.min(window.innerHeight - 400, Math.max(8, y));
  cm.style.left = targetX + 'px';
  cm.style.top = targetY + 'px';
}

function nudgeBoxSize(dim, delta) {
  if (!selectedEl || selectedEl.item.locked) return;
  pushUndo();
  const it = selectedEl.item;
  const curW = it.w || selectedEl.el.offsetWidth || 150;
  const curH = it.h || selectedEl.el.offsetHeight || 48;
  if (dim === 'w') {
    it.w = Math.max(40, curW + delta);
    document.getElementById('cmWidthInput').value = it.w;
  } else {
    it.h = Math.max(10, curH + delta);
    if (it.type === 'familyTree') {
      it.stubHeight = Math.max(3, Math.round((it.h - 4) / 2));
    }
    document.getElementById('cmHeightInput').value = it.h;
  }
  renderPage();
}

function setBoxSizeDirect(dim, rawVal) {
  if (!selectedEl || selectedEl.item.locked) return;
  const val = parseInt(rawVal, 10);
  if (isNaN(val) || val < 10) return;
  pushUndo();
  const it = selectedEl.item;
  if (dim === 'w') {
    it.w = Math.max(40, val);
  } else {
    it.h = val;
    if (it.type === 'familyTree') {
      it.stubHeight = Math.max(3, Math.round((it.h - 4) / 2));
    }
  }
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
  const allLists = [...state.pages, state.masterItemsL, state.masterItemsR];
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
  if (!selectedEl || selectedEl.item.locked) return alert('आधी टेक्स्ट बॉक्स किंवा ऑब्जेक्ट निवडा (किंवा Position Locked असल्यास Unlock करा).');
  pushUndo();
  const box = getEffectivePageBox();
  selectedEl.item.x = box.x;
  selectedEl.item.y = box.y;
  selectedEl.item.w = box.w;
  selectedEl.item.h = box.h;
  renderPage();
}

function fitBoxToColumnMargin() {
  if (!selectedEl || selectedEl.item.locked) return alert('आधी टेक्स्ट बॉक्स किंवा ऑब्जेक्ट निवडा (किंवा Position Locked असल्यास Unlock करा).');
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
  if (state.isMaster) {
    masterBanner.textContent = state.activeMasterSide === 'R' ? 'MASTER PAGE — R (Right)' : 'MASTER PAGE — L (Left)';
  }
  pageNumBadge.textContent = '';
  pageNumBadge.style.display = 'none';

  page.querySelectorAll('.item').forEach(n => n.remove());
  selectedEl = null;

  const visibleLayers = new Set(state.layers.filter(l => l.visible).map(l => l.name));
  const lockedLayers = new Set(state.layers.filter(l => l.locked).map(l => l.name));

  // सध्याच्या पानावर L किंवा R मास्टर ON असल्यास ते घटक दाखवणे
  if (!state.isMaster) {
    const cfg = ensurePageMasterConfig(state.currentPage);
    if (cfg.L && Array.isArray(state.masterItemsL)) {
      state.masterItemsL.forEach(item => {
        if (!visibleLayers.has(item.layer || 'Default')) return;
        page.appendChild(createDomItem(item, true, false));
      });
    }
    if (cfg.R && Array.isArray(state.masterItemsR)) {
      state.masterItemsR.forEach(item => {
        if (!visibleLayers.has(item.layer || 'Default')) return;
        page.appendChild(createDomItem(item, true, false));
      });
    }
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
    if (selectedEl.item.size) document.getElementById('fontSize').value = selectedEl.item.size;
    if (selectedEl.item.leading) document.getElementById('lineLeading').value = selectedEl.item.leading;
    document.getElementById('wordSpacingInput').value = selectedEl.item.wordSpacing ?? 0;
    document.getElementById('charSpacingInput').value = selectedEl.item.tracking ?? 0;
  }
  updatePosReadout();

  syncMasterButtons();
  updateSelectionVisuals();
  enforceAllLockedFonts();

  const zoomPct = Math.round((parseFloat(document.getElementById('zoomSelect').value) || 1) * 100);
  document.getElementById('statusBar').textContent =
    `${state.isMaster ? 'Master Page (' + state.activeMasterSide + ')' : 'Page ' + formatPageNumber(state.currentPage + 1) + ' of ' + state.pages.length} | ${zoomPct}%`;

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
    dom.querySelectorAll('.sel-handle, .windowshade-top, .windowshade-bot, .tree-span-handle, .tree-stub-handle').forEach(h => h.remove());
    if (active && item) {
      if (!item.locked) {
        ['nw','n','ne','e','se','s','sw','w'].forEach(dir => {
          const h = document.createElement('div');
          h.className = `sel-handle h-${dir}`;
          h.dataset.dir = dir;
          attach8HandleResize(h, dom, item);
          dom.appendChild(h);
        });

        if (item.type === 'familyTree') {
          const stubH = item.stubHeight || 12;
          const leftH = document.createElement('div');
          leftH.className = 'tree-span-handle';
          leftH.style.left = '-8px';
          leftH.style.top = (stubH - 7) + 'px';
          leftH.title = 'डावीकडे पूर्ण रचना ओढा (उजवे टोक स्थिर)';
          attachTreeSpanDrag(leftH, dom, item, 'left');
          dom.appendChild(leftH);

          const rightH = document.createElement('div');
          rightH.className = 'tree-span-handle';
          rightH.style.right = '-8px';
          rightH.style.top = (stubH - 7) + 'px';
          rightH.title = 'उजवीकडे पूर्ण रचना ओढा (डावे टोक स्थिर)';
          attachTreeSpanDrag(rightH, dom, item, 'right');
          dom.appendChild(rightH);

          const stubCtrl = document.createElement('div');
          stubCtrl.className = 'tree-stub-handle';
          stubCtrl.style.bottom = '-14px';
          stubCtrl.textContent = '↕';
          stubCtrl.title = 'वरच्या व खालच्या टोकांची उंची एकत्र कमी-जास्त करा';
          attachTreeStubDrag(stubCtrl, dom, item);
          dom.appendChild(stubCtrl);
        }
      }

      if (item.type === 'text' || item.type.endsWith('Frame') || item.isFrame) {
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
    }
  });
}

function attachTreeSpanDrag(handle, el, item, side) {
  handle.addEventListener('pointerdown', (e) => {
    if (!item || item.locked) return;
    e.stopPropagation();
    e.preventDefault();
    pushUndo();
    const sx = e.clientX;
    const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
    const origX = item.x;
    const origW = item.w || 220;
    const fixedRightEdge = origX + origW;

    function onMove(ev) {
      ev.preventDefault();
      const dx = Math.round((ev.clientX - sx) / zoom);
      if (side === 'right') {
        item.x = origX;
        item.w = Math.max(40, origW + dx);
      } else {
        const nextX = Math.min(fixedRightEdge - 40, origX + dx);
        item.x = nextX;
        item.w = Math.max(40, fixedRightEdge - nextX);
      }
      renderPage();
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      persistLocal();
    }
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
  });
}

function attachTreeStubDrag(handle, el, item) {
  handle.addEventListener('pointerdown', (e) => {
    if (!item || item.locked) return;
    e.stopPropagation();
    e.preventDefault();
    pushUndo();
    const sy = e.clientY;
    const zoom = parseFloat(document.getElementById('zoomSelect').value) || 1;
    const origStub = item.stubHeight || 12;

    function onMove(ev) {
      ev.preventDefault();
      const dy = Math.round((ev.clientY - sy) / zoom);
      const nextStub = Math.max(3, Math.min(140, origStub + Math.round(dy / 2)));
      item.stubHeight = nextStub;
      item.h = nextStub * 2 + 4;
      renderPage();
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      persistLocal();
    }
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
  });
}

function threadNextTextBlock(sourceItem) {
  const src = sourceItem || (selectedEl && selectedEl.item);
  if (!src || !src.text) return alert('Threaded flow साठी मजकूर असलेला Text Block निवडा.');
  const half = Math.ceil(src.text.length / 2);
  const overflowPart = src.text.slice(half);
  src.text = src.text.slice(0, half);
  src.richHtml = null;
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
      if (dir.includes('s')) {
        item.h = Math.max(10, origH + dy);
        if (item.type === 'familyTree') item.stubHeight = Math.max(3, Math.round((item.h - 4) / 2));
      }
      if (dir.includes('w')) { item.w = Math.max(24, origW - dx); item.x = origX + dx; }
      if (dir.includes('n')) {
        item.h = Math.max(10, origH - dy); item.y = origY + dy;
        if (item.type === 'familyTree') item.stubHeight = Math.max(3, Math.round((item.h - 4) / 2));
      }
      if (item.type === 'familyTree') {
        renderPage();
        return;
      }
      el.style.left = item.x + 'px'; el.style.top = item.y + 'px';
      el.style.width = item.w + 'px'; el.style.height = item.h + 'px';
      document.getElementById('objX').value = item.x;
      document.getElementById('objY').value = item.y;
      document.getElementById('objW').value = item.w;
      document.getElementById('objH').value = item.h;
      updatePosReadout();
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
  const isPosLocked = item.locked || layerLocked;
  const isTextBox = item.type === 'text' || isFrame;
  el.className = `item ${item.type}-item` +
    (isTextBox ? ' pagemaker-textbox' : '') +
    (isFrame ? ' frame-item' : '') +
    (isPosLocked ? ' locked' : '') +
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

  if (isMasterGhost) { el.style.pointerEvents = 'none'; el.style.opacity = '0.92'; }

  if (item.type === 'image') {
    el.src = item.src;
  } else if (item.type === 'customShape' || item.type === 'borderFrame') {
    const strokeCol = item.stroke || '#000000';
    const fillCol = item.type === 'borderFrame' ? 'none' : (item.fill || '#ffffff');
    const sw = clampLineThickness(item.strokeWidth ?? 2);
    el.innerHTML = `
      <svg class="shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none" fill="${fillCol}" stroke="${strokeCol}" stroke-width="${sw}" vector-effect="non-scaling-stroke">
        ${item.svgMarkup}
      </svg>
      <div class="shape-inner-text">${item.text || ''}</div>
    `;
    const inner = el.querySelector('.shape-inner-text');
    if (item.richHtml) inner.innerHTML = item.richHtml;
    const shapeFont = item.font || document.getElementById('fontFamily').value || "'Noto Sans Devanagari', Mangal, sans-serif";
    if (!item.font) item.font = shapeFont;
    inner.style.color = strokeCol;
    lockDomFontFamily(inner, shapeFont);
    inner.querySelectorAll('[data-locked-font]').forEach(sp => {
      sp.style.setProperty('font-family', sp.dataset.lockedFont, 'important');
    });
    inner.style.fontSize = (item.size || 12) + 'px';
    inner.style.fontWeight = item.bold ? 'bold' : 'normal';
    if (!isMasterGhost) {
      el.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        el.classList.add('editing-text');
        inner.contentEditable = 'true';
        if (specialFontToolEnabled && activeSpecialFontFamily) {
          item.font = activeSpecialFontFamily;
          lockDomFontFamily(inner, activeSpecialFontFamily);
        }
        inner.focus();
      });
      inner.addEventListener('pointerdown', (e) => {
        if (inner.isContentEditable) e.stopPropagation();
      });
      inner.addEventListener('input', () => {
        item.text = inner.textContent;
        item.richHtml = inner.innerHTML;
        persistLocal();
      });
      inner.addEventListener('blur', (ev) => {
        const nextFocus = ev.relatedTarget;
        if (nextFocus && nextFocus.closest && nextFocus.closest('#controlPalette, .touch-strip, .menubar, .special-font-panel')) return;
        inner.contentEditable = 'false';
        el.classList.remove('editing-text');
        lockDomFontFamily(inner, item.font || shapeFont);
        item.text = inner.textContent;
        item.richHtml = inner.innerHTML;
        persistLocal();
      });
    }
  } else if (item.type === 'familyTree') {
    const totalW = Math.max(40, item.w || 220);
    item.w = totalW;
    el.style.width = totalW + 'px';

    const stubH = Math.max(3, item.stubHeight || 12);
    const barY = stubH + 2;
    const totalH = stubH * 2 + 4;
    item.h = totalH;
    el.style.height = totalH + 'px';

    const sw = clampLineThickness(item.strokeWidth ?? 2);
    const strokeCol = item.stroke || '#000000';
    const topCount = item.topBranches ?? 1;
    const botCount = item.botBranches ?? 2;

    const topXs = computeBranchXPositions(topCount, totalW);
    const botXs = computeBranchXPositions(botCount, totalW);

    const allXs = [...topXs, ...botXs];
    const minBarX = allXs.length ? Math.min(...allXs) : 16;
    const maxBarX = allXs.length ? Math.max(...allXs) : totalW - 16;

    let linesSvg = '';
    if (maxBarX > minBarX) {
      linesSvg += `<line x1="${minBarX}" y1="${barY}" x2="${maxBarX}" y2="${barY}" stroke="${strokeCol}" stroke-width="${sw}" stroke-linecap="square" />`;
    }
    topXs.forEach(tx => {
      linesSvg += `<line x1="${tx}" y1="2" x2="${tx}" y2="${barY}" stroke="${strokeCol}" stroke-width="${sw}" stroke-linecap="square" />`;
    });
    botXs.forEach(bx => {
      linesSvg += `<line x1="${bx}" y1="${barY}" x2="${bx}" y2="${totalH - 2}" stroke="${strokeCol}" stroke-width="${sw}" stroke-linecap="square" />`;
    });

    el.innerHTML = `<svg class="tree-svg" viewBox="0 0 ${totalW} ${totalH}">${linesSvg}</svg>`;

    if (!isMasterGhost) {
      topXs.forEach(tx => {
        const plus = document.createElement('div');
        plus.className = 'tree-tip-plus';
        plus.textContent = '+';
        plus.style.left = tx + 'px';
        plus.style.top = '0px';
        plus.title = 'येथे मजकूर लिहा';
        plus.addEventListener('pointerdown', (ev) => {
          ev.stopPropagation();
          addTextAtTreeTip(item, item.x + tx, item.y, true);
        });
        el.appendChild(plus);
      });

      botXs.forEach(bx => {
        const plus = document.createElement('div');
        plus.className = 'tree-tip-plus';
        plus.textContent = '+';
        plus.style.left = bx + 'px';
        plus.style.top = totalH + 'px';
        plus.title = 'येथे मजकूर लिहा';
        plus.addEventListener('pointerdown', (ev) => {
          ev.stopPropagation();
          addTextAtTreeTip(item, item.x + bx, item.y + totalH, false);
        });
        el.appendChild(plus);
      });
    }
  } else if (item.type === 'table') {
    let html = '<table>';
    for (let r = 0; r < (item.rows || 3); r++) {
      html += '<tr>';
      for (let c = 0; c < (item.cols || 3); c++) html += `<td contenteditable="true">R${r + 1}C${c + 1}</td>`;
      html += '</tr>';
    }
    html += '</table>';
    el.innerHTML = html;
  } else if (isTextBox) {
    const activeFontName = item.font || document.getElementById('fontFamily').value || "'Noto Sans Devanagari', Mangal, sans-serif";
    if (!item.font) item.font = activeFontName;
    if (item.richHtml && !isMasterGhost) {
      el.innerHTML = item.richHtml;
    } else {
      let displayTxt = item.text || (isFrame ? 'Frame' : 'मजकूर येथे लिहा');
      if (isMasterGhost) displayTxt = displayTxt.replace(/LM|RM/g, formatPageNumber(state.currentPage + 1));
      if (!isMasterGhost) {
        displayTxt = autoConvertForSelectedFont(displayTxt, activeFontName);
      }
      el.textContent = displayTxt;
    }
    el.style.color = item.reverse ? '#ffffff' : (item.stroke || '#000000');
    if (item.reverse) el.style.background = '#000000';
    lockDomFontFamily(el, activeFontName);
    el.querySelectorAll('[data-locked-font]').forEach(sp => {
      sp.style.setProperty('font-family', sp.dataset.lockedFont, 'important');
    });
    el.style.fontSize = (item.size || 12) + 'px';
    el.style.lineHeight = (item.leading || 14.4) + 'px';
    el.style.letterSpacing = (item.tracking || 0) + 'px';
    el.style.wordSpacing = (item.wordSpacing || 0) + 'px';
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
    if (isTextBox) {
      el.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        enterTextEditModeOnDom(el, item);
      });
      el.addEventListener('input', () => {
        item.text = el.textContent;
        item.richHtml = el.innerHTML;
        persistLocal();
      });
      el.addEventListener('blur', (ev) => {
        const nextFocus = ev.relatedTarget;
        if (nextFocus && nextFocus.closest && nextFocus.closest('#controlPalette, .touch-strip, .menubar, .special-font-panel')) {
          return;
        }
        el.contentEditable = 'false';
        el.classList.remove('editing-text');
        const lockedFont = resolveRenderedFontFamily(el, item.font || document.getElementById('fontFamily').value || "'Noto Sans Devanagari', Mangal, sans-serif");
        item.font = lockedFont;
        lockDomFontFamily(el, lockedFont);
        el.querySelectorAll('[data-locked-font]').forEach(sp => {
          sp.style.setProperty('font-family', sp.dataset.lockedFont, 'important');
        });
        item.text = el.textContent;
        item.richHtml = el.innerHTML;
        switchActiveTool('pointer');
        persistLocal();
      });
    }

    el.addEventListener('pointerdown', (e) => {
      if (el.isContentEditable || e.target.isContentEditable) {
        e.stopPropagation();
        return;
      }
      if (e.target.classList && (
        e.target.classList.contains('sel-handle') ||
        e.target.classList.contains('tree-tip-plus') ||
        e.target.classList.contains('tree-span-handle') ||
        e.target.classList.contains('tree-stub-handle')
      )) return;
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
      updatePosReadout();
      document.getElementById('objX').value = item.x;
      document.getElementById('objY').value = item.y;
      document.getElementById('objW').value = item.w || el.offsetWidth;
      document.getElementById('objH').value = item.h || el.offsetHeight;
      document.getElementById('rotateDeg').value = item.rotate || 0;
      document.getElementById('skewDeg').value = item.skew || 0;
      if (item.size) document.getElementById('fontSize').value = item.size;
      if (item.leading) document.getElementById('lineLeading').value = item.leading;
      document.getElementById('wordSpacingInput').value = item.wordSpacing ?? 0;
      document.getElementById('charSpacingInput').value = item.tracking ?? 0;

      const lpTimer = setTimeout(() => { showContextMenuAt(e.clientX, e.clientY); }, 550);
      const cancelLp = () => clearTimeout(lpTimer);
      window.addEventListener('pointermove', cancelLp, { once: true });
      window.addEventListener('pointerup', cancelLp, { once: true });

      if (isPosLocked) {
        e.stopPropagation();
        return;
      }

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
          updatePosReadout();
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
    const t = btn.dataset.tool;
    if (t === 'shapesGallery' || t === 'familyTree' || t === 'fontTool') return;
    switchActiveTool(t);
  });
});

/* Single-Box Creation & Deselect on Empty Page Tap */
page.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) return;
  if (e.target !== page && e.target !== marginBox && e.target !== pageNumBadge) return;

  if (document.activeElement && document.activeElement.isContentEditable) {
    document.activeElement.blur();
  }

  if (currentTool === 'pointer' || currentTool === 'hand' || currentTool === 'rotate' || currentTool === 'crop' || currentTool === 'shapesGallery' || currentTool === 'familyTree' || currentTool === 'fontTool') {
    selectedIds = [];
    selectedEl = null;
    updateSelectionVisuals();
    updatePosReadout();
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
    font: getEffectiveTypingFont(document.getElementById('fontFamily').value),
    size: parseFloat(document.getElementById('fontSize').value) || 12,
    leading: parseFloat(document.getElementById('lineLeading').value) || 14.4,
    tracking: parseFloat(document.getElementById('charSpacingInput').value) || 0,
    wordSpacing: parseFloat(document.getElementById('wordSpacingInput').value) || 0,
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
    if (dom) { enterTextEditModeOnDom(dom, newItem); }
  }
});

/* Control Palette & Typography Functions (Selection-Aware & Active Style Locked) */
function switchCpView(mode) {
  document.getElementById('btnCharView').classList.toggle('active', mode === 'char');
  document.getElementById('btnParaView').classList.toggle('active', mode === 'para');
  document.getElementById('cpCharView').style.display = mode === 'char' ? 'flex' : 'none';
  document.getElementById('cpParaView').style.display = mode === 'para' ? 'flex' : 'none';
}

function applyFormat() {
  const fontVal = document.getElementById('fontFamily').value;
  const sizeVal = parseFloat(document.getElementById('fontSize').value) || 12;
  const leadVal = parseFloat(document.getElementById('lineLeading').value) || 14.4;
  const rotVal = parseInt(document.getElementById('rotateDeg').value, 10) || 0;
  const skewVal = parseInt(document.getElementById('skewDeg').value, 10) || 0;

  const editableEl = getEditableTargetForSelection();
  if (editableEl) {
    const applied = applyStyleToSelectedRange(editableEl, (span) => {
      lockDomFontFamily(span, fontVal);
      span.style.fontSize = sizeVal + 'px';
      span.style.lineHeight = leadVal + 'px';
    });
    if (applied) return;
  }

  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => {
    if (!selectedIds.includes(it.id)) return;
    it.font = fontVal;
    it.size = sizeVal;
    it.leading = leadVal;
    if (!it.locked) {
      it.rotate = rotVal;
      it.skew = skewVal;
    }
  });
  renderPage();
}

function applyParaProps() {
  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => {
    if (!selectedIds.includes(it.id)) return;
    it.leftIndent = +document.getElementById('pLeftInd').value || 0;
    it.firstIndent = +document.getElementById('pFirstInd').value || 0;
    it.spaceBefore = +document.getElementById('pSpaceBefore').value || 0;
  });
  renderPage();
}

function applyTracking() {
  const tr = parseFloat(document.getElementById('trackPreset').value) || 0;
  const charInp = document.getElementById('charSpacingInput');
  if (charInp) charInp.value = tr;
  applySelectionSpacing('char', tr);
}

function applyPos() {
  if (!selectedEl || selectedEl.item.locked) return;
  pushUndo();
  selectedEl.item.x = parseFloat(document.getElementById('objX').value) || 0;
  selectedEl.item.y = parseFloat(document.getElementById('objY').value) || 0;
  renderPage();
}

function applyDimensions() {
  if (!selectedEl || selectedEl.item.locked) return;
  pushUndo();
  const wVal = parseInt(document.getElementById('objW').value, 10);
  const hVal = parseInt(document.getElementById('objH').value, 10);
  if (wVal > 0) selectedEl.item.w = Math.max(40, wVal);
  if (hVal > 0) {
    selectedEl.item.h = hVal;
    if (selectedEl.item.type === 'familyTree') {
      selectedEl.item.stubHeight = Math.max(3, Math.round((hVal - 4) / 2));
    }
  }
  renderPage();
}

function toggleProp(prop) {
  const editableEl = getEditableTargetForSelection();
  if (editableEl) {
    const applied = applyStyleToSelectedRange(editableEl, (span) => {
      if (prop === 'bold') {
        const cur = span.style.fontWeight === 'bold';
        span.style.fontWeight = cur ? 'normal' : 'bold';
      } else if (prop === 'italic') {
        const cur = span.style.fontStyle === 'italic';
        span.style.fontStyle = cur ? 'normal' : 'italic';
      } else if (prop === 'underline') {
        const hasU = span.style.textDecoration.includes('underline');
        span.style.textDecoration = hasU ? 'none' : 'underline';
      } else if (prop === 'strike') {
        const hasS = span.style.textDecoration.includes('line-through');
        span.style.textDecoration = hasS ? 'none' : 'line-through';
      } else if (prop === 'reverse') {
        const isRev = span.style.backgroundColor === 'rgb(0, 0, 0)' || span.style.backgroundColor === '#000000';
        span.style.backgroundColor = isRev ? 'transparent' : '#000000';
        span.style.color = isRev ? 'inherit' : '#ffffff';
      }
    });
    if (applied) return;
  }

  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) it[prop] = !it[prop]; });
  renderPage();
}

function setAlign(al) {
  const editableEl = getEditableTargetForSelection();
  if (editableEl) {
    const hostDom = editableEl.closest('.item');
    const hostId = hostDom ? parseFloat(hostDom.dataset.id) : null;
    const hostObj = hostId ? getActiveItems().find(i => i.id === hostId) : null;
    if (hostObj) {
      pushUndo();
      hostObj.align = al;
      renderPage();
      return;
    }
  }
  if (!selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) it.align = al; });
  renderPage();
}

function applyParagraphStyle(name) {
  const st = state.styles[name];
  if (!st || !selectedIds.length) return;
  pushUndo();
  getActiveItems().forEach(it => { if (selectedIds.includes(it.id)) Object.assign(it, st); });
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
    state.pages = [[]]; state.pageMasterConfig = [{ L: false, R: false }];
    state.masterItemsL = []; state.masterItemsR = [];
    state.currentPage = 0; state.isMaster = false; state.activeFolderIndex = -1; selectedIds = [];
    openDocSetup();
  }
}
function addPage() {
  state.pages.push([]);
  state.pageMasterConfig.push({ L: false, R: false });
  state.currentPage = state.pages.length - 1;
  state.isMaster = false;
  renderPage();
}
function removeCurrentPage() {
  if (state.isMaster || state.pages.length <= 1) return;
  state.pages.splice(state.currentPage, 1);
  state.pageMasterConfig.splice(state.currentPage, 1);
  state.currentPage = Math.max(0, state.currentPage - 1);
  renderPage();
}
function prevPage() { if (state.currentPage > 0) { state.currentPage--; renderPage(); } }
function nextPage() { if (state.currentPage < state.pages.length - 1) { state.currentPage++; renderPage(); } }
function goToPagePrompt() {
  const p = +prompt(`Go to Page (1 to ${state.pages.length}):`, state.currentPage + 1);
  if (p >= 1 && p <= state.pages.length) { state.isMaster = false; state.currentPage = p - 1; renderPage(); }
}
function switchToMaster(side) {
  const targetSide = side || state.activeMasterSide || 'L';
  if (state.isMaster && state.activeMasterSide === targetSide) {
    state.isMaster = false;
  } else {
    state.isMaster = true;
    state.activeMasterSide = targetSide;
  }
  selectedIds = [];
  selectedEl = null;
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

  // खालच्या पट्टीमध्ये पेजेसच्या शेजारी प्रत्येक अपलोड/जतन केलेल्या फाइलचे फोल्डर
  const folderBar = document.getElementById('changeFoldersBar');
  if (!folderBar) return;
  folderBar.innerHTML = '';
  (state.changeFolders || []).forEach((fld, idx) => {
    const pCount = Array.isArray(fld.pages) ? fld.pages.length : (fld.pageCount || 1);
    const fBtn = document.createElement('button');
    fBtn.className = 'pm-folder-tab' + (state.activeFolderIndex === idx ? ' active' : '');
    fBtn.textContent = `📁 ${fld.name || ('File ' + (idx + 1))} (${pCount}p)`;
    fBtn.title = `${fld.name || ('File ' + (idx + 1))} — ${pCount} पेजेस उघडण्यासाठी टच करा`;
    fBtn.onclick = () => openChangeFolder(idx);
    folderBar.appendChild(fBtn);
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
        const movedCfg = state.pageMasterConfig.splice(dragFrom, 1)[0];
        state.pageMasterConfig.splice(dragTo, 0, movedCfg);
        openSortPagesModal();
      }
    };
  });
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
  if (!selectedEl) return;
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
      <button onclick="if(selectedEl&&selectedEl.item.text){const ld=document.getElementById('tabLeader').value;selectedEl.item.text+=(ld==='none'?'    ':ld);}closeModal();renderPage();">Insert Tab</button>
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

function openDefineColorsModal() {
  showModal(`
    <h3>Define Colors</h3>
    <div class="modal-row"><span>Color Name:</span><input id="dcName" type="text" value="Spot Blue"></div>
    <div class="modal-row"><span>Pick Color:</span><input id="dcHex" type="color" value="#0055ff"></div>
    <div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const c=document.getElementById('dcHex').value;state.colors.push(c);applySwatch(c,'fill');closeModal();openFloatingDock('colors');">Save Color</button></div>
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

function openLinksManager() {
  showModal(`<h3>Links Manager</h3>${state.linksLog.length ? state.linksLog.map(l => `<div class="list-row"><span>${l.name}</span><span>Page ${l.page}</span></div>`).join('') : '<p>कोणतीही बाह्य फाईल लिंक केलेली नाही.</p>'}<div class="modal-actions"><button onclick="closeModal()">OK</button></div>`);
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

function openFillStrokeModal() {
  if (!selectedEl) return;
  const curThick = clampLineThickness(selectedEl.item.strokeWidth ?? 2);
  showModal(`
    <h3>Fill and Stroke</h3>
    <div class="modal-row"><span>Fill Color:</span><input id="fsFill" type="color" value="${selectedEl.item.fill && selectedEl.item.fill !== 'none' ? selectedEl.item.fill : '#ffffff'}"></div>
    <div class="modal-row"><span>Transparent Fill:</span><input id="fsNoFill" type="checkbox" ${selectedEl.item.fill === 'none' ? 'checked' : ''}></div>
    <div class="modal-row"><span>Stroke Color:</span><input id="fsStroke" type="color" value="${selectedEl.item.stroke||'#000000'}"></div>
    <div class="modal-row"><span>Stroke Width (0.1 - 15):</span><input id="fsThick" type="number" min="0.1" max="15" step="0.1" value="${curThick}" style="width:65px"></div>
    <div class="modal-actions">
      <button onclick="closeModal()">Cancel</button>
      <button onclick="selectedEl.item.fill=document.getElementById('fsNoFill').checked?'none':document.getElementById('fsFill').value;selectedEl.item.stroke=document.getElementById('fsStroke').value;selectedEl.item.strokeWidth=clampLineThickness(document.getElementById('fsThick').value);closeModal();renderPage();">OK</button>
    </div>
  `);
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

function openInsertPagesModal() {
  showModal(`<h3>Insert Pages</h3><div class="modal-row"><span>Pages:</span><input id="insN" type="number" min="1" max="30" value="1" style="width:65px"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const n=+document.getElementById('insN').value||1;for(let i=0;i<n;i++){state.pages.push([]);state.pageMasterConfig.push({L:false,R:false});}closeModal();renderPage();">Insert</button></div>`);
}
function openRemovePagesModal() {
  showModal(`<h3>Remove Pages</h3><div class="modal-row"><span>From:</span><input id="rmF" type="number" value="1" style="width:55px"><span>Through:</span><input id="rmT" type="number" value="1" style="width:55px"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const f=Math.max(1,+document.getElementById('rmF').value),t=Math.min(state.pages.length,+document.getElementById('rmT').value);if(state.pages.length-(t-f+1)>=1){state.pages.splice(f-1,t-f+1);state.pageMasterConfig.splice(f-1,t-f+1);state.currentPage=0;}closeModal();renderPage();">OK</button></div>`);
}
function openAlignObjectsModal() {
  showModal(`<h3>Align Objects</h3><div class="modal-actions"><button onclick="getActiveItems().forEach(i=>{if(!i.locked)i.x=state.marginInside;});closeModal();renderPage();">Align Left</button><button onclick="centerSelectedOnPage();closeModal();">Center on Page</button><button onclick="getActiveItems().forEach(i=>{if(!i.locked)i.y=state.marginTop;});closeModal();renderPage();">Align Top</button><button onclick="closeModal()">Close</button></div>`);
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
  showModal(`<h3>Print / Save as PDF</h3><div class="modal-row"><span>Pages:</span><span>All (${state.pages.length}) — Clean Layout</span></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="closeModal();triggerCleanPrintPreview();">Open PDF / Print</button></div>`);
}

function openFindChangeModal() { showModal(`<h3>Find / Change</h3><div class="modal-row"><span>Find:</span><input id="fW" type="text"></div><div class="modal-row"><span>Change to:</span><input id="rW" type="text"></div><div class="modal-actions"><button onclick="closeModal()">Cancel</button><button onclick="const a=document.getElementById('fW').value,b=document.getElementById('rW').value;if(a)state.pages.forEach(p=>p.forEach(i=>{if(i.text){i.text=i.text.split(a).join(b);i.richHtml=null;}}));closeModal();renderPage();">Change All</button></div>`); }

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
    const objs = getActiveItems().filter(i => i.type === 'text');
    parts.forEach((t, idx) => { if (objs[idx]) { objs[idx].text = t; objs[idx].richHtml = null; } });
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

function exportProjectBackup() {
  const n = (prompt('Project Backup File Name:', 'Untitled-1') || 'Untitled-1').trim().replace(/\.pmd(\.json)?$/i, '') || 'Untitled-1';
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${n}.pmd.json`;
  a.click();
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
  if (confirm('Publication बंद करून नवीन पेज उघडायचे का?')) {
    state.pages = [[]]; state.pageMasterConfig = [{ L: false, R: false }];
    state.currentPage = 0; state.activeFolderIndex = -1; selectedIds = []; renderPage();
  }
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
  const editableEl = getEditableTargetForSelection();
  if (editableEl) {
    const applied = applyStyleToSelectedRange(editableEl, (span) => {
      if (target === 'stroke') span.style.color = col;
      else span.style.backgroundColor = col;
    });
    if (applied) return;
  }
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
    const step = e.shiftKey ? 10 : (parseFloat(document.getElementById('nudgeStepSelect')?.value) || 1);
    getActiveItems().forEach(it => {
      if (!selectedIds.includes(it.id) || it.locked) return;
      if (k === 'arrowup') it.y = Math.round(((it.y || 0) - step) * 100) / 100;
      if (k === 'arrowdown') it.y = Math.round(((it.y || 0) + step) * 100) / 100;
      if (k === 'arrowleft') it.x = Math.round(((it.x || 0) - step) * 100) / 100;
      if (k === 'arrowright') it.x = Math.round(((it.x || 0) + step) * 100) / 100;
    });
    renderPage();
    return;
  }

  if (e.key === 'Tab') { e.preventDefault(); toggleAllPalettes(); }
  else if (ctrl && !e.shiftKey && k === 'n') { e.preventDefault(); newPublication(); }
  else if (ctrl && e.shiftKey && k === 'p') { e.preventDefault(); openDocSetup(); }
  else if (ctrl && !e.shiftKey && k === 's') { e.preventDefault(); saveJSON(); }
  else if (ctrl && e.shiftKey && k === 's') { e.preventDefault(); saveAsJSON(); }
  else if (ctrl && !e.shiftKey && k === 'd') { e.preventDefault(); duplicateSelected(); }
  else if (ctrl && !e.shiftKey && k === 'p') { e.preventDefault(); openPrintModal(); }
  else if (ctrl && !e.shiftKey && k === 'z') { e.preventDefault(); undoAction(); }
  else if (ctrl && e.shiftKey && k === 'z') { e.preventDefault(); redoAction(); }
  else if (ctrl && !e.shiftKey && k === 'x') { e.preventDefault(); cutItem(); }
  else if (ctrl && !e.shiftKey && k === 'c') { e.preventDefault(); copyItem(); }
  else if (ctrl && !e.shiftKey && k === 'v') { e.preventDefault(); pasteItem(); }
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
  else if (ctrl && !e.shiftKey && k === '8') { e.preventDefault(); openFloatingDock('layers'); }
  else if (ctrl && e.shiftKey && k === '8') { e.preventDefault(); switchToMaster('L'); }
  else if (ctrl && !e.shiftKey && k === 'j') { e.preventDefault(); openFloatingDock('colors'); }
  else if (ctrl && !e.shiftKey && k === 'f') { e.preventDefault(); openFindChangeModal(); }
  else if (e.key === 'Delete') { deleteSelected(); }
});

renderSpecialFontListUI();
renderPage();
loadRemoteChangesAll();
loadFontsFromAllfontZips();
