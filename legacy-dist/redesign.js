(() => {
  'use strict';
  const store = window.__cmfStore;
  if (!store) return;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const by = (sel, root = document) => root.querySelector(sel);

  const BRAND_SVG = `<svg viewBox="0 0 28 28" width="22" height="22" fill="none" aria-hidden="true"><rect x="2.5" y="2.5" width="23" height="23" rx="6" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 19.5L13.5 14.5H20" stroke="#F97316" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="8.5" cy="19.5" r="2.2" fill="#F97316"/><rect x="13.5" y="7.5" width="7" height="3.2" rx="1" fill="currentColor" opacity="0.9"/></svg>`;

  const BOARD_PRESETS = [
    { key: 'a4l', label: 'A4 横向', w: 1400, h: 990 },
    { key: 'a4p', label: 'A4 纵向', w: 990, h: 1400 },
    { key: 'a3l', label: 'A3 横向', w: 1980, h: 1400 },
    { key: '16x9', label: '16:9 宽屏', w: 1600, h: 900 },
    { key: '1x1', label: '1:1 方形', w: 1200, h: 1200 }
  ];

  const BOARD_BGS = [
    { label: '纯白', value: '#ffffff', css: '#ffffff' },
    { label: '浅灰', value: '#f4f5f7', css: '#f4f5f7' },
    { label: '透明', value: '', css: 'transparent' },
    { label: '深炭', value: '#18181b', css: '#18181b' }
  ];

  let activeTab = 'images';
  let advanced = false;
  let lastInspectorKey = '';

  const top = document.createElement('header');
  top.id = 'cmfr-top';
  top.innerHTML = `
    <a class="cmfr-brand" href="./projects.html" data-action="home" aria-label="我的项目">
      <span class="cmfr-logo">${BRAND_SVG}</span>
      <span class="cmfr-brand-name">我的项目</span>
    </a>
    <div class="cmfr-divider"></div>
    <input class="cmfr-project" aria-label="项目名称" title="点击修改项目名称">
    <span class="cmfr-local">本机自动保存</span>
    <div class="cmfr-top-spacer"></div>
    <button type="button" class="cmfr-topbutton" data-action="toggle-side" aria-expanded="false">资源</button>
    <button type="button" class="cmfr-topbutton" data-action="details" aria-pressed="false">设置</button>
    <button type="button" class="cmfr-topbutton" data-action="projects">工程备份</button>
    <button type="button" class="cmfr-topbutton primary" data-action="export">导出规格书</button>
  `;
  document.body.append(top);

  const side = document.createElement('aside');
  side.className = 'cmfr-side';
  side.setAttribute('aria-label', '项目资源');
  side.innerHTML = `
    <div class="cmfr-side-title">
      <h2>项目资源</h2>
      <button type="button" class="cmfr-icon-close" data-action="close-side" aria-label="收起资源面板" title="收起">×</button>
    </div>
    <nav class="cmfr-side-tabs" aria-label="资源分类">
      <button type="button" data-tab="images">图片</button>
      <button type="button" data-tab="annotations">标注</button>
      <button type="button" data-tab="boards">画板</button>
      <button type="button" data-tab="library">CMF 库</button>
    </nav>
    <div class="cmfr-side-content"></div>
    <div class="cmfr-side-footer">
      <button type="button" class="cmfr-btn" data-action="advanced">图层与更多工具</button>
    </div>
  `;
  document.body.append(side);

  const panel = document.createElement('aside');
  panel.className = 'cmfr-inspector';
  panel.setAttribute('aria-label', '属性面板');
  document.body.append(panel);
  document.body.classList.add('cmfr-ready', 'cmfr-custom-right');

  function selected(st) {
    return st.annotations.find(a => st.selectedIds.includes(a.id));
  }
  function title(st) {
    return st.info?.fields?.find(x => x.label === '项目')?.value || '未命名项目';
  }
  function refitSoon() {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const st = store.getState();
      if (st.artboards?.length) window.cmfEditor?.fit?.();
    }));
  }

  function isMinimalAwardStyle(st) {
    return (st.globalBoxStrokeWidth ?? 1.5) === 0;
  }

  function applyAnnotationStylePreset(preset) {
    const st = store.getState();
    const patch = preset === 'award'
      ? {
          lineWidth: 1,
          boxStrokeWidth: 0,
          boxColor: 'transparent',
          lineColor: '#71717A',
          anchorSize: 3,
          endStyle: 'dot'
        }
      : {
          lineWidth: 1.5,
          boxStrokeWidth: 1.5,
          boxColor: '#18181B',
          lineColor: '#18181B',
          anchorSize: 4.5,
          endStyle: 'dot'
        };

    if (typeof st.applyGlobalStyle === 'function') {
      st.applyGlobalStyle(patch);
    } else {
      store.setState(cur => ({
        globalLineWidth: patch.lineWidth,
        globalBoxStrokeWidth: patch.boxStrokeWidth,
        globalBoxColor: patch.boxColor,
        globalLineColor: patch.lineColor,
        globalAnchorSize: patch.anchorSize,
        globalEndStyle: patch.endStyle,
        annotations: cur.annotations.map(a => ({ ...a, ...patch }))
      }));
    }
    lastInspectorKey = '';
    renderInspector(store.getState());
  }

  function renderStylePresetBlock(st) {
    const isAward = isMinimalAwardStyle(st);
    return `<div class="cmfr-section-block">
      <div class="cmfr-section-label">
        <span>标注风格预设</span>
        <span>${isAward ? '无框细线' : '描边卡片'}</span>
      </div>
      <div class="cmfr-style-seg" role="group" aria-label="标注风格预设">
        <button type="button" class="${isAward ? 'is-active' : ''}" data-action="style-award">获奖极简</button>
        <button type="button" class="${!isAward ? 'is-active' : ''}" data-action="style-card">工业卡片</button>
      </div>
      <p class="cmfr-style-hint">${isAward ? '参考 CMF Design Award 展板：0px 无边框标签 + 1px 灰色折线细引线。' : '经典工程规格书样式：1.5px 清晰描边卡片 + 深色引线，适合供应商审图。'}</p>
    </div>`;
  }

  function syncTopStates() {
    const sideBtn = by('[data-action="toggle-side"]', top);
    const detailsBtn = by('[data-action="details"]', top);
    const sideVisible = !document.body.classList.contains('cmfr-side-collapsed');
    if (sideBtn) {
      sideBtn.setAttribute('aria-expanded', String(sideVisible));
      sideBtn.classList.toggle('is-active', sideVisible);
    }
    if (detailsBtn) {
      detailsBtn.setAttribute('aria-pressed', String(advanced));
      detailsBtn.classList.toggle('is-active', advanced);
    }
  }

  // Mutually exclusive left drawer: opening legacy `.left` collapses `.cmfr-side` so they NEVER stack side-by-side!
  function openOriginal(which) {
    document.body.classList.add('cmfr-side-collapsed');
    document.body.classList.add('cmfr-legacy-left');
    syncTopStates();
    const left = by('.left');
    if (!left) return;
    const target = [...left.querySelectorAll('section')].find(s => s.textContent.trim().startsWith(which));
    if (target) {
      if (!target.classList.contains('is-open')) {
        const h = target.querySelector('.sect-head, .sect-hd, button');
        h?.click();
      }
      requestAnimationFrame(() => requestAnimationFrame(() => {
        left.scrollTop = target.offsetTop - left.offsetTop - 48;
      }));
    }
  }

  function closeOriginal() {
    document.body.classList.remove('cmfr-legacy-left');
    syncTopStates();
    refitSoon();
  }

  function legacyRight() {
    advanced = true;
    document.body.classList.add('cmfr-advanced-right');
    document.body.classList.remove('cmfr-custom-right');
    panel.style.display = 'none';
    document.body.classList.remove('cmfr-no-selection');
    syncTopStates();
    refitSoon();
  }

  function customRight() {
    advanced = false;
    document.body.classList.remove('cmfr-advanced-right');
    document.body.classList.add('cmfr-custom-right');
    panel.style.display = '';
    lastInspectorKey = '';
    syncTopStates();
    renderInspector(store.getState());
    refitSoon();
  }

  function showBoardConfig() { by('.cmfs-control')?.click(); }
  function showLibrary() { by('#cmfx-open')?.click(); }
  function chooseTool(t) { store.getState().setTool(t); }
  function showImagePicker() { by('.app > input[type=file]')?.click(); }

  function renderSide(st) {
    const content = by('.cmfr-side-content', side);
    let html = '';
    if (activeTab === 'images') {
      html = `<div class="cmfr-sectionhead">图片素材 <span class="cmfr-count">${st.images.length} 张</span></div>
        <button type="button" class="cmfr-upload" data-action="upload">＋ 添加产品图</button>
        ${st.images.length ? '<div style="height:10px"></div>' + st.images.map(im => `
          <button type="button" class="cmfr-item ${st.selectedIds.includes(im.id) ? 'on' : ''}" data-image="${esc(im.id)}">
            <img class="cmfr-thumb" src="${esc(im.dataUrl)}" alt="">
            <span class="cmfr-item-text">
              <b>${esc(im.name || '产品图')}</b>
              <small>${Math.round(im.w)} × ${Math.round(im.h)} px</small>
            </span>
          </button>`).join('') : '<div class="cmfr-empty">导入产品效果图，开始制作你的 CMF 工艺图。</div>'}
        <div class="cmfr-tabs-help">支持拖入多张图片，也可以使用 Ctrl + V 直接粘贴截图。</div>`;
    } else if (activeTab === 'annotations') {
      html = `<div class="cmfr-sectionhead">部件标注 <span class="cmfr-count">${st.annotations.length} 条</span></div>
        ${st.annotations.length ? st.annotations.map((a, i) => `
          <button type="button" class="cmfr-item ${st.selectedIds.includes(a.id) ? 'on' : ''}" data-annotation="${esc(a.id)}">
            <span class="cmfr-idx">${String(i + 1).padStart(2, '0')}</span>
            <span class="cmfr-item-text">
              <b>${esc(a.cmf?.name || '未命名部件')}</b>
              <small>${esc(a.cmf?.material || '材质待填写')} · ${esc(a.cmf?.finish || '工艺待填写')}</small>
            </span>
          </button>`).join('') : '<div class="cmfr-empty">选择画布上方的「标注」，点击产品部件，再放置标注框。</div>'}
        <button type="button" class="cmfr-btn cmfr-add" data-action="callout">＋ 新建标注</button>`;
    } else if (activeTab === 'boards') {
      html = `<div class="cmfr-sectionhead">画板 <span class="cmfr-count">${st.artboards.length} 个</span></div>
        ${st.artboards.map((b, i) => `
          <button type="button" class="cmfr-item ${st.selectedBoardIds.includes(b.id) ? 'on' : ''}" data-board="${esc(b.id)}">
            <span class="cmfr-idx">${String(i + 1).padStart(2, '0')}</span>
            <span class="cmfr-item-text">
              <b>${esc(b.name)}</b>
              <small>${Math.round(b.w)} × ${Math.round(b.h)} px</small>
            </span>
          </button>`).join('') || '<div class="cmfr-empty">导入图片后会自动生成独立 A4 画板。</div>'}
        <button type="button" class="cmfr-btn cmfr-add" data-action="newboard">＋ 新建画板</button>
        <button type="button" class="cmfr-btn cmfr-add" data-action="boardconfig">画板标注配置</button>`;
    } else {
      html = `<div class="cmfr-sectionhead">CMF 资源</div>
        <div class="cmfr-info-card">
          <b>我的词条与组件</b>
          <p>整理常用部件、材质、颜色和工艺，保存组合模板供当前项目一键调用。</p>
          <button type="button" class="cmfr-btn primary" data-action="library">打开 CMF 词条库</button>
        </div>
        <div class="cmfr-tabs-help">支持导入 TXT 词条与 JSON 备份迁移。</div>`;
    }
    content.innerHTML = html;
    side.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x.dataset.tab === activeTab));
  }

  // Clean single-line <input type="text"> instead of raw <textarea> with resize handles!
  function field(label, key, value, placeholder) {
    const isLong = key === 'note' || key === 'remark' || String(label).includes('说明') || String(label).includes('备注');
    if (isLong) {
      return `<label class="cmfr-label" for="cmfr-field-${esc(key)}">${esc(label)}</label>
        <textarea id="cmfr-field-${esc(key)}" class="cmfr-field cmfr-textarea" data-field="${esc(key)}" rows="2" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`;
    }
    return `<label class="cmfr-label" for="cmfr-field-${esc(key)}">${esc(label)}</label>
      <input type="text" id="cmfr-field-${esc(key)}" class="cmfr-field" data-field="${esc(key)}" value="${esc(value)}" placeholder="${esc(placeholder)}">`;
  }

  function renderBoardPanel(st, board) {
    const bw = Math.round(board.w);
    const bh = Math.round(board.h);
    const curBg = (board.bg ?? '').toLowerCase();

    const presetHtml = BOARD_PRESETS.map(p => {
      const isActive = Math.abs(bw - p.w) <= 2 && Math.abs(bh - p.h) <= 2;
      return `<button type="button" class="cmfr-preset-btn ${isActive ? 'is-active' : ''}" data-board-preset="${p.w}x${p.h}">
        <span>${p.label}</span>
        <small>${p.w} × ${p.h}</small>
      </button>`;
    }).join('') + `<button type="button" class="cmfr-preset-btn" data-action="board-fit-content">
      <span>贴合内容</span>
      <small>自动包裹图层</small>
    </button>`;

    const bgHtml = BOARD_BGS.map(bg => {
      const isActive = curBg === bg.value;
      const transCls = bg.value === '' ? 'is-transparent' : '';
      return `<button type="button" class="cmfr-bg-chip ${transCls} ${isActive ? 'is-active' : ''}" data-board-bg="${esc(bg.value)}" title="画板背景：${bg.label}">
        <i style="${bg.value ? 'background:' + bg.css : ''}"></i>
        <span>${bg.label}</span>
      </button>`;
    }).join('');

    return `<div class="cmfr-info-card">
        <b>${esc(board.name)}</b>
        <p>${bw} × ${bh} px</p>
      </div>
      <div class="cmfr-section-block">
        <div class="cmfr-section-label"><span>画板尺寸预设</span></div>
        <div class="cmfr-preset-grid">${presetHtml}</div>
      </div>
      <div class="cmfr-section-block">
        <div class="cmfr-section-label"><span>自定义尺寸 (px)</span></div>
        <div class="cmfr-dim-row">
          <label class="cmfr-dim-box"><span>W</span><input type="number" min="200" max="8000" step="10" data-board-dim="w" value="${bw}"></label>
          <label class="cmfr-dim-box"><span>H</span><input type="number" min="200" max="8000" step="10" data-board-dim="h" value="${bh}"></label>
          <button type="button" class="cmfr-swap-btn" data-action="board-swap" title="互换宽高">⇄</button>
        </div>
      </div>
      <div class="cmfr-section-block">
        <div class="cmfr-section-label"><span>画板背景</span></div>
        <div class="cmfr-bg-row">${bgHtml}</div>
      </div>
      ${renderStylePresetBlock(st)}
      <div class="cmfr-actions">
        <button type="button" class="cmfr-btn" data-action="board-center">适应画布居中</button>
        <button type="button" class="cmfr-btn" data-action="boardconfig">字号与引线</button>
      </div>
      <div class="cmfr-actions">
        <button type="button" class="cmfr-btn" data-action="details" style="width:100%">打开完整画板设置</button>
      </div>`;
  }

  function renderInspector(st) {
    if (advanced) return;
    document.body.classList.toggle('cmfr-no-selection', !st.selectedIds.length && !st.boardFocus);
    const a = selected(st);
    const board = st.artboards.find(b => st.selectedBoardIds.includes(b.id));
    const img = st.images.find(i => st.selectedIds.includes(i.id));
    const key = a
      ? 'ann:' + a.id
      : st.boardFocus && board
        ? 'board:' + board.id + ':' + Math.round(board.w) + 'x' + Math.round(board.h) + ':' + (board.bg ?? '')
        : img
          ? 'image:' + img.id
          : 'empty';
    if (key === lastInspectorKey && panel.contains(document.activeElement)) return;
    lastInspectorKey = key;

    let body = '';
    let head = '属性';
    if (a) {
      head = '部件标注';
      body = window.cmfInspectorGroups?.(a, field) ?? field('部件名称', 'name', a.cmf.name, '例如：上壳');
      body += renderStylePresetBlock(st);
      body += `<div class="cmfr-actions">
          <button type="button" class="cmfr-btn" data-action="library">词条库</button>
          <button type="button" class="cmfr-btn" data-action="size">自适应大小</button>
        </div>
        <div class="cmfr-actions">
          <button type="button" class="cmfr-btn" data-action="details">引线样式</button>
          <button type="button" class="cmfr-btn danger" data-action="deleteann">删除标注</button>
        </div>`;
    } else if (st.boardFocus && board) {
      head = '画板设置';
      body = renderBoardPanel(st, board);
    } else if (img) {
      head = '图片属性';
      body = `<div class="cmfr-info-card"><b>${esc(img.name || '产品图')}</b><p>${Math.round(img.w)} × ${Math.round(img.h)} px</p></div>
        <p class="cmfr-caption">在画布上拖动图片；选择「标注」后点击产品部件开始制作工艺图。</p>
        <button type="button" class="cmfr-btn primary" style="width:100%" data-action="callout">开始标注</button>
        ${renderStylePresetBlock(st)}`;
    } else {
      head = '属性';
      body = `<p class="cmfr-caption">选中画布中的图片、标注或画板，即可在此编辑属性。</p>
        ${renderStylePresetBlock(st)}
        <div class="cmfr-actions">
          <button type="button" class="cmfr-btn" data-action="boardconfig">画板标注配置</button>
          <button type="button" class="cmfr-btn" data-action="details">全局设置</button>
        </div>`;
    }

    panel.innerHTML = `<div class="cmfr-inspector-head">
        <h2>${head}</h2>
        <button type="button" class="cmfr-detail" data-action="details">全局设置</button>
      </div>
      <div class="cmfr-inspector-body">${body}</div>`;
  }

  function render(st) {
    const p = by('.cmfr-project', top);
    if (p !== document.activeElement) p.value = title(st);
    renderSide(st);
    renderInspector(st);
  }

  store.subscribe(render);
  render(store.getState());
  syncTopStates();

  const projectInput = by('.cmfr-project', top);
  projectInput.addEventListener('change', () => {
    const st = store.getState();
    const f = st.info?.fields?.find(x => x.label === '项目');
    if (f && projectInput.value.trim()) st.updateInfoField(f.id, { value: projectInput.value.trim() });
    else projectInput.value = title(st);
  });

  panel.addEventListener('input', e => {
    const input = e.target;
    if (!input.dataset.field) return;
    const st = store.getState();
    const a = selected(st);
    if (!a) return;
    const key = input.dataset.field;
    const value = input.value;
    if (key === 'name') st.updateAnnotation(a.id, { cmf: { ...a.cmf, name: value } });
    else if (window.cmfWriteInspectorField) window.cmfWriteInspectorField(st, a, key, value);
    else st.patchAnnRow(a.id, key, { value });
  });

  panel.addEventListener('change', e => {
    const input = e.target;
    const dim = input.dataset?.boardDim;
    if (!dim) return;
    const st = store.getState();
    const board = st.artboards.find(b => st.selectedBoardIds.includes(b.id));
    if (!board) return;
    const val = Math.max(200, Math.min(8000, Math.round(Number(input.value) || board[dim])));
    st.updateBoard?.(board.id, { [dim]: val, auto: false });
    requestAnimationFrame(() => window.cmfEditor?.showBoard?.(board.id));
  });

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-action],[data-tab],[data-image],[data-annotation],[data-board],[data-board-preset],[data-board-bg]');
    if (!el || !(top.contains(el) || side.contains(el) || panel.contains(el))) return;

    if (el.dataset.tab) {
      activeTab = el.dataset.tab;
      renderSide(store.getState());
      return;
    }

    const st = store.getState();
    if (el.dataset.image) {
      st.select(el.dataset.image);
      window.cmfShowImage?.(el.dataset.image);
      customRight();
      return;
    }
    if (el.dataset.annotation) {
      st.select(el.dataset.annotation);
      customRight();
      return;
    }
    if (el.dataset.board) {
      st.selectBoard(el.dataset.board);
      window.cmfEditor?.showBoard(el.dataset.board);
      customRight();
      return;
    }

    if (el.dataset.boardPreset) {
      const board = st.artboards.find(b => st.selectedBoardIds.includes(b.id));
      if (!board) return;
      const [w, h] = el.dataset.boardPreset.split('x').map(Number);
      if (w && h) {
        st.updateBoard?.(board.id, { w, h, auto: false });
        requestAnimationFrame(() => window.cmfEditor?.showBoard?.(board.id));
      }
      return;
    }

    if (el.dataset.boardBg !== undefined) {
      const bg = el.dataset.boardBg;
      if (typeof st.setBoardBg === 'function') {
        st.setBoardBg(bg);
      } else {
        const board = st.artboards.find(b => st.selectedBoardIds.includes(b.id));
        if (board) st.updateBoard?.(board.id, { bg });
      }
      return;
    }

    switch (el.dataset.action) {
      case 'upload': showImagePicker(); break;
      case 'callout': chooseTool('callout'); activeTab = 'annotations'; renderSide(store.getState()); break;
      case 'newboard': {
        const board = st.addBoard('a4l');
        if (board) window.cmfEditor?.showBoard(board.id);
        break;
      }
      case 'board-swap': {
        const board = st.artboards.find(b => st.selectedBoardIds.includes(b.id));
        if (board) {
          st.updateBoard?.(board.id, { w: Math.round(board.h), h: Math.round(board.w), auto: false });
          requestAnimationFrame(() => window.cmfEditor?.showBoard?.(board.id));
        }
        break;
      }
      case 'board-fit-content':
        st.fitBoardsToContent?.();
        refitSoon();
        break;
      case 'board-center': {
        const board = st.artboards.find(b => st.selectedBoardIds.includes(b.id));
        if (board) window.cmfEditor?.showBoard?.(board.id);
        else window.cmfEditor?.fit?.();
        break;
      }
      case 'style-award': applyAnnotationStylePreset('award'); break;
      case 'style-card': applyAnnotationStylePreset('card'); break;
      case 'boardconfig': showBoardConfig(); break;
      case 'library': showLibrary(); break;
      case 'size': by('#cmfx-quick')?.click(); break;
      case 'details':
        if (advanced) customRight();
        else legacyRight();
        break;
      case 'portrait':
      case 'landscape':
        window.cmfSetOrientation?.(el.dataset.action === 'portrait');
        break;
      case 'deleteann': {
        const a = selected(st);
        if (a && confirm('删除这条标注？')) st.removeAnnotation(a.id);
        break;
      }
      case 'projects': openOriginal('项目'); break;
      case 'export': window.cmfOpenExport?.(); break;
      case 'advanced-export': openOriginal('导出设置'); break;
      case 'toggle-side': {
        const willOpen = document.body.classList.contains('cmfr-side-collapsed');
        document.body.classList.toggle('cmfr-side-collapsed', !willOpen);
        if (willOpen) document.body.classList.remove('cmfr-legacy-left');
        syncTopStates();
        refitSoon();
        break;
      }
      case 'close-side':
        document.body.classList.add('cmfr-side-collapsed');
        syncTopStates();
        refitSoon();
        break;
      case 'home':
        e.preventDefault();
        Promise.resolve(window.cmfEditor?.flush()).finally(() => location.assign(el.href));
        break;
      case 'advanced':
        openOriginal('图层');
        break;
      case 'undo': by('.toolbar button[title^="撤销"]')?.click(); break;
      case 'redo': by('.toolbar button[title^="重做"]')?.click(); break;
    }
  });

  let previousSel = '';
  store.subscribe(st => {
    const sel = st.selectedIds.join(',') + '|' + st.boardFocus + '|' + st.selectedBoardIds.join(',');
    if (sel !== previousSel) {
      previousSel = sel;
      if (advanced && st.selectedIds.length) {
        customRight();
      } else if (!advanced) {
        lastInspectorKey = '';
        renderInspector(st);
      }
    }
  });

  // Docked bar (replaces floating button that overlapped sliders!)
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'cmfr-inspector-back';
  back.textContent = '← 返回简洁属性面板';
  back.onclick = customRight;
  document.body.append(back);

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'cmfr-drawer-close';
  close.textContent = '× 收起';
  close.setAttribute('aria-label', '收起原有功能面板');
  close.onclick = closeOriginal;
  document.body.append(close);
})();
