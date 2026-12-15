(() => {
'use strict';
const KEY = 'cmf-terms-v1';
const fields = ['部件', '材质', '颜色', '工艺'];

const BUILTIN_PRESETS = [
  {
    id: 'bi_dji_shell',
    cat: '金属',
    name: '无人机流线型主壳体',
    color: 'PANTONE Cool Gray 5 C',
    hex: '#B4B8BC',
    material: 'AZ91D 镁铝合金',
    finish: '220# 细锆砂 + 哑光金属烤漆',
    process: '半固态压铸 + CNC 精修'
  },
  {
    id: 'bi_carbon_arm',
    cat: '碳纤与复材',
    name: '3K 斜纹碳纤维机臂',
    color: 'PANTONE 426 C',
    hex: '#22262C',
    material: 'T700 3K 碳纤维复合材料',
    finish: '15° 哑光抗 UV 清漆',
    process: '热压罐卷管一体成型'
  },
  {
    id: 'bi_cnc_alu',
    cat: '金属',
    name: '6061 航空铝阳极中框',
    color: 'PANTONE 432 C',
    hex: '#3B3F46',
    material: '6061-T6 铝合金',
    finish: '180# 细喷砂 + 三级硬质阳极氧化',
    process: '五轴 CNC 一体铣削'
  },
  {
    id: 'bi_pvd_ring',
    cat: '表面点缀与软胶',
    name: '光学镜头 PVD 装饰环',
    color: 'PANTONE 1665 C',
    hex: '#D9531E',
    material: 'SUS316L 不锈钢',
    finish: 'PVD 真空镀膜（琥珀橙）+ 精密滚花',
    process: '车铣复合精加工'
  },
  {
    id: 'bi_pc_abs',
    cat: '工程塑胶',
    name: '消费电子细腻晒纹外壳',
    color: 'PANTONE Cool Gray 2 C',
    hex: '#D0D3D6',
    material: 'PC+ABS 阻燃合金',
    finish: 'MT-11010 细咬花晒纹（哑光）',
    process: '双色精密注塑成型'
  },
  {
    id: 'bi_lsr_grip',
    cat: '表面点缀与软胶',
    name: '亲肤防滑握把包胶',
    color: 'PANTONE Black 6 C',
    hex: '#1E2126',
    material: '液态硅胶（LSR 65A）',
    finish: '手感油喷涂 + 防尘静电处理',
    process: 'LSR 液态硅胶二次包胶注塑'
  },
  {
    id: 'bi_mesh',
    cat: '金属',
    name: '声学腔体拉丝金属网罩',
    color: 'PANTONE 877 C',
    hex: '#8A929A',
    material: 'SUS304 不锈钢薄板',
    finish: '直纹拉丝 + 防指纹 AF 镀膜',
    process: '精密蚀刻穿孔 + 冲压折弯'
  },
  {
    id: 'bi_clear_pc',
    cat: '工程塑胶',
    name: '高透防刮光学视窗',
    color: '高透无色（透光率 ≥91%）',
    hex: '#CBD5E1',
    material: '光学级高透 PC',
    finish: 'AR 增透 + 3H 防刮硬质涂层',
    process: '高光镜面注塑成型'
  }
];

function sizeForAnnotation(state, ann) {
  const visible = (state.images || []).filter(im => !im.hidden && im.w > 0 && im.h > 0);
  const anchor = ann.anchor || { x: 0, y: 0 };
  const inside = visible.filter(im => anchor.x >= im.x && anchor.x <= im.x + im.w && anchor.y >= im.y && anchor.y <= im.y + im.h);
  const selected = visible.find(im => (state.selectedIds || []).includes(im.id));
  const image = inside[inside.length - 1] || selected || visible[0];
  const board = (state.artboards || []).find(b => (state.selectedBoardIds || []).includes(b.id)) || (state.artboards || [])[0];
  const width = image?.w || board?.w || 1123;
  return Math.max(0.25, Math.min(0.8, (width * 0.22) / 630));
}

window.__cmfxNewAnnotation = (state, ann) => {
  const scale = sizeForAnnotation(state, ann);
  if (ann && ann._keepLabel) return { scale: ann.scale ?? scale };
  const gap = Math.max(30, Math.min(110, scale * 180));
  return { scale, label: { x: ann.anchor.x + gap, y: ann.anchor.y - 50 * scale } };
};

const promptText = '请分析我上传的 CMF 文件，提取其中明确出现的部件、材质、颜色和表面处理工艺。不要猜测；合并重复词条，保留原始专业名称、型号及完整色号。仅按以下格式输出，无需解释：\nCMF-DATA-V1\n\n[部件]\n\n[材质]\n\n[颜色]\n\n[工艺]';
const empty = () => ({ 部件: [], 材质: [], 颜色: [], 工艺: [], 组件: [] });
let data;
try { data = Object.assign(empty(), JSON.parse(localStorage.getItem(KEY) || '{}')); }
catch { data = empty(); }
for (const f of [...fields, '组件']) if (!Array.isArray(data[f])) data[f] = [];

const save = () => localStorage.setItem(KEY, JSON.stringify(data));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const el = (tag, attr = {}, text = '') => Object.assign(document.createElement(tag), attr, { textContent: text });
const notify = t => { const v = document.querySelector('#cmfx-note'); if (v) v.textContent = t; };

const parseTxt = text => {
  let group = '';
  const all = [];
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const s = line.trim();
    const m = s.match(/^\[(部件|材质|颜色(?:色号)?|工艺)\]$/);
    if (m) { group = m[1].startsWith('颜色') ? '颜色' : m[1]; continue; }
    if (group && s && !s.startsWith('[') && s !== 'CMF-DATA-V1') {
      const name = s.replace(/^[-•]\s*/, '').trim();
      if (name && !all.some(x => x.group === group && x.name === name)) {
        all.push({ group, name, exists: data[group].includes(name) });
      }
    }
  }
  return all;
};
window.__cmfxParse = parseTxt;

// Theme-aware Swiss Industrial Modal Styling (No floating corner clutter!)
const style = el('style');
style.textContent = `
#cmfx-open, #cmfx-quick { display: none !important; }
#cmfx-back {
  position: fixed; inset: 0; z-index: 9998;
  background: rgba(6, 8, 12, 0.68);
  backdrop-filter: blur(5px);
  display: flex; align-items: center; justify-content: center;
  padding: 20px;
}
#cmfx-panel {
  box-sizing: border-box;
  width: min(1040px, 95vw);
  max-height: 88vh;
  border-radius: 16px;
  border: 1px solid var(--st-border-strong, rgba(255,255,255,0.16));
  background: var(--st-surface, #14171f);
  color: var(--st-ink, #f1f5f9);
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.55);
  font: 13px/1.5 var(--st-font, "Inter", "Noto Sans SC", sans-serif);
  display: flex; flex-direction: column; overflow: hidden;
}
#cmfx-panel * { box-sizing: border-box; }
#cmfx-panel header {
  padding: 16px 22px;
  border-bottom: 1px solid var(--st-border, rgba(255,255,255,0.09));
  display: flex; align-items: center; justify-content: space-between; gap: 14px;
  background: var(--st-surface, #14171f);
}
.cmfx-head-title h2 { margin: 0; font-size: 16px; font-weight: 600; color: var(--st-ink, #f1f5f9); }
.cmfx-head-title p { margin: 2px 0 0; font-size: 12px; color: var(--st-ink-2, #94a3b8); }
.cmfx-tabs {
  display: inline-flex; gap: 4px; padding: 3px;
  border-radius: 9px;
  background: var(--st-surface-2, #1b202b);
  border: 1px solid var(--st-border, rgba(255,255,255,0.09));
}
.cmfx-tabs button {
  height: 30px; padding: 0 14px; border: 0; border-radius: 6px;
  background: transparent; color: var(--st-ink-2, #94a3b8);
  font: 500 12.5px/1 inherit; cursor: pointer;
  transition: background 150ms ease, color 150ms ease;
}
.cmfx-tabs button[aria-selected="true"] {
  background: var(--st-accent, #3b82f6); color: #ffffff; font-weight: 600;
}
#cmfx-panel main { padding: 18px 22px 22px; overflow-y: auto; flex: 1; }
#cmfx-note {
  min-height: 20px; font-size: 12px; color: var(--st-signal, #f97316);
  margin-bottom: 10px; font-weight: 500;
}
.cmfx-bar {
  display: flex; align-items: center; justify-content: space-between;
  flex-wrap: wrap; gap: 10px; margin-bottom: 14px;
}
.cmfx-cats { display: flex; flex-wrap: wrap; gap: 6px; }
.cmfx-cat {
  height: 28px; padding: 0 11px; border-radius: 999px;
  border: 1px solid var(--st-border, rgba(255,255,255,0.1));
  background: var(--st-surface-2, #1b202b); color: var(--st-ink-2, #94a3b8);
  font-size: 12px; cursor: pointer; transition: all 140ms ease;
}
.cmfx-cat:hover { color: var(--st-ink, #f1f5f9); border-color: var(--st-border-strong, rgba(255,255,255,0.2)); }
.cmfx-cat.on {
  background: var(--st-accent-soft, rgba(59,130,246,0.16));
  border-color: var(--st-accent-border, rgba(59,130,246,0.45));
  color: var(--st-accent, #3b82f6); font-weight: 600;
}
.cmfx-toolbar-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
#cmfx-panel input, #cmfx-panel select {
  font: inherit; height: 32px; padding: 0 10px; min-width: 0;
  border-radius: 8px;
  border: 1px solid var(--st-border-strong, rgba(255,255,255,0.15));
  background: var(--st-surface-2, #1b202b); color: var(--st-ink, #f1f5f9);
}
#cmfx-panel input:focus { outline: none; border-color: var(--st-accent, #3b82f6); }
.cmfx-btn {
  height: 32px; padding: 0 12px; border-radius: 8px;
  border: 1px solid var(--st-border-strong, rgba(255,255,255,0.15));
  background: var(--st-surface-2, #1b202b); color: var(--st-ink, #f1f5f9);
  font: 500 12px/1 inherit; cursor: pointer; white-space: nowrap;
  display: inline-flex; align-items: center; gap: 5px;
  transition: background 140ms ease, border-color 140ms ease;
}
.cmfx-btn:hover { background: var(--st-hover, #272e3f); }
.cmfx-btn.primary {
  background: var(--st-accent, #3b82f6); border-color: var(--st-accent, #3b82f6);
  color: #ffffff; font-weight: 600;
}
.cmfx-btn.primary:hover { background: var(--st-accent-hover, #2563eb); }
.cmfx-btn.signal {
  background: var(--st-signal-soft, rgba(249,115,22,0.15));
  border-color: var(--st-signal-border, rgba(249,115,22,0.4));
  color: var(--st-signal, #f97316); font-weight: 600;
}
.cmfx-btn.signal:hover { background: var(--st-signal, #f97316); color: #ffffff; }

.cmfx-preset-grid {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px;
}
.cmfx-pcard {
  border-radius: 12px; padding: 14px;
  background: var(--st-surface-2, #1b202b);
  border: 1px solid var(--st-border, rgba(255,255,255,0.09));
  display: flex; flex-direction: column; gap: 10px;
  transition: border-color 150ms ease, background 150ms ease;
}
.cmfx-pcard:hover { border-color: var(--st-border-strong, rgba(255,255,255,0.2)); }
.cmfx-pcard-top { display: flex; align-items: center; gap: 12px; }
.cmfx-swatch {
  width: 38px; height: 38px; border-radius: 9px; flex-shrink: 0;
  border: 1px solid rgba(255,255,255,0.2);
  box-shadow: inset 0 0 0 1px rgba(0,0,0,0.15);
}
.cmfx-pcard-info { min-width: 0; flex: 1; }
.cmfx-pcard-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cmfx-pcard-title strong { font-size: 13.5px; font-weight: 600; color: var(--st-ink, #f1f5f9); }
.cmfx-pcard-cat {
  font-size: 10.5px; padding: 2px 7px; border-radius: 999px;
  background: var(--st-surface-3, #232938); color: var(--st-ink-2, #94a3b8);
}
.cmfx-pcard-color {
  font-family: var(--st-mono, monospace); font-size: 11px; color: var(--st-signal, #f97316);
  margin-top: 2px;
}
.cmfx-pcard-specs {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px;
  padding: 8px 10px; border-radius: 8px;
  background: var(--st-surface, #14171f);
  border: 1px solid var(--st-border, rgba(255,255,255,0.06));
}
.cmfx-pcard-specs div { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.cmfx-pcard-specs span { font-size: 10px; color: var(--st-ink-3, #64748b); }
.cmfx-pcard-specs em {
  font-style: normal; font-size: 11.5px; color: var(--st-ink, #f1f5f9);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.cmfx-pcard-acts { display: flex; align-items: center; gap: 8px; }
.cmfx-pcard-acts .cmfx-btn { flex: 1; justify-content: center; height: 30px; }
.cmfx-pcard-acts .cmfx-del-btn { flex: 0 0 30px; padding: 0; color: var(--st-danger, #ef4444); }

.cmfx-new-box {
  margin-bottom: 14px; padding: 12px 14px; border-radius: 11px;
  background: var(--st-surface-2, #1b202b);
  border: 1px dashed var(--st-border-strong, rgba(255,255,255,0.18));
}
.cmfx-new-grid {
  display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)) auto; gap: 8px; align-items: center;
}

/* Tab 2: 4-Column Terms */
.cmfx-columns { display: grid; grid-template-columns: repeat(4, minmax(190px, 1fr)); gap: 12px; }
.cmfx-card {
  background: var(--st-surface-2, #1b202b);
  border: 1px solid var(--st-border, rgba(255,255,255,0.09));
  border-radius: 11px; padding: 12px; min-width: 0;
}
.cmfx-card h3 {
  margin: 0 0 10px; font-size: 13px; display: flex;
  align-items: center; justify-content: space-between; color: var(--st-ink, #f1f5f9);
}
.cmfx-row { display: flex; align-items: center; gap: 5px; margin: 6px 0; }
.cmfx-row input { flex: 1; height: 29px; font-size: 12px; }
.cmfx-row .cmfx-btn { height: 29px; padding: 0 8px; font-size: 11.5px; }
.cmfx-list { max-height: 260px; overflow-y: auto; }
.cmfx-muted { color: var(--st-ink-3, #64748b); font-size: 11.5px; font-weight: 400; }

@media (max-width: 860px) {
  .cmfx-preset-grid { grid-template-columns: 1fr; }
  .cmfx-columns { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cmfx-new-grid { grid-template-columns: 1fr 1fr; }
}
`;
document.head.append(style);

// Keep hidden DOM hooks for legacy callers (redesign.js / studio-ui.js)
const openBtn = el('button', { id: 'cmfx-open', type: 'button' }, 'CMF 预设库');
document.body.append(openBtn);
const quick = el('button', { id: 'cmfx-quick', type: 'button' }, '调整选中标注');
document.body.append(quick);

function adjustSelected() {
  const st = window.__cmfStore?.getState();
  if (!st) return 0;
  const list = st.annotations.filter(a => st.selectedIds.includes(a.id));
  for (const a of list) st.updateAnnotation(a.id, { scale: sizeForAnnotation(st, a), lineWidth: 1.5, anchorSize: 5, boxStrokeWidth: 0 });
  return list.length;
}
quick.onclick = adjustSelected;

let modal = null;
let activeTab = 'presets'; // 'presets' | 'terms'
let activeCat = '全部';
let searchQ = '';
let showNewForm = false;

function allPresets() {
  const custom = (data.组件 || []).map((c, idx) => ({
    id: 'cu_' + idx,
    customIdx: idx,
    cat: '我的自定义',
    name: c.部件 || c.name || '自定义组件',
    color: c.颜色 || c.color || '',
    hex: /^#[\da-f]{6}$/i.test(c.hex || '') ? c.hex : '#64748B',
    material: c.材质 || c.material || '',
    finish: c.表面处理 || c.工艺 || c.finish || '',
    process: c.成型工艺 || c.process || ''
  }));
  return [...custom, ...BUILTIN_PRESETS];
}

function applyPresetToSelected(preset) {
  const st = window.__cmfStore?.getState();
  if (!st) return;
  const ann = st.annotations.find(a => st.selectedIds.includes(a.id));
  if (!ann) {
    notify('画布上暂无选中标注，已为你直接新建一条标注！');
    createAnnotationFromPreset(preset);
    return;
  }
  const patch = {
    name: preset.name,
    color: preset.color,
    colorPicked: preset.hex || ann.cmf?.colorPicked || '',
    material: preset.material,
    finish: preset.finish,
    process: preset.process
  };
  st.updateAnnotation(ann.id, { cmf: { ...ann.cmf, ...patch } });
  for (const [k, v] of [['color', preset.color], ['material', preset.material], ['finish', preset.finish], ['process', preset.process]]) {
    if (v && typeof st.patchAnnRow === 'function') st.patchAnnRow(ann.id, k, { value: v });
  }
  notify(`已将「${preset.name}」套用到当前选中标注`);
}

function createAnnotationFromPreset(preset) {
  const st = window.__cmfStore?.getState();
  if (!st) return;
  let board = st.artboards.find(b => st.selectedBoardIds.includes(b.id)) || st.artboards[0];
  if (!board) {
    st.addBoard?.('a4l');
    board = window.__cmfStore.getState().artboards[0];
  }
  const cur = window.__cmfStore.getState();
  const count = cur.annotations.length;
  const anchor = board
    ? { x: Math.round(board.x + board.w * (0.38 + (count % 3) * 0.11)), y: Math.round(board.y + board.h * (0.32 + (count % 4) * 0.12)) }
    : { x: 460 + (count % 3) * 40, y: 280 + (count % 4) * 40 };
  const label = { x: anchor.x + 140, y: anchor.y - 36 };
  const id = 'ann_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  cur.addAnnotation({
    id,
    anchor,
    label,
    _keepLabel: true,
    cmfxPlaced: true,
    cmf: {
      name: preset.name,
      color: preset.color,
      colorPicked: preset.hex || '#64748B',
      material: preset.material,
      finish: preset.finish,
      process: preset.process
    }
  });
  cur.select?.(id);
  notify(`已在画布新建「${preset.name}」标注，可直接拖动锚点到目标位置`);
}

