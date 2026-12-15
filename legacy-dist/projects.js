'use strict';

const projectLink = id => './?doc=' + encodeURIComponent(id);
function updateNewProjectLink() {
  document.querySelector('#new-project').href = projectLink(
    Array.from(crypto.getRandomValues(new Uint32Array(2)), id => id.toString(36).padStart(7, '0')).join('')
  );
}
updateNewProjectLink();
window.addEventListener('pageshow', updateNewProjectLink);

const dbRequest = indexedDB.open('cmf-docs', 1);
dbRequest.onupgradeneeded = () => {
  for (const name of ['meta', 'data']) {
    if (!dbRequest.result.objectStoreNames.contains(name)) {
      dbRequest.result.createObjectStore(name, { keyPath: 'id' });
    }
  }
};

const status = document.querySelector('#project-status');
const list = document.querySelector('#project-list');
const searchInput = document.querySelector('#project-search');
const showError = () => { status.textContent = '无法读取本机项目，请检查浏览器存储设置。'; };
dbRequest.onerror = showError;
dbRequest.onblocked = showError;

dbRequest.onsuccess = () => {
  const db = dbRequest.result;
  let allItems = [];
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('cmf-docs') : null;

  const renderList = () => {
    const query = (searchInput?.value || '').trim().toLowerCase();
    const items = query
      ? allItems.filter(item => (item.name || '').toLowerCase().includes(query))
      : allItems;

    if (!allItems.length) {
      status.textContent = '还没有项目。点击右上角「新建项目」，导入产品渲染图即可开始标注。';
    } else if (!items.length) {
      status.textContent = '没有找到匹配的项目。';
    } else {
      status.textContent = '';
    }

    list.replaceChildren(...items.map(item => {
      const card = document.createElement('article');
      card.className = 'project-card';

      const link = document.createElement('a');
      link.href = projectLink(item.id);
      link.className = 'project-tile';

      const preview = document.createElement('div');
      preview.className = 'project-thumb';
      preview.textContent = '暂无产品渲染图';

      if (item.images > 0) {
        const thumbnail = db.transaction('data', 'readonly').objectStore('data').get(item.id);
        thumbnail.onsuccess = () => {
          const url = thumbnail.result?.project?.images?.[0]?.dataUrl;
          if (typeof url !== 'string' || !/^data:image\//.test(url)) return;
          const image = document.createElement('img');
          image.alt = '';
          image.loading = 'lazy';
          image.src = url;
          preview.replaceChildren(image);
        };
      }

      link.append(preview);

      const foot = document.createElement('div');
      foot.className = 'project-card-foot';

      const metaLink = document.createElement('a');
      metaLink.href = projectLink(item.id);
      metaLink.className = 'project-card-meta';
      metaLink.style.textDecoration = 'none';
      metaLink.style.color = 'inherit';

      const name = document.createElement('strong');
      name.textContent = item.name || '未命名项目';
      name.title = name.textContent;

      const detail = document.createElement('span');
      detail.textContent = [item.images + ' 张图片', new Date(item.updatedAt).toLocaleString('zh-CN')].join(' · ');
      metaLink.append(name, detail);

      const actions = document.createElement('div');
      actions.className = 'project-card-actions';

      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'project-icon-btn';
      renameBtn.textContent = '改名';
      renameBtn.onclick = () => {
        const next = window.prompt('输入新的项目名称', item.name || '未命名项目');
        if (!next || !next.trim() || next.trim() === item.name) return;
        const trimmed = next.trim();
        const tx = db.transaction(['meta', 'data'], 'readwrite');
        tx.objectStore('meta').put({ ...item, name: trimmed, updatedAt: Date.now() });
        const getReq = tx.objectStore('data').get(item.id);
        getReq.onsuccess = () => {
          const rec = getReq.result;
          if (rec?.project?.info?.fields) {
            const pf = rec.project.info.fields.find(f => f.label === '项目');
            if (pf) pf.value = trimmed;
            tx.objectStore('data').put(rec);
          }
        };
        tx.oncomplete = () => {
          channel?.postMessage('updated');
          refresh();
        };
      };

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'project-icon-btn danger';
      delBtn.textContent = '删除';
      delBtn.onclick = () => {
        if (!window.confirm(`确定删除项目「${item.name || '未命名项目'}」吗？此操作无法撤销。`)) return;
        const tx = db.transaction(['meta', 'data'], 'readwrite');
        tx.objectStore('meta').delete(item.id);
        tx.objectStore('data').delete(item.id);
        tx.oncomplete = () => {
          channel?.postMessage('updated');
          refresh();
        };
      };

      actions.append(renameBtn, delBtn);
      foot.append(metaLink, actions);
      card.append(link, foot);
      return card;
    }));
  };

  const refresh = () => {
    const request = db.transaction('meta', 'readonly').objectStore('meta').getAll();
    request.onerror = showError;
    request.onsuccess = () => {
      allItems = request.result.sort((a, b) => b.updatedAt - a.updatedAt);
      renderList();
    };
  };

  searchInput?.addEventListener('input', renderList);
  refresh();
  window.addEventListener('pageshow', refresh);
  if (channel) channel.onmessage = refresh;
};
