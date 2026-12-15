'use strict';

(() => {
  const store = window.__cmfStore;
  if (!store) return;

  // ==================== 1. BUILT-IN + CUSTOM CMF CHIPS ====================
  const CUSTOM_CHIPS_KEY = 'cmf-custom-chips-v1';
  const AUTO_PANTONE_KEY = 'cmf-auto-pantone-v1';

  const defaultOptions = {
    material: ['ABS', 'PC', 'PC+ABS', '铝合金', '不锈钢', '硅胶', 'PP', 'PA', 'POM', '锌合金', '镁合金', 'TPU', '玻璃', '陶瓷', '亚克力', '木材'],
    finish: ['哑面', '磨砂', '阳极氧化', '喷砂', '拉丝', 'PVD', '亮面', '喷漆', '电镀', '抛光', '丝印', '镭雕'],
    process: ['注塑成型', 'CNC加工', '压铸成型', '冲压成型', '钣金折弯', '挤出成型', '吹塑成型', '3D打印']
  };

  let customChips = { material: [], finish: [], process: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOM_CHIPS_KEY) || '{}');
    for (const k of ['material', 'finish', 'process']) {
      if (Array.isArray(saved[k])) customChips[k] = saved[k].filter(Boolean);
    }
  } catch {}

  const saveCustomChips = () => {
    try { localStorage.setItem(CUSTOM_CHIPS_KEY, JSON.stringify(customChips)); } catch {}
  };

  let autoPantone = true;
  try {
    const v = localStorage.getItem(AUTO_PANTONE_KEY);
    if (v !== null) autoPantone = v === 'true';
  } catch {}

  const getOptions = key => {
    const base = defaultOptions[key] || [];
    const extra = customChips[key] || [];
    return [...base, ...extra.filter(item => !base.includes(item))];
  };

  const COLLAPSED_LIMIT = 6;
  const expandedGroups = { material: false, finish: false, process: false };
  let addingGroup = null; // 'material' | 'finish' | 'process' | null
  let chipSearch = '';
  let calloutMode = 'single';
  let inspectorTab = 'basic'; // 'basic' | 'material' | 'notes'
  let partsFilter = '';

  // Initialize persisted Studio theme (default: dark neutral studio chrome)
  const savedTheme = localStorage.getItem('cmf-studio-theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme); // 'single' | 'continuous'

  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const $ = (selector, root = document) => root.querySelector(selector);
  const sameRefs = (a, b, keys) => !!b && keys.every(key => a[key] === b[key]);

  // ==================== 2. PANTONE SOLID COATED (C) PALETTE & CIELAB MATCHING ====================
  const PANTONE_C = [
    // Whites, Ivories & Warm Neutrals
    ['PANTONE 11-0601 TCX', '#F4F5F0'], ['PANTONE Warm White', '#F5F2EB'],
    ['PANTONE 7500 C', '#DFD1A7'], ['PANTONE 7501 C', '#D5C398'], ['PANTONE 7502 C', '#C7B082'],
    ['PANTONE 7527 C', '#D6D2C4'], ['PANTONE 7528 C', '#C5BFB0'], ['PANTONE 7529 C', '#B1A898'],
    ['PANTONE 7530 C', '#9B9283'], ['PANTONE 7531 C', '#82786B'], ['PANTONE 7532 C', '#635B50'],
    ['PANTONE 7533 C', '#4B433A'], ['PANTONE 7534 C', '#D0CBC1'], ['PANTONE 7535 C', '#BAB5AA'],
    ['PANTONE 7536 C', '#A39E93'], ['PANTONE 7537 C', '#C8C9C7'], ['PANTONE 7538 C', '#B4B7B4'],
    ['PANTONE 7539 C', '#9B9F9C'], ['PANTONE 7540 C', '#5B6770'], ['PANTONE 7541 C', '#D9E1E2'],
    ['PANTONE 7542 C', '#A4BCC2'], ['PANTONE 7543 C', '#98A4AE'], ['PANTONE 7544 C', '#768692'],
    ['PANTONE 7545 C', '#425563'], ['PANTONE 7546 C', '#253746'], ['PANTONE 7547 C', '#131E29'],
    // Cool Grays 1C - 11C
    ['PANTONE Cool Gray 1 C', '#D9D9D6'], ['PANTONE Cool Gray 2 C', '#D0D0CE'],
    ['PANTONE Cool Gray 3 C', '#C8C9C7'], ['PANTONE Cool Gray 4 C', '#BBBCBC'],
    ['PANTONE Cool Gray 5 C', '#B1B3B3'], ['PANTONE Cool Gray 6 C', '#A7A8AA'],
    ['PANTONE Cool Gray 7 C', '#97999B'], ['PANTONE Cool Gray 8 C', '#888B8D'],
    ['PANTONE Cool Gray 9 C', '#75787B'], ['PANTONE Cool Gray 10 C', '#63666A'],
    ['PANTONE Cool Gray 11 C', '#53565A'],
    // Warm Grays 1C - 11C
    ['PANTONE Warm Gray 1 C', '#D7D2CB'], ['PANTONE Warm Gray 2 C', '#CBC4BC'],
    ['PANTONE Warm Gray 3 C', '#BFB8AF'], ['PANTONE Warm Gray 4 C', '#B6ADA5'],
    ['PANTONE Warm Gray 5 C', '#ACA39A'], ['PANTONE Warm Gray 6 C', '#A59C94'],
    ['PANTONE Warm Gray 7 C', '#968C83'], ['PANTONE Warm Gray 8 C', '#8C8279'],
    ['PANTONE Warm Gray 9 C', '#83786F'], ['PANTONE Warm Gray 10 C', '#796E65'],
    ['PANTONE Warm Gray 11 C', '#6E6259'],
    // Industrial Silvers, Titanium, Space Grays & Blacks
    ['PANTONE 420 C', '#C7C9C7'], ['PANTONE 421 C', '#B2B4B2'], ['PANTONE 422 C', '#9EA2A2'],
    ['PANTONE 423 C', '#898D8D'], ['PANTONE 424 C', '#707372'], ['PANTONE 425 C', '#54585A'],
    ['PANTONE 426 C', '#25282A'], ['PANTONE 427 C', '#D0D3D4'], ['PANTONE 428 C', '#C1C6C8'],
    ['PANTONE 429 C', '#A2AAAD'], ['PANTONE 430 C', '#7C878E'], ['PANTONE 431 C', '#5B6770'],
    ['PANTONE 432 C', '#333F48'], ['PANTONE 433 C', '#1D252D'], ['PANTONE 419 C', '#212322'],
    ['PANTONE 441 C', '#C6CAC9'], ['PANTONE 442 C', '#ADB3B2'], ['PANTONE 443 C', '#919A99'],
    ['PANTONE 444 C', '#747F7E'], ['PANTONE 445 C', '#505759'], ['PANTONE 446 C', '#3F4444'],
    ['PANTONE 447 C', '#373A36'], ['PANTONE 877 C', '#8A8D8F'], ['PANTONE 871 C', '#84754E'],
    ['PANTONE 872 C', '#85714D'], ['PANTONE 876 C', '#8B634B'],
    ['PANTONE Black C', '#2D2926'], ['PANTONE Black 2 C', '#332F21'], ['PANTONE Black 3 C', '#212721'],
    ['PANTONE Black 4 C', '#31261D'], ['PANTONE Black 5 C', '#3E2B2E'], ['PANTONE Black 6 C', '#101820'],
    ['PANTONE Black 7 C', '#3D3935'],
    // Blues & Navies
    ['PANTONE 2767 C', '#13294B'], ['PANTONE 281 C', '#00205B'], ['PANTONE 282 C', '#041E42'],
    ['PANTONE 286 C', '#0032A0'], ['PANTONE 289 C', '#0C2340'], ['PANTONE 2925 C', '#009CDE'],
    ['PANTONE 293 C', '#003DA5'], ['PANTONE 2945 C', '#004C97'], ['PANTONE 2995 C', '#00A9E0'],
    ['PANTONE 300 C', '#005EB8'], ['PANTONE 3015 C', '#00629B'], ['PANTONE 534 C', '#1B365D'],
    ['PANTONE 540 C', '#003057'], ['PANTONE 5415 C', '#5B7F95'], ['PANTONE 5425 C', '#7A99AC'],
    ['PANTONE 5435 C', '#A6BBC8'], ['PANTONE 5445 C', '#C2D1D9'], ['PANTONE 654 C', '#003B71'],
    ['PANTONE 7687 C', '#1D428A'], ['PANTONE 2708 C', '#B8C9E1'], ['PANTONE 2718 C', '#5C82C1'],
    // Greens, Sages & Teals
    ['PANTONE 3165 C', '#004851'], ['PANTONE 320 C', '#009CA6'], ['PANTONE 321 C', '#008C95'],
    ['PANTONE 3278 C', '#009B77'], ['PANTONE 3305 C', '#004B3E'], ['PANTONE 3435 C', '#154734'],
    ['PANTONE 349 C', '#046A38'], ['PANTONE 5535 C', '#1F3A33'], ['PANTONE 554 C', '#205C40'],
    ['PANTONE 5555 C', '#507268'], ['PANTONE 5565 C', '#78948A'], ['PANTONE 5575 C', '#98AE9E'],
    ['PANTONE 5615 C', '#5E6A5E'], ['PANTONE 5635 C', '#94A596'], ['PANTONE 5655 C', '#B8C4B8'],
    ['PANTONE 5743 C', '#4B573E'], ['PANTONE 5763 C', '#6D714B'], ['PANTONE 5783 C', '#A3A889'],
    ['PANTONE 624 C', '#7BA098'], ['PANTONE 7473 C', '#279989'], ['PANTONE 7724 C', '#00966C'],
    ['PANTONE 7737 C', '#5C9731'], ['PANTONE 7742 C', '#4A773C'],
    // Reds, Terracotta, Oranges & Yellows
    ['PANTONE 021 C', '#FE5000'], ['PANTONE 116 C', '#FFCD00'], ['PANTONE 1235 C', '#FFB81C'],
    ['PANTONE 130 C', '#F2A900'], ['PANTONE 1375 C', '#FF9E1B'], ['PANTONE 1505 C', '#FF6900'],
    ['PANTONE 1585 C', '#FF6A13'], ['PANTONE 165 C', '#FF6720'], ['PANTONE 1665 C', '#DC4405'],
    ['PANTONE 172 C', '#FA4616'], ['PANTONE 1795 C', '#D22630'], ['PANTONE 186 C', '#C8102E'],
    ['PANTONE 187 C', '#A6192E'], ['PANTONE 199 C', '#D50032'], ['PANTONE 200 C', '#BA0C2F'],
    ['PANTONE 202 C', '#862633'], ['PANTONE 485 C', '#DA291C'], ['PANTONE 7406 C', '#F1C400'],
    ['PANTONE 7408 C', '#F6BE00'], ['PANTONE 7520 C', '#DFB19B'], ['PANTONE 7521 C', '#CE9E88'],
    ['PANTONE 7522 C', '#B36A53'], ['PANTONE 7578 C', '#DC582A'], ['PANTONE 7597 C', '#B94700'],
    ['PANTONE 7621 C', '#AB2328'], ['PANTONE 7622 C', '#8A2A2B'],
    // Purples, Pinks & Browns
    ['PANTONE 2587 C', '#8246AF'], ['PANTONE 2597 C', '#5C068C'], ['PANTONE 2685 C', '#330072'],
    ['PANTONE 2725 C', '#685BC7'], ['PANTONE 4625 C', '#4F2C1D'], ['PANTONE 4635 C', '#864A33'],
    ['PANTONE 4655 C', '#B8846D'], ['PANTONE 4675 C', '#D8B5A2'], ['PANTONE 4695 C', '#5B3427'],
    ['PANTONE 476 C', '#4E3629'], ['PANTONE 4975 C', '#47262B'], ['PANTONE 505 C', '#672146'],
    ['PANTONE 5115 C', '#4F2D49'], ['PANTONE 5195 C', '#4A3041'], ['PANTONE 692 C', '#E2B4BD'],
    ['PANTONE 694 C', '#BA7B8B'], ['PANTONE 7437 C', '#E6BCD3'], ['PANTONE 7516 C', '#9E5330'],
    ['PANTONE 7518 C', '#693F23'], ['PANTONE 7655 C', '#8F6A93']
  ];

  function hexToRgb(hex) {
    const clean = String(hex || '').replace('#', '');
    if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  function rgbToLab(r, g, b) {
    let sr = r / 255, sg = g / 255, sb = b / 255;
    sr = sr > 0.04045 ? Math.pow((sr + 0.055) / 1.055, 2.4) : sr / 12.92;
    sg = sg > 0.04045 ? Math.pow((sg + 0.055) / 1.055, 2.4) : sg / 12.92;
    sb = sb > 0.04045 ? Math.pow((sb + 0.055) / 1.055, 2.4) : sb / 12.92;
    let x = (sr * 0.4124 + sg * 0.3576 + sb * 0.1805) / 0.95047;
    let y = (sr * 0.2126 + sg * 0.7152 + sb * 0.0722) / 1.00000;
    let z = (sr * 0.0193 + sg * 0.1192 + sb * 0.9505) / 1.08883;
    const f = t => t > 0.008856 ? Math.cbrt(t) : (7.787 * t) + (16 / 116);
    x = f(x); y = f(y); z = f(z);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }

  const PANTONE_LAB = PANTONE_C.map(([code, hex]) => {
    const rgb = hexToRgb(hex);
    return { code, hex, lab: rgbToLab(rgb[0], rgb[1], rgb[2]) };
  });

  function findClosestPantones(hex, limit = 3) {
    const rgb = hexToRgb(hex);
    if (!rgb) return [];
    const [L1, a1, b1] = rgbToLab(rgb[0], rgb[1], rgb[2]);
    return PANTONE_LAB
      .map(item => {
        const dL = L1 - item.lab[0];
        const da = a1 - item.lab[1];
        const db = b1 - item.lab[2];
        const de = Math.sqrt(dL * dL + da * da + db * db);
        const matchPct = Math.max(50, Math.min(99, Math.round(100 - de * 1.4)));
        return { code: item.code, hex: item.hex, de, matchPct };
      })
      .sort((a, b) => a.de - b.de)
      .slice(0, limit);
  }

  function lookupPantoneHex(text) {
    if (!text) return null;
    const hexMatch = String(text).match(/#[0-9a-f]{6}/i);
    if (hexMatch) return hexMatch[0].toUpperCase();
    const norm = String(text).toLowerCase().replace(/\s+/g, '');
    const found = PANTONE_C.find(([code]) => {
      const c = code.toLowerCase().replace(/\s+/g, '');
      const short = c.replace('pantone', '');
      return norm.includes(short) || c.includes(norm);
    });
    return found ? found[1] : null;
  }

  // Image element cache for instant anchor pixel sampling
  const imgCache = new Map();
  function loadImageObj(dataUrl) {
    if (imgCache.has(dataUrl)) return Promise.resolve(imgCache.get(dataUrl));
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => { imgCache.set(dataUrl, img); resolve(img); };
      img.onerror = reject;
      img.src = dataUrl;
    });
  }

  async function sampleAnchorHex(state, annotation) {
    if (!annotation?.anchor) return null;
    const { x, y } = annotation.anchor;
    const visible = (state.images || []).filter(im => !im.hidden && im.w > 0 && im.h > 0 && im.dataUrl);
    const hits = visible.filter(im => x >= im.x && x <= im.x + im.w && y >= im.y && y <= im.y + im.h);
    const target = hits[hits.length - 1];
    if (!target) return null;
    try {
      const img = await loadImageObj(target.dataUrl);
      const u = Math.max(0, Math.min(1, (x - target.x) / target.w));
      const v = Math.max(0, Math.min(1, (y - target.y) / target.h));
      const px = Math.floor(u * (img.naturalWidth - 1));
      const py = Math.floor(v * (img.naturalHeight - 1));
      const size = 5;
      const sx = Math.max(0, Math.min(img.naturalWidth - size, px - 2));
      const sy = Math.max(0, Math.min(img.naturalHeight - size, py - 2));
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, sx, sy, size, size, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;
      let r = 0, g = 0, b = 0, count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 20) continue;
        r += data[i]; g += data[i + 1]; b += data[i + 2]; count++;
      }
      if (!count) return null;
      return rgbToHex(r / count, g / count, b / count);
    } catch {
      return null;
    }
  }

  // ==================== 3. INSPECTOR RENDERING (CHIPS + INLINE ADD + PANTONE MATCH) ====================
  function chips(key, value, options, label) {
    const q = chipSearch.trim().toLowerCase();
    const filtered = q ? options.filter(opt => opt.toLowerCase().includes(q)) : options;
    const isExpanded = Boolean(q) || expandedGroups[key] || addingGroup === key;
    const shown = isExpanded ? filtered : filtered.slice(0, COLLAPSED_LIMIT);
    const remaining = filtered.length - shown.length;
    const customSet = new Set(customChips[key] || []);

    const toggleHtml = (remaining > 0 || (expandedGroups[key] && !q))
      ? `<button type="button" class="studio-chips-more" data-cmf-expand="${escape(key)}">${expandedGroups[key] ? '收起' : '展开 +' + remaining}</button>`
      : '';

    const addControlHtml = addingGroup === key
      ? `<div class="studio-inline-add">
          <input type="text" class="studio-inline-add-input" data-cmf-new-input="${escape(key)}" placeholder="输入新${escape(label)}，回车保存" aria-label="新增${escape(label)}词条">
          <button type="button" class="studio-inline-add-ok" data-cmf-new-save="${escape(key)}">添加</button>
          <button type="button" class="studio-inline-add-cancel" data-cmf-new-cancel aria-label="取消">×</button>
        </div>`
      : `<button type="button" class="studio-chip-add" data-cmf-start-add="${escape(key)}" title="直接添加自定义${escape(label)}词条">＋ 自定义</button>`;

    return `<div class="studio-chips" role="group" aria-label="${escape(label)}">${shown.map(option => {
      const isCustom = customSet.has(option);
      return `<button type="button" class="${isCustom ? 'is-custom-chip' : ''}" data-cmf-field="${escape(key)}" data-cmf-value="${escape(option)}" aria-pressed="${value === option}"><span>${escape(option)}</span>${isCustom ? `<i class="studio-chip-del" data-cmf-del-custom="${escape(key)}" data-cmf-del-val="${escape(option)}" title="移除自定义词条">×</i>` : ''}</button>`;
    }).join('')}${toggleHtml}${addControlHtml}</div>`;
  }

  function pantoneSuggestionsHtml(hex) {
    const matches = findClosestPantones(hex, 3);
    if (!matches.length) return '';
    return `<div class="studio-pantone-list" aria-label="推荐潘通色">${matches.map(m =>
      `<button type="button" class="studio-pantone-pill" data-apply-pantone="${escape(m.code)}" data-apply-hex="${escape(m.hex)}" title="点击应用 ${escape(m.code)} (${escape(m.hex)})">
        <i style="background:${escape(m.hex)}"></i>
        <span>${escape(m.code.replace('PANTONE ', ''))}</span>
        <em>${m.matchPct}%</em>
      </button>`
    ).join('')}</div>`;
  }

  window.cmfInspectorGroups = (annotation, field) => {
    const cmf = annotation.cmf;
    const rows = window.__cmfRows(cmf);
    const swatch = [cmf.colorPicked, cmf.color].find(value => /^#[\da-f]{6}$/i.test(value)) || lookupPantoneHex(cmf.color) || '#64748B';
    const sections = [
      ['材质', 'material', getOptions('material'), '例如：PC+ABS / 6061 铝合金'],
      ['表面处理', 'finish', getOptions('finish'), '例如：180# 喷砂阳极氧化'],
      ['成型工艺', 'process', getOptions('process'), '例如：CNC 加工 / 注塑成型']
    ];
    const core = new Set(['color', 'material', 'finish', 'process']);
    const matVal = (rows.find(r => r.key === 'material')?.value ?? cmf.material ?? '').trim();
    const finVal = (rows.find(r => r.key === 'finish')?.value ?? cmf.finish ?? '').trim();
    const procVal = (rows.find(r => r.key === 'process')?.value ?? cmf.process ?? '').trim();
    const specSummary = [matVal, finVal, procVal].filter(Boolean).join(' · ') || '待补充材质与工艺规格';
    const colorDisplay = (cmf.color || swatch).trim();

    return `
      <div class="studio-spec-card" id="studio-spec-card">
        <div class="studio-spec-band" style="background:${escape(swatch)}">
          <span class="studio-spec-hex">${escape(swatch.toUpperCase())}</span>
        </div>
        <div class="studio-spec-meta">
          <div class="studio-spec-title-row">
            <strong class="studio-spec-name">${escape(cmf.name || '未命名部件')}</strong>
            <span class="studio-spec-pantone">${escape(colorDisplay)}</span>
          </div>
          <p class="studio-spec-line">${escape(specSummary)}</p>
        </div>
      </div>

      <div class="studio-insp-tabs" role="tablist" aria-label="属性分组">
        <button type="button" role="tab" data-insp-tab="basic" aria-selected="${inspectorTab === 'basic'}">基础与色号</button>
        <button type="button" role="tab" data-insp-tab="material" aria-selected="${inspectorTab === 'material'}">材质与工艺</button>
        <button type="button" role="tab" data-insp-tab="notes" aria-selected="${inspectorTab === 'notes'}">备注</button>
      </div>

      <div class="studio-tab-pane" data-tab-pane="basic" ${inspectorTab === 'basic' ? '' : 'hidden'}>
        <section class="studio-field">${field('部件名称', 'name', cmf.name, '例如：主壳体 / 旋钮')}</section>
        <section class="studio-field studio-color">
          <input type="color" class="studio-swatch" aria-label="部件颜色色块" value="${swatch}">
          ${field('颜色 / 潘通色号', 'color', cmf.color, '例如：PANTONE 429 C')}
          <div class="studio-color-tools">
            <button type="button" class="studio-mini-act" data-sample-anchor title="吸取当前锚点处的图片像素颜色并匹配潘通色">吸取锚点色</button>
            <button type="button" class="studio-mini-act" data-match-pantone title="按当前色块自动填入最接近的潘通色号">匹配潘通色</button>
            <label class="studio-auto-toggle" title="放置新标注时自动识别锚点色号并匹配潘通色">
              <input type="checkbox" id="studio-auto-pantone" ${autoPantone ? 'checked' : ''}>
              <span>自动匹配</span>
            </label>
          </div>
          <div id="studio-pantone-suggestions" class="studio-pantone-wrap">${pantoneSuggestionsHtml(swatch)}</div>
        </section>
      </div>

      <div class="studio-tab-pane" data-tab-pane="material" ${inspectorTab === 'material' ? '' : 'hidden'}>
        <div class="studio-chip-search-wrap">
          <input type="search" class="studio-chip-search" id="studio-chip-search" value="${escape(chipSearch)}" placeholder="筛选常用材质 / 表面 / 工艺词条…" aria-label="筛选 CMF 词条">
        </div>
        ${sections.map(([label, key, options, placeholder]) => {
          const row = rows.find(item => item.key === key);
          const value = row?.value ?? cmf[key] ?? '';
          return `<section class="studio-field" data-cmf-group="${key}">${field(label, key, value, placeholder)}${chips(key, value, options, label)}</section>`;
        }).join('')}
      </div>

      <div class="studio-tab-pane" data-tab-pane="notes" ${inspectorTab === 'notes' ? '' : 'hidden'}>
        <div class="studio-notes-body">
          ${rows.filter(row => !core.has(row.key)).map(row => field(row.label, row.key, row.value, '填写' + row.label)).join('')}
        </div>
      </div>`;
  };

  function updateField(state, annotation, key, value) {
    const rows = window.__cmfRows(annotation.cmf);
    if (rows.some(row => row.key === key)) {
      state.patchAnnRow(annotation.id, key, { value });
      return;
    }
    const label = { material: '材质', finish: '表面处理', process: '成型工艺', color: '颜色' }[key];
    if (!label) return;
    state.updateAnnotation(annotation.id, {
      cmf: {
        ...annotation.cmf,
        [key]: value,
        rows: [...rows, { key, label, value }]
      }
    });
  }

  window.cmfWriteInspectorField = updateField;

  // ==================== 4. AI BATCH CMF PARSER & CREATOR ====================
  const AI_BATCH_PROMPT = `请分析我上传的产品渲染图，识别图中所有主要可见部件的 CMF（颜色、材质、表面处理、成型工艺），并估算每个部件在画面中的相对位置（x、y 为 0~100 的百分比坐标，左上角为 0,0）。
请严格按以下 JSON 数组格式输出，不要添加多余解释：
[
  {
    "name": "主壳体",
    "color": "PANTONE 427 C",
    "material": "6061 铝合金",
    "finish": "180# 喷砂阳极氧化",
    "process": "CNC加工",
    "note": "表面哑光防指纹",
    "x": 45,
    "y": 30
  }
]`;

  const AI_SAMPLE_TEXT = `[
  { "name": "CNC 滚花主旋钮", "color": "PANTONE Cool Gray 3 C", "material": "铝合金", "finish": "精车滚花", "process": "CNC加工", "note": "侧壁 0.4mm 钻石纹", "x": 38, "y": 24 },
  { "name": "声学微孔面罩", "color": "PANTONE Black 6 C", "material": "铝合金", "finish": "磨砂", "process": "冲压成型", "note": "开孔率 42%", "x": 36, "y": 54 },
  { "name": "主机顶盖壳体", "color": "PANTONE 427 C", "material": "铝合金", "finish": "阳极氧化", "process": "CNC加工", "note": "180# 细喷砂", "x": 54, "y": 32 },
  { "name": "防滑硅胶底座", "color": "PANTONE 432 C", "material": "硅胶", "finish": "哑面", "process": "注塑成型", "note": "邵氏硬度 65A", "x": 62, "y": 74 }
]`;

  function normalizeParsedItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const pick = (...keys) => {
      for (const k of keys) {
        if (raw[k] !== undefined && raw[k] !== null && String(raw[k]).trim() !== '') return String(raw[k]).trim();
      }
      return '';
    };
    const name = pick('name', 'part', '部件', '部件名称', '名称');
    const color = pick('color', 'pantone', 'colorCode', '颜色', '色号', '潘通色号', '颜色/色号');
    const material = pick('material', '材质', '材料');
    const finish = pick('finish', 'surface', '表面处理', '表面', '表面工艺');
    const process = pick('process', '工艺', '成型工艺', '制作工序');
    const note = pick('note', 'remark', '备注', '特别说明', '说明');
    const parsePct = v => {
      const n = parseFloat(String(v ?? '').replace('%', ''));
      if (!Number.isFinite(n)) return null;
      return n <= 1 && n > 0 ? n * 100 : Math.max(5, Math.min(95, n));
    };
    const x = parsePct(raw.x ?? raw.posX ?? raw['位置X']);
    const y = parsePct(raw.y ?? raw.posY ?? raw['位置Y']);
    if (!name && !material && !color && !finish && !process) return null;
    return { name: name || '未命名部件', color, material, finish, process, note, x, y };
  }

  function parseAiCmfText(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return [];

    // Strategy 1: JSON array (with or without markdown code fence)
    const jsonMatch = trimmed.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      try {
        const arr = JSON.parse(jsonMatch[0]);
        if (Array.isArray(arr)) {
          const parsed = arr.map(normalizeParsedItem).filter(Boolean);
          if (parsed.length) return parsed;
        }
      } catch {}
    }

    // Strategy 2: Markdown table (| 部件 | 颜色 | 材质 | ...)
    const lines = trimmed.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const tableLines = lines.filter(l => l.includes('|') && l.split('|').length >= 3);
    if (tableLines.length >= 2) {
      const splitRow = l => l.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const firstCells = splitRow(tableLines[0]);
      const isSep = l => /^[\s|:-]+$/.test(l);
      const hasHeader = firstCells.some(c => /部件|名称|材质|颜色|工艺|part|material/i.test(c));
      if (hasHeader) {
        const dataLines = tableLines.slice(1).filter(l => !isSep(l));
        const items = dataLines.map(l => {
          const cells = splitRow(l);
          const obj = {};
          firstCells.forEach((h, idx) => { obj[h] = cells[idx] || ''; });
          return normalizeParsedItem(obj);
        }).filter(Boolean);
        if (items.length) return items;
      } else {
        // Pipe-separated lines without header: 部件 | 颜色 | 材质 | 表面处理 | 成型工艺 | 备注
        const items = tableLines.filter(l => !isSep(l)).map(l => {
          const cells = splitRow(l);
          return normalizeParsedItem({
            name: cells[0], color: cells[1], material: cells[2],
            finish: cells[3], process: cells[4], note: cells[5]
          });
        }).filter(Boolean);
        if (items.length) return items;
      }
    }

    // Strategy 3: Multi-line structured blocks (e.g. 1. 主壳体 \n 颜色：... \n 材质：...)
    const blocks = trimmed.split(/\n\s*\n+/);
    const items = [];
    for (const block of blocks) {
      const obj = {};
      const bLines = block.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      for (const line of bLines) {
        const clean = line.replace(/^[-•*]\s*/, '').replace(/^\d+[.、)\]]\s*/, '').trim();
        const kv = clean.match(/^([^：:]{1,12})[：:]\s*(.+)$/);
        if (kv) {
          const k = kv[1].trim();
          const v = kv[2].trim();
          if (/位置|坐标/.test(k)) {
            const nums = v.match(/[\d.]+/g);
            if (nums && nums.length >= 2) { obj.x = nums[0]; obj.y = nums[1]; }
          } else {
            obj[k] = v;
          }
        } else if (!obj.name && clean.length <= 30) {
          obj.name = clean;
        }
      }
      const norm = normalizeParsedItem(obj);
      if (norm) items.push(norm);
    }
    return items;
  }

  function batchCreateAnnotations(items) {
    if (!items.length) return 0;
    const state = store.getState();
    let board = state.artboards.find(b => state.selectedBoardIds.includes(b.id)) || state.artboards[0];
    if (!board && typeof state.addBoard === 'function') {
      board = state.addBoard('a4l');
    }
    const freshState = store.getState();
    board = freshState.artboards.find(b => b.id === board?.id) || freshState.artboards[0];
    const visibleImgs = (freshState.images || []).filter(im => !im.hidden);
    const img = visibleImgs.find(im => board && im.cmfBoardId === board.id) || visibleImgs[0];

    const bx = board ? board.x : 0;
    const by = board ? board.y : 0;
    const bw = board ? board.w : 1400;
    const bh = board ? board.h : 990;

    const ix = img ? img.x : bx + bw * 0.24;
    const iy = img ? img.y : by + bh * 0.16;
    const iw = img ? img.w : bw * 0.52;
    const ih = img ? img.h : bh * 0.68;

    const leftList = [];
    const rightList = [];

    items.forEach((item, idx) => {
      const hasPos = item.x !== null && item.y !== null;
      const ax = hasPos ? ix + (item.x / 100) * iw : ix + (idx % 2 === 0 ? 0.34 : 0.66) * iw;
      const ay = hasPos ? iy + (item.y / 100) * ih : iy + ((Math.floor(idx / 2) + 1) / (Math.ceil(items.length / 2) + 1)) * ih;
      const side = ax < ix + iw / 2 ? 'left' : 'right';
      const entry = { item, anchor: { x: Math.round(ax), y: Math.round(ay) } };
      if (side === 'left') leftList.push(entry);
      else rightList.push(entry);
    });

    leftList.sort((a, b) => a.anchor.y - b.anchor.y);
    rightList.sort((a, b) => a.anchor.y - b.anchor.y);

    const scale = Math.max(0.32, Math.min(0.65, (bw * 0.2) / 630));
    const cardW = Math.round(630 * scale);
    const placeColumn = (list, side) => {
      const step = Math.max(120, Math.min(200, (bh - 120) / Math.max(1, list.length)));
      list.forEach((entry, idx) => {
        const lx = side === 'left'
          ? Math.max(bx + 24, Math.min(ix - cardW - 24, bx + 36))
          : Math.min(bx + bw - cardW - 24, Math.max(ix + iw + 24, bx + bw - cardW - 36));
        const ly = Math.round(by + 56 + idx * step);
        entry.label = { x: Math.round(lx), y: Math.min(by + bh - 120, ly) };
      });
    };
    placeColumn(leftList, 'left');
    placeColumn(rightList, 'right');

    const ordered = [...leftList, ...rightList];
    const baseTemplate = freshState.annTemplate || {};
    const templateRows = window.__cmfRows ? window.__cmfRows(baseTemplate) : [];

    ordered.forEach((entry, i) => {
      const { item, anchor, label } = entry;
      const hex = lookupPantoneHex(item.color) || '';
      const rowMap = {
        color: item.color,
        material: item.material,
        finish: item.finish,
        process: item.process,
        note: item.note
      };
      const rows = templateRows.map(r => {
        const val = rowMap[r.key] ?? (r.label?.includes('说明') || r.label?.includes('备注') ? item.note : '');
        return { ...r, value: val || '' };
      });
      const ensureRow = (key, lbl, val) => {
        if (!val) return;
        if (!rows.some(r => r.key === key)) rows.push({ key, label: lbl, value: val });
      };
      ensureRow('color', '颜色', item.color);
      ensureRow('material', '材质', item.material);
      ensureRow('finish', '表面处理', item.finish);
      ensureRow('process', '成型工艺', item.process);
      if (item.note && !rows.some(r => r.key === 'note' || r.label?.includes('说明') || r.label?.includes('备注'))) {
        rows.push({ key: 'note', label: '特别说明', value: item.note });
      }

      const id = 'ai_' + Date.now().toString(36) + '_' + i;
      store.getState().addAnnotation({
        id,
        anchor,
        label,
        scale,
        _keepLabel: true,
        cmf: {
          ...baseTemplate,
          name: item.name,
          color: item.color,
          colorPicked: hex || undefined,
          material: item.material,
          finish: item.finish,
          process: item.process,
          rows
        },
        createdAt: Date.now() + i
      });
    });

    if (board) {
      requestAnimationFrame(() => window.cmfEditor?.showBoard?.(board.id));
    }
    return ordered.length;
  }

  // ==================== 5. MOUNT WORKSPACE ENHANCEMENTS ====================
  function mount() {
    const stage = $('.stage');
    const top = $('#cmfr-top');
    const inspector = $('.cmfr-inspector');
    if (!stage || !top || !inspector) return false;

    document.body.classList.add('studio-layout', 'cmfr-side-collapsed');
    $('[data-action="toggle-side"]', top)?.setAttribute('aria-expanded', 'false');

    // Add AI Batch CTA, Theme Toggle, and Keyboard Shortcuts button cleanly to top bar
    const aiTopBtn = document.createElement('button');
    aiTopBtn.type = 'button';
    aiTopBtn.className = 'cmfr-topbutton studio-ai-trigger';
    aiTopBtn.innerHTML = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.5v2.2M8 12.3v2.2M1.5 8h2.2M12.3 8h2.2M3.4 3.4l1.6 1.6M11 11l1.6 1.6M12.6 3.4 11 5M5 11l-1.6 1.6"/></svg><span>AI 批量标注</span>`;
    aiTopBtn.title = '粘贴 AI 生成的 CMF 文字清单，自动批量创建可编辑标注框';

    const themeBtn = document.createElement('button');
    themeBtn.type = 'button';
    themeBtn.id = 'studio-theme-toggle';
    themeBtn.className = 'cmfr-topbutton studio-icon-topbtn';
    themeBtn.title = '切换深色 / 浅色工作台';
    themeBtn.setAttribute('aria-label', '切换深色 / 浅色工作台');
    themeBtn.innerHTML = `<svg class="st-ico-sun" viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="3.4"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4"/></svg><svg class="st-ico-moon" viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 11.8A6.8 6.8 0 0 1 8.2 3.5a6.8 6.8 0 1 0 8.3 8.3Z"/></svg>`;
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('cmf-studio-theme', next);
    });

    const helpBtn = document.createElement('button');
    helpBtn.type = 'button';
    helpBtn.id = 'studio-help-toggle';
    helpBtn.className = 'cmfr-topbutton studio-icon-topbtn';
    helpBtn.title = '快捷键速查 (?)';
    helpBtn.setAttribute('aria-label', '快捷键速查');
    helpBtn.innerHTML = `<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><path d="M7.9 7.8a2.2 2.2 0 1 1 3.4 1.8c-.7.45-1.3.9-1.3 1.9"/><circle cx="10" cy="14.2" r="0.6" fill="currentColor"/></svg>`;

    const libTopBtn = document.createElement('button');
    libTopBtn.type = 'button';
    libTopBtn.className = 'cmfr-topbutton studio-lib-trigger';
    libTopBtn.innerHTML = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2.5" width="5" height="5" rx="1.2"/><rect x="9" y="2.5" width="5" height="5" rx="1.2"/><rect x="2" y="9.5" width="5" height="4" rx="1.2"/><rect x="9" y="9.5" width="5" height="4" rx="1.2"/></svg><span>CMF 预设库</span>`;
    libTopBtn.title = '打开工业级 CMF 组件预设库与词条字典（一键套用到标注）';
    libTopBtn.addEventListener('click', () => document.querySelector('#cmfx-open')?.click());

    const exportAnchor = $('[data-action="export"]', top);
    if (exportAnchor) {
      exportAnchor.before(libTopBtn, aiTopBtn, themeBtn, helpBtn);
    }

    // Keyboard Shortcuts Dialog
    const helpDialog = document.createElement('dialog');
    helpDialog.className = 'work-dialog studio-help-dialog';
    helpDialog.id = 'studio-shortcuts-dialog';
    helpDialog.innerHTML = `
      <div class="studio-ai-head">
        <div>
          <h2>工作台快捷键速查</h2>
          <p>高频操作单键直达，大幅提升多部件 CMF 标注效率。</p>
        </div>
        <button type="button" class="cmfr-icon-close" data-help-close aria-label="关闭">×</button>
      </div>
      <div class="studio-kbd-grid">
        <div class="studio-kbd-row"><span>选择 / 移动工具</span><kbd>V</kbd></div>
        <div class="studio-kbd-row"><span>CMF 引线标注工具</span><kbd>C</kbd></div>
        <div class="studio-kbd-row"><span>画布抓手平移</span><kbd>H</kbd></div>
        <div class="studio-kbd-row"><span>按住临时平移画布</span><kbd>Space</kbd></div>
        <div class="studio-kbd-row"><span>撤销上一步</span><kbd>Ctrl / ⌘ + Z</kbd></div>
        <div class="studio-kbd-row"><span>删除选中标注</span><kbd>Delete / Backspace</kbd></div>
        <div class="studio-kbd-row"><span>缩放适配当前画板</span><kbd>Shift + 1</kbd></div>
        <div class="studio-kbd-row"><span>打开快捷键速查</span><kbd>?</kbd></div>
      </div>
      <div class="work-dialog-actions">
        <button type="button" class="work-primary" data-help-close>知道了</button>
      </div>`;
    document.body.append(helpDialog);
    helpBtn.addEventListener('click', () => { if (!helpDialog.open) helpDialog.showModal(); });
    helpDialog.addEventListener('click', e => { if (e.target.closest('[data-help-close]') || e.target === helpDialog) helpDialog.close(); });
    window.addEventListener('keydown', e => {
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) {
        e.preventDefault();
        if (helpDialog.open) helpDialog.close(); else helpDialog.showModal();
      }
    });

    const rail = document.createElement('div');
    rail.className = 'studio-filmstrip';
    rail.setAttribute('aria-label', '产品图片');
    stage.append(rail);

    const parts = document.createElement('aside');
    parts.className = 'studio-parts';
    parts.setAttribute('aria-label', '部件列表');
    document.body.append(parts);

    const dock = document.createElement('section');
    dock.className = 'studio-export';
    dock.setAttribute('aria-label', '规格书导出');
    dock.innerHTML = `<div class="studio-format" role="group" aria-label="选择格式">
      <button type="button" data-format="pptx" aria-pressed="true">PPTX</button>
      <button type="button" data-format="png" aria-pressed="false">PNG</button>
      <button type="button" data-format="pdf" aria-pressed="false">PDF</button>
    </div><button type="button" class="work-primary" data-open-export>导出 PPTX</button>`;
    inspector.before(dock);

    // Single vs Continuous placement mode pill inside canvas
    const modePill = document.createElement('div');
    modePill.className = 'studio-callout-mode';
    modePill.setAttribute('role', 'group');
    modePill.setAttribute('aria-label', '标注放置模式');
    modePill.innerHTML = `
      <span class="studio-mode-label">放完自动切回选择：</span>
      <button type="button" data-callout-mode="single" aria-pressed="true">单次</button>
      <button type="button" data-callout-mode="continuous" aria-pressed="false">连续</button>
    `;
    modePill.hidden = true;
    stage.append(modePill);

    modePill.addEventListener('click', event => {
      const btn = event.target.closest('[data-callout-mode]');
      if (!btn) return;
      calloutMode = btn.dataset.calloutMode;
      modePill.querySelectorAll('[data-callout-mode]').forEach(b =>
        b.setAttribute('aria-pressed', String(b.dataset.calloutMode === calloutMode))
      );
    });

    // AI Batch Import Modal
    const aiDialog = document.createElement('dialog');
    aiDialog.className = 'work-dialog studio-ai-dialog';
    aiDialog.setAttribute('aria-labelledby', 'studio-ai-title');
    aiDialog.innerHTML = `
      <div class="studio-ai-head">
        <div>
          <h2 id="studio-ai-title">AI 批量生成 CMF 标注</h2>
          <p>先用提示词让 AI 识别产品图并输出文字清单，再粘贴到下方一键生成全部可编辑标注框。</p>
        </div>
        <button type="button" class="cmfr-icon-close" data-ai-close aria-label="关闭">×</button>
      </div>
      <div class="studio-ai-steps">
        <button type="button" class="work-secondary" data-ai-copy-prompt>1. 复制 AI 识图提示词</button>
        <button type="button" class="work-secondary" data-ai-fill-sample>填入示例数据试试</button>
        <span class="studio-ai-status" id="studio-ai-copy-status"></span>
      </div>
      <textarea id="studio-ai-input" class="studio-ai-textarea" rows="7" placeholder="粘贴 AI 生成的 CMF 清单（支持 JSON、Markdown 表格、或「部件：xxx / 颜色：xxx / 材质：xxx」分段文本）…"></textarea>
      <div id="studio-ai-preview" class="studio-ai-preview">等待粘贴 AI 输出内容…</div>
      <div class="work-dialog-actions">
        <button type="button" class="work-secondary" data-ai-close>取消</button>
        <button type="button" class="work-primary" id="studio-ai-submit" disabled>一键生成标注框</button>
      </div>
    `;
    document.body.append(aiDialog);

    let parsedPreview = [];
    const aiTextarea = $('#studio-ai-input', aiDialog);
    const aiPreviewEl = $('#studio-ai-preview', aiDialog);
    const aiSubmitBtn = $('#studio-ai-submit', aiDialog);
    const aiCopyStatus = $('#studio-ai-copy-status', aiDialog);

    function updateAiPreview() {
      parsedPreview = parseAiCmfText(aiTextarea.value);
      aiSubmitBtn.disabled = parsedPreview.length === 0;
      aiSubmitBtn.textContent = parsedPreview.length ? `一键生成 ${parsedPreview.length} 个标注框` : '一键生成标注框';
      if (!aiTextarea.value.trim()) {
        aiPreviewEl.innerHTML = '<span class="studio-ai-empty">等待粘贴 AI 输出内容…</span>';
        return;
      }
      if (!parsedPreview.length) {
        aiPreviewEl.innerHTML = '<span class="studio-ai-warn">暂未识别到有效部件条目，请检查格式或点击「复制 AI 识图提示词」。</span>';
        return;
      }
      aiPreviewEl.innerHTML = `<div class="studio-ai-count">已识别 <b>${parsedPreview.length}</b> 个部件：</div>
        <div class="studio-ai-cards">${parsedPreview.map((it, idx) => {
          const hex = lookupPantoneHex(it.color) || '#D1D5DB';
          return `<div class="studio-ai-card">
            <span class="studio-ai-idx">${String(idx + 1).padStart(2, '0')}</span>
            <i class="studio-ai-dot" style="background:${escape(hex)}"></i>
            <b>${escape(it.name)}</b>
            <span>${escape([it.color, it.material, it.finish, it.process].filter(Boolean).join(' · ') || '待补充工艺')}</span>
          </div>`;
        }).join('')}</div>`;
    }

    function openAiModal() {
      aiCopyStatus.textContent = '';
      updateAiPreview();
      if (!aiDialog.open) aiDialog.showModal();
    }

    aiTopBtn.addEventListener('click', openAiModal);
    aiTextarea.addEventListener('input', updateAiPreview);
    aiDialog.addEventListener('click', async e => {
      if (e.target.closest('[data-ai-close]')) { aiDialog.close(); return; }
      if (e.target.closest('[data-ai-copy-prompt]')) {
        try {
          await navigator.clipboard.writeText(AI_BATCH_PROMPT);
          aiCopyStatus.textContent = '✓ 提示词已复制，发给 AI + 产品图即可';
        } catch {
          aiCopyStatus.textContent = '复制失败，请手动复制或允许剪贴板权限';
        }
        return;
      }
      if (e.target.closest('[data-ai-fill-sample]')) {
        aiTextarea.value = AI_SAMPLE_TEXT;
        updateAiPreview();
        return;
      }
      if (e.target.closest('#studio-ai-submit')) {
        const count = batchCreateAnnotations(parsedPreview);
        aiDialog.close();
        if (count) aiTextarea.value = '';
      }
    });

    const pickFile = () => $('.app > input[type=file]')?.click();
    let format = 'pptx';
    let zoomAfter;

    const boardFor = (state, image) => state.artboards.find(board => board.id === image?.cmfBoardId) ??
      (image && state.artboards.find(board => inBoard(board, { x: image.x + image.w / 2, y: image.y + image.h / 2 })));

    function inBoard(board, point) {
      return point.x >= board.x && point.x <= board.x + board.w && point.y >= board.y && point.y <= board.y + board.h;
    }

    function pickBoard(state, board, id) {
      if (!board) { state.select(id); return; }
      store.setState({ selectedBoardIds: [board.id], selectedIds: id ? [id] : [], boardFocus: false, tool: 'select' });
      cancelAnimationFrame(zoomAfter);
      zoomAfter = requestAnimationFrame(() => window.cmfEditor?.showBoard(board.id));
    }

    function showExport() { window.cmfOpenExport?.(format); }

    rail.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-add-image')) { pickFile(); return; }
      const state = store.getState();
      if (button.dataset.orientation) {
        window.cmfSetOrientation?.(button.dataset.orientation === 'a4p');
        return;
      }
      const image = state.images.find(item => item.id === button.dataset.studioImage);
      if (image) pickBoard(state, boardFor(state, image), image.id);
    });

    parts.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-ai-batch')) { openAiModal(); return; }
      const state = store.getState();
      if (button.hasAttribute('data-new-part')) { state.setTool('callout'); return; }
      const annotation = state.annotations.find(item => item.id === button.dataset.studioPart);
      if (annotation) state.select(annotation.id);
    });

    dock.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.format) {
        format = button.dataset.format;
        dock.querySelectorAll('[data-format]').forEach(option => option.setAttribute('aria-pressed', String(option === button)));
        $('[data-open-export]', dock).textContent = '导出 ' + format.toUpperCase();
      } else {
        showExport();
      }
    });

    function rerenderChips(annotation) {
      const rows = window.__cmfRows(annotation.cmf);
      const map = {
        material: ['材质', getOptions('material')],
        finish: ['表面处理', getOptions('finish')],
        process: ['成型工艺', getOptions('process')]
      };
      for (const [key, [label, options]] of Object.entries(map)) {
        const group = inspector.querySelector(`[data-cmf-group="${key}"]`);
        if (!group) continue;
        const oldChips = group.querySelector('.studio-chips');
        const row = rows.find(item => item.key === key);
        const value = row?.value ?? annotation.cmf[key] ?? '';
        if (oldChips) oldChips.outerHTML = chips(key, value, options, label);
      }
    }

    function syncSpecCard(annotation) {
      const card = inspector.querySelector('#studio-spec-card');
      if (!card || !annotation) return;
      const cmf = annotation.cmf || {};
      const rows = window.__cmfRows?.(cmf) || [];
      const swatch = [cmf.colorPicked, cmf.color].find(v => /^#[\da-f]{6}$/i.test(v)) || lookupPantoneHex(cmf.color) || '#64748B';
      const band = card.querySelector('.studio-spec-band');
      if (band) band.style.background = swatch;
      const hexEl = card.querySelector('.studio-spec-hex');
      if (hexEl) hexEl.textContent = swatch.toUpperCase();
      const nameEl = card.querySelector('.studio-spec-name');
      if (nameEl) nameEl.textContent = cmf.name || '未命名部件';
      const panEl = card.querySelector('.studio-spec-pantone');
      if (panEl) panEl.textContent = (cmf.color || swatch).trim();
      const matVal = (rows.find(r => r.key === 'material')?.value ?? cmf.material ?? '').trim();
      const finVal = (rows.find(r => r.key === 'finish')?.value ?? cmf.finish ?? '').trim();
      const procVal = (rows.find(r => r.key === 'process')?.value ?? cmf.process ?? '').trim();
      const lineEl = card.querySelector('.studio-spec-line');
      if (lineEl) lineEl.textContent = [matVal, finVal, procVal].filter(Boolean).join(' · ') || '待补充材质与工艺规格';
    }

    function applyColorAndPantone(state, annotation, hex, pantoneCode) {
      state.updateAnnotation(annotation.id, { cmf: { ...annotation.cmf, colorPicked: hex } });
      if (pantoneCode) {
        updateField(store.getState(), store.getState().annotations.find(a => a.id === annotation.id) || annotation, 'color', pantoneCode);
      }
      const swatchEl = inspector.querySelector('.studio-swatch');
      if (swatchEl && hex) swatchEl.value = hex;
      const colorInp = inspector.querySelector('#cmfr-field-color');
      if (colorInp && pantoneCode) colorInp.value = pantoneCode;
      const sug = inspector.querySelector('#studio-pantone-suggestions');
      if (sug && hex) sug.innerHTML = pantoneSuggestionsHtml(hex);
    }

    function commitInlineAdd(key) {
      const input = inspector.querySelector(`[data-cmf-new-input="${key}"]`);
      const val = (input?.value || '').trim();
      addingGroup = null;
      const state = store.getState();
      const annotation = state.annotations.find(item => state.selectedIds.includes(item.id));
      if (!val) {
        if (annotation) rerenderChips(annotation);
        return;
      }
      if (!getOptions(key).includes(val)) {
        customChips[key].push(val);
        saveCustomChips();
      }
      expandedGroups[key] = true;
      if (annotation) {
        updateField(state, annotation, key, val);
        const fieldInput = inspector.querySelector('#cmfr-field-' + key);
        if (fieldInput) fieldInput.value = val;
        rerenderChips(store.getState().annotations.find(item => item.id === annotation.id) || annotation);
      }
    }

    inspector.addEventListener('keydown', event => {
      if (event.target.matches('[data-cmf-new-input]')) {
        if (event.key === 'Enter') {
          event.preventDefault();
          commitInlineAdd(event.target.dataset.cmfNewInput);
        } else if (event.key === 'Escape') {
          addingGroup = null;
          const state = store.getState();
          const annotation = state.annotations.find(item => state.selectedIds.includes(item.id));
          if (annotation) rerenderChips(annotation);
        }
      }
    });

    inspector.addEventListener('click', async event => {
      const tabBtn = event.target.closest('[data-insp-tab]');
      if (tabBtn) {
        inspectorTab = tabBtn.dataset.inspTab;
        inspector.querySelectorAll('[data-insp-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.inspTab === inspectorTab)));
        inspector.querySelectorAll('[data-tab-pane]').forEach(p => { p.hidden = p.dataset.tabPane !== inspectorTab; });
        return;
      }
      const state = store.getState();
      const annotation = state.annotations.find(item => state.selectedIds.includes(item.id));

      // Delete a custom chip
      const delCustom = event.target.closest('[data-cmf-del-custom]');
      if (delCustom) {
        event.stopPropagation();
        const k = delCustom.dataset.cmfDelCustom;
        const v = delCustom.dataset.cmfDelVal;
        customChips[k] = (customChips[k] || []).filter(item => item !== v);
        saveCustomChips();
        if (annotation) rerenderChips(annotation);
        return;
      }

      // Start inline add
      const startAdd = event.target.closest('[data-cmf-start-add]');
      if (startAdd && annotation) {
        addingGroup = startAdd.dataset.cmfStartAdd;
        rerenderChips(annotation);
        inspector.querySelector(`[data-cmf-new-input="${addingGroup}"]`)?.focus();
        return;
      }

      // Save / cancel inline add
      const saveAdd = event.target.closest('[data-cmf-new-save]');
      if (saveAdd) { commitInlineAdd(saveAdd.dataset.cmfNewSave); return; }
      if (event.target.closest('[data-cmf-new-cancel]')) {
        addingGroup = null;
        if (annotation) rerenderChips(annotation);
        return;
      }

      // Expand / collapse chips
      const expandBtn = event.target.closest('[data-cmf-expand]');
      if (expandBtn && annotation) {
        const key = expandBtn.dataset.cmfExpand;
        expandedGroups[key] = !expandedGroups[key];
        rerenderChips(annotation);
        return;
      }

      // Sample anchor pixel color + match Pantone
      if (event.target.closest('[data-sample-anchor]') && annotation) {
        const hex = await sampleAnchorHex(state, annotation);
        if (!hex) return;
        const best = findClosestPantones(hex, 1)[0];
        applyColorAndPantone(state, annotation, hex, autoPantone && best ? best.code : hex);
        return;
      }

      // Match closest Pantone from current swatch
      if (event.target.closest('[data-match-pantone]') && annotation) {
        const swatchVal = inspector.querySelector('.studio-swatch')?.value || annotation.cmf.colorPicked;
        const best = findClosestPantones(swatchVal, 1)[0];
        if (best) applyColorAndPantone(state, annotation, best.hex, best.code);
        return;
      }

      // Click one of the top-3 Pantone suggestion pills
      const pantonePill = event.target.closest('[data-apply-pantone]');
      if (pantonePill && annotation) {
        applyColorAndPantone(state, annotation, pantonePill.dataset.applyHex, pantonePill.dataset.applyPantone);
        return;
      }

      // Toggle normal chip
      const button = event.target.closest('[data-cmf-field]');
      if (!button || !annotation) return;
      const key = button.dataset.cmfField;
      const value = button.dataset.cmfValue;
      const toggled = button.getAttribute('aria-pressed') === 'true' ? '' : value;
      updateField(state, annotation, key, toggled);
      const input = inspector.querySelector('#cmfr-field-' + key);
      if (input) input.value = toggled;
      inspector.querySelectorAll('[data-cmf-field="' + key + '"]').forEach(option =>
        option.setAttribute('aria-pressed', String(option.dataset.cmfValue === toggled))
      );
    });

    inspector.addEventListener('change', event => {
      if (event.target.matches('#studio-auto-pantone')) {
        autoPantone = event.target.checked;
        try { localStorage.setItem(AUTO_PANTONE_KEY, String(autoPantone)); } catch {}
      }
    });

    inspector.addEventListener('input', event => {
      setTimeout(() => {
        const st = store.getState();
        const ann = st.annotations.find(a => st.selectedIds.includes(a.id));
        if (ann) syncSpecCard(ann);
      }, 0);
      if (event.target.matches('#studio-chip-search')) {
        chipSearch = event.target.value;
        const state = store.getState();
        const annotation = state.annotations.find(item => state.selectedIds.includes(item.id));
        if (annotation) rerenderChips(annotation);
        return;
      }
      if (event.target.matches('.studio-swatch')) {
        const state = store.getState();
        const annotation = state.annotations.find(item => state.selectedIds.includes(item.id));
        const hex = event.target.value;
        if (annotation) {
          state.updateAnnotation(annotation.id, { cmf: { ...annotation.cmf, colorPicked: hex } });
          const sug = inspector.querySelector('#studio-pantone-suggestions');
          if (sug) sug.innerHTML = pantoneSuggestionsHtml(hex);
      syncSpecCard(store.getState().annotations.find(a => a.id === annotation.id) || annotation);
        }
        return;
      }
      const key = event.target.dataset.field;
      if (!['material', 'finish', 'process'].includes(key)) return;
      inspector.querySelectorAll('[data-cmf-field="' + key + '"]').forEach(option =>
        option.setAttribute('aria-pressed', String(option.dataset.cmfValue === event.target.value))
      );
    });

    let knownAnnIds = new Set(store.getState().annotations.map(a => a.id));

    function renderPartsOutliner(state, board) {
      const allEntries = state.annotations.filter(annotation => !annotation.hidden && (!board || inBoard(board, annotation.anchor)));
      const q = partsFilter.trim().toLowerCase();
      const entries = q
        ? allEntries.filter(a => [a.cmf.name, a.cmf.color, a.cmf.material, a.cmf.finish, a.cmf.process].join(' ').toLowerCase().includes(q))
        : allEntries;

      const activeFilterFocused = document.activeElement?.id === 'studio-parts-filter';
      const selStart = activeFilterFocused ? document.activeElement.selectionStart : null;

      parts.innerHTML = '<div class="studio-parts-head"><div><h2>部件大纲</h2><span>' + allEntries.length + ' 项</span></div>' +
        '<div class="studio-parts-btns"><button type="button" class="studio-ai-mini" data-ai-batch title="粘贴 AI 生成的 CMF 清单，一键批量建框">AI</button>' +
        '<button type="button" data-new-part aria-label="添加部件标注" title="新增标注 (C)" aria-pressed="' + (state.tool === 'callout') + '">＋</button></div></div>' +
        (allEntries.length > 0 ? '<div class="studio-parts-search"><input type="search" id="studio-parts-filter" value="' + escape(partsFilter) + '" placeholder="筛选部件 / 材质 / 潘通…" aria-label="筛选部件列表"></div>' : '') +
        (entries.length ? '<div class="studio-parts-list">' + entries.map((annotation, index) => {
          const origIdx = allEntries.indexOf(annotation);
          const swatch = [annotation.cmf.colorPicked, annotation.cmf.color].find(color => /^#[\da-f]{6}$/i.test(color)) || lookupPantoneHex(annotation.cmf.color) || '#64748B';
          const sub = [annotation.cmf.material, annotation.cmf.color].filter(Boolean).join(' · ') || '待完善 CMF';
          return '<button type="button" data-studio-part="' + escape(annotation.id) + '" aria-pressed="' + state.selectedIds.includes(annotation.id) +
            '"><i aria-hidden="true" style="background:' + swatch + '"></i><div class="sp-meta"><div class="sp-row"><em class="sp-idx">' + String((origIdx >= 0 ? origIdx : index) + 1).padStart(2, '0') + '</em><strong>' + escape(annotation.cmf.name || '未命名部件') + '</strong></div><small>' + escape(sub) + '</small></div></button>';
        }).join('') + '</div>' : (allEntries.length ? '<p class="studio-parts-empty">无匹配部件，试试清空筛选词。</p>' : '<p class="studio-parts-empty">点击「＋」在画布打点，或点「AI」粘贴清单批量建框。</p>'));

      if (activeFilterFocused) {
        const inp = parts.querySelector('#studio-parts-filter');
        if (inp) { inp.focus(); if (selStart != null) inp.setSelectionRange(selStart, selStart); }
      }
    }

    parts.addEventListener('input', event => {
      if (event.target.id === 'studio-parts-filter') {
        partsFilter = event.target.value;
        const st = store.getState();
        const selected = st.annotations.find(a => st.selectedIds.includes(a.id));
        const board = (selected && st.artboards.find(item => inBoard(item, selected.anchor))) ??
          st.artboards.find(item => st.selectedBoardIds.includes(item.id));
        renderPartsOutliner(st, board);
      }
    });

    function refresh(state, previous) {
      const hasImages = state.images.length > 0;
      document.body.classList.toggle('studio-has-images', hasImages);
      modePill.hidden = state.tool !== 'callout';

      const exportBtn = $('[data-action="export"]', top);
      if (exportBtn) {
        exportBtn.title = exportBtn.disabled ? '请先导入产品渲染图后再导出规格书' : '导出 CMF 工艺规格书';
      }

      // Detect newly placed manual annotations -> auto-sample anchor color & match Pantone + single-mode auto-select
      const newlyAdded = state.annotations.filter(a => !knownAnnIds.has(a.id));
      knownAnnIds = new Set(state.annotations.map(a => a.id));

      if (newlyAdded.length === 1 && !String(newlyAdded[0].id).startsWith('ai_')) {
        const ann = newlyAdded[0];
        if (!ann.cmf?.color && !ann.cmf?.colorPicked) {
          sampleAnchorHex(state, ann).then(hex => {
            if (!hex) return;
            const curState = store.getState();
            const latest = curState.annotations.find(a => a.id === ann.id);
            if (!latest) return;
            const best = findClosestPantones(hex, 1)[0];
            applyColorAndPantone(curState, latest, hex, autoPantone && best ? best.code : hex);
          });
        }
        if (state.tool === 'callout' && calloutMode === 'single') {
          setTimeout(() => {
            const cur = store.getState();
            if (cur.tool === 'callout') cur.setTool('select');
            const nameInput = inspector.querySelector('#cmfr-field-name');
            if (nameInput) {
              nameInput.focus();
              nameInput.select?.();
            }
          }, 40);
        }
      }

      const selected = state.annotations.find(annotation => state.selectedIds.includes(annotation.id));
      const board = (selected && state.artboards.find(item => inBoard(item, selected.anchor))) ??
        state.artboards.find(item => state.selectedBoardIds.includes(item.id));

      if (!sameRefs(state, previous, ['images', 'selectedBoardIds', 'selectedIds', 'artboards'])) {
        rail.innerHTML = '<button class="studio-add-image" type="button" data-add-image aria-label="添加产品图" title="添加产品图">＋</button>' +
          state.images.map((image, index) => '<button type="button" class="studio-image" data-studio-image="' + escape(image.id) +
            '" aria-label="' + escape(image.name || '产品图 ' + (index + 1)) + '" aria-pressed="' + (!!board && boardFor(state, image)?.id === board.id) +
            '"><img src="' + escape(image.dataUrl) + '" alt=""><span>' + escape(image.name || '产品图') + '</span></button>').join('') +
          (board ? '<div class="studio-orientation" role="group" aria-label="当前画板方向">' +
            ['a4l', 'a4p'].map(preset => '<button type="button" data-orientation="' + preset + '" aria-pressed="' + (board.preset === preset) + '">' +
              (preset === 'a4l' ? 'A4 横向' : 'A4 纵向') + '</button>').join('') + '</div>' : '');
      }

      if (!sameRefs(state, previous, ['annotations', 'selectedIds', 'selectedBoardIds', 'artboards', 'tool'])) {
        renderPartsOutliner(state, board);
      }
    }

    store.subscribe(refresh);
    refresh(store.getState());
    return true;
  }

  if (!mount()) {
    const observer = new MutationObserver(() => {
      if (mount()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
})();