function saveSelectedAsPreset() {
  const st = window.__cmfStore?.getState();
  const ann = st?.annotations.find(a => st.selectedIds.includes(a.id));
  if (!ann) {
    notify('请先在画布中选中一个已填写的标注，再点击保存为预设');
    return;
  }
  const cmf = ann.cmf || {};
  data.组件.unshift({
    部件: cmf.name || '未命名部件',
    颜色: cmf.color || '',
    hex: cmf.colorPicked || '#64748B',
    材质: cmf.material || '',
    表面处理: cmf.finish || '',
    成型工艺: cmf.process || ''
  });
  save();
  activeCat = '我的自定义';
  render();
  notify(`已将「${cmf.name || '未命名部件'}」保存到你的自定义 CMF 预设`);
}

function render() {
  if (!modal) return;
  const st = window.__cmfStore?.getState();
  const hasSelected = Boolean(st?.annotations.some(a => st.selectedIds.includes(a.id)));
  const cats = ['全部', '我的自定义', '金属', '碳纤与复材', '工程塑胶', '表面点缀与软胶'];
  const q = searchQ.trim().toLowerCase();
  const list = allPresets().filter(p => {
    if (activeCat !== '全部' && p.cat !== activeCat) return false;
    if (!q) return true;
    return [p.name, p.color, p.material, p.finish, p.process, p.cat].join(' ').toLowerCase().includes(q);
  });

  const presetsView = `
    <div class="cmfx-bar">
      <div class="cmfx-cats">
        ${cats.map(c => `<button type="button" class="cmfx-cat ${activeCat === c ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>
      <div class="cmfx-toolbar-right">
        <input type="search" id="cmfx-search" value="${esc(searchQ)}" placeholder="搜索材质 / 工艺 / 潘通…" style="width:190px">
        <button type="button" class="cmfx-btn signal" data-save-selected title="把当前选中的画布标注一键存为可复用预设">＋ 存当前标注为预设</button>
        <button type="button" class="cmfx-btn" data-toggle-new>${showNewForm ? '收起新建' : '＋ 新建预设'}</button>
      </div>
    </div>
    ${showNewForm ? `<div class="cmfx-new-box">
      <div class="cmfx-new-grid">
        <input id="cmfx-np-name" placeholder="部件名称（如：上盖）">
        <input id="cmfx-np-color" placeholder="颜色 / 潘通（如：432 C）">
        <input id="cmfx-np-mat" placeholder="材质（如：6061 铝合金）">
        <input id="cmfx-np-fin" placeholder="表面处理（如：180# 阳极）">
        <input id="cmfx-np-proc" placeholder="成型工艺（如：CNC 精铣）">
        <button type="button" class="cmfx-btn primary" data-create-preset>保存预设</button>
      </div>
    </div>` : ''}
    <div class="cmfx-preset-grid">
      ${list.length ? list.map(p => `
        <article class="cmfx-pcard">
          <div class="cmfx-pcard-top">
            <span class="cmfx-swatch" style="background:${esc(p.hex)}"></span>
            <div class="cmfx-pcard-info">
              <div class="cmfx-pcard-title">
                <strong>${esc(p.name)}</strong>
                <span class="cmfx-pcard-cat">${esc(p.cat)}</span>
              </div>
              <div class="cmfx-pcard-color">${esc(p.color || p.hex)}</div>
            </div>
          </div>
          <div class="cmfx-pcard-specs">
            <div><span>材质</span><em title="${esc(p.material)}">${esc(p.material || '—')}</em></div>
            <div><span>表面处理</span><em title="${esc(p.finish)}">${esc(p.finish || '—')}</em></div>
            <div><span>成型工艺</span><em title="${esc(p.process)}">${esc(p.process || '—')}</em></div>
          </div>
          <div class="cmfx-pcard-acts">
            <button type="button" class="cmfx-btn primary" data-apply-preset="${esc(p.id)}">${hasSelected ? '套用到当前标注' : '套用 / 新建标注'}</button>
            <button type="button" class="cmfx-btn" data-spawn-preset="${esc(p.id)}">画布新建一条</button>
            ${p.customIdx !== undefined ? `<button type="button" class="cmfx-btn cmfx-del-btn" data-del-preset="${p.customIdx}" title="删除此自定义预设">×</button>` : ''}
          </div>
        </article>
      `).join('') : '<p class="cmfx-muted">当前分类下暂无预设，点击右上角「＋ 存当前标注为预设」或「＋ 新建预设」即可创建。</p>'}
    </div>`;

  const termsView = `
    <div class="cmfx-bar">
      <span class="cmfx-muted">管理你的个人 CMF 词条字典，点击任意词条的「填入」可快速写入当前选中标注。</span>
      <div class="cmfx-toolbar-right">
        <button type="button" class="cmfx-btn" data-copy-prompt>复制 AI 词条提取提示词</button>
        <button type="button" class="cmfx-btn" data-import-file>导入 TXT / JSON</button>
        <button type="button" class="cmfx-btn" data-export-json>导出词条备份</button>
        <input type="file" id="cmfx-file-inp" accept=".txt,.json,text/plain,application/json" hidden>
      </div>
    </div>
    <div class="cmfx-columns">
      ${fields.map(f => `<section class="cmfx-card">
        <h3><span>${f}</span><span class="cmfx-muted">${data[f].length} 项</span></h3>
        <div class="cmfx-row">
          <input data-add-input="${f}" placeholder="新增${f}…">
          <button type="button" class="cmfx-btn primary" data-add="${f}">添加</button>
        </div>
        <div class="cmfx-list">${data[f].length ? data[f].map((v, i) => `<div class="cmfx-row">
          <input data-term="${f}" data-index="${i}" value="${esc(v)}">
          <button type="button" class="cmfx-btn" data-apply-term="${f}" data-index="${i}" title="写入当前选中标注">填入</button>
          <button type="button" class="cmfx-btn" data-delete="${f}" data-index="${i}" aria-label="删除">×</button>
        </div>`).join('') : '<p class="cmfx-muted" style="margin:8px 0">暂无词条</p>'}</div>
      </section>`).join('')}
    </div>`;

  modal.innerHTML = `<div id="cmfx-panel" role="dialog" aria-modal="true" aria-label="CMF 预设库与词条字典">
    <header>
      <div class="cmfx-head-title">
        <h2>CMF 预设库与词条字典</h2>
        <p>一键套用工业级材质工艺组合到画布标注，或沉淀你的专属团队 CMF 资产库。</p>
      </div>
      <div class="cmfx-tabs" role="tablist">
        <button type="button" role="tab" data-tab="presets" aria-selected="${activeTab === 'presets'}">组件预设（一键套用）</button>
        <button type="button" role="tab" data-tab="terms" aria-selected="${activeTab === 'terms'}">词条字典与导入</button>
      </div>
      <button type="button" class="cmfr-icon-close" data-close aria-label="关闭">×</button>
    </header>
    <main>
      <div id="cmfx-note" aria-live="polite"></div>
      ${activeTab === 'presets' ? presetsView : termsView}
    </main>
  </div>`;
}

function openModal() {
  if (modal) return;
  modal = el('div', { id: 'cmfx-back' });
  document.body.append(modal);
  render();

  modal.addEventListener('click', async e => {
    if (e.target === modal || e.target.closest('[data-close]')) {
      modal.remove(); modal = null; return;
    }
    const tab = e.target.closest('[data-tab]');
    if (tab) { activeTab = tab.dataset.tab; render(); return; }

    const cat = e.target.closest('[data-cat]');
    if (cat) { activeCat = cat.dataset.cat; render(); return; }

    if (e.target.closest('[data-save-selected]')) { saveSelectedAsPreset(); return; }
    if (e.target.closest('[data-toggle-new]')) { showNewForm = !showNewForm; render(); return; }

    if (e.target.closest('[data-create-preset]')) {
      const name = modal.querySelector('#cmfx-np-name')?.value.trim();
      const color = modal.querySelector('#cmfx-np-color')?.value.trim();
      const mat = modal.querySelector('#cmfx-np-mat')?.value.trim();
      const fin = modal.querySelector('#cmfx-np-fin')?.value.trim();
      const proc = modal.querySelector('#cmfx-np-proc')?.value.trim();
      if (!name && !mat) { notify('请至少填写部件名称或材质'); return; }
      data.组件.unshift({ 部件: name || '自定义部件', 颜色: color, hex: '#64748B', 材质: mat, 表面处理: fin, 成型工艺: proc });
      save(); showNewForm = false; activeCat = '我的自定义'; render();
      notify(`已保存自定义预设「${name || mat}」`);
      return;
    }

    const applyP = e.target.closest('[data-apply-preset]');
    if (applyP) {
      const p = allPresets().find(x => x.id === applyP.dataset.applyPreset);
      if (p) applyPresetToSelected(p);
      return;
    }

    const spawnP = e.target.closest('[data-spawn-preset]');
    if (spawnP) {
      const p = allPresets().find(x => x.id === spawnP.dataset.spawnPreset);
      if (p) createAnnotationFromPreset(p);
      return;
    }

    const delP = e.target.closest('[data-del-preset]');
    if (delP) {
      data.组件.splice(Number(delP.dataset.delPreset), 1);
      save(); render(); notify('已删除自定义预设'); return;
    }

    const addT = e.target.closest('[data-add]');
    if (addT) {
      const f = addT.dataset.add;
      const inp = modal.querySelector(`[data-add-input="${f}"]`);
      const v = inp?.value.trim();
      if (v && !data[f].includes(v)) { data[f].unshift(v); save(); render(); notify(`已添加「${v}」到${f}`); }
      return;
    }

    const delT = e.target.closest('[data-delete]');
    if (delT) {
      data[delT.dataset.delete].splice(Number(delT.dataset.index), 1);
      save(); render(); return;
    }

    const applyT = e.target.closest('[data-apply-term]');
    if (applyT) {
      const f = applyT.dataset.applyTerm;
      const val = data[f][Number(applyT.dataset.index)];
      const st = window.__cmfStore?.getState();
      const ann = st?.annotations.find(a => st.selectedIds.includes(a.id));
      if (!ann) { notify('请先在画布中选中一个标注框'); return; }
      const map = { 部件: 'name', 材质: 'material', 颜色: 'color', 工艺: 'finish' };
      const k = map[f];
      if (k) {
        st.updateAnnotation(ann.id, { cmf: { ...ann.cmf, [k]: val } });
        if (k !== 'name' && typeof st.patchAnnRow === 'function') st.patchAnnRow(ann.id, k, { value: val });
        notify(`已将「${val}」填入当前标注的${f}`);
      }
      return;
    }

    if (e.target.closest('[data-copy-prompt]')) {
      try { await navigator.clipboard.writeText(promptText); notify('✓ AI 词条提取提示词已复制'); }
      catch { notify('复制失败，请检查剪贴板权限'); }
      return;
    }
    if (e.target.closest('[data-import-file]')) { modal.querySelector('#cmfx-file-inp')?.click(); return; }
    if (e.target.closest('[data-export-json]')) {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement('a'), { href: url, download: 'cmf-library-backup.json' });
      a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
      notify('已导出 CMF 预设与词条备份 JSON');
    }
  });

  modal.addEventListener('input', e => {
    if (e.target.id === 'cmfx-search') {
      searchQ = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const inp = modal.querySelector('#cmfx-search');
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    }
  });

  modal.addEventListener('change', async e => {
    if (e.target.matches('[data-term]')) {
      const f = e.target.dataset.term, i = Number(e.target.dataset.index), v = e.target.value.trim();
      if (v) { data[f][i] = v; save(); notify('已保存词条修改'); }
      return;
    }
    if (e.target.id === 'cmfx-file-inp' && e.target.files?.[0]) {
      const txt = await e.target.files[0].text();
      try {
        const j = JSON.parse(txt);
        let added = 0;
        for (const f of fields) if (Array.isArray(j[f])) for (const v of j[f]) if (v && !data[f].includes(v)) { data[f].push(v); added++; }
        if (Array.isArray(j.组件)) { data.组件.push(...j.组件); added += j.组件.length; }
        save(); render(); notify(`已从 JSON 导入 ${added} 条 CMF 资产`);
      } catch {
        const items = parseTxt(txt);
        let added = 0;
        for (const it of items) if (!data[it.group].includes(it.name)) { data[it.group].push(it.name); added++; }
        save(); render(); notify(`已从文本解析导入 ${added} 条 CMF 词条`);
      }
    }
  });
}

openBtn.onclick = openModal;
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modal) { modal.remove(); modal = null; }
});
})();
