import { bookmarkKey, bookmarkLimit, bookmarkNameLimit, isBookmarkPoint } from './map-bookmarks.js';

export function mountBookmarkPane({ loot, getPoint, mapName, walkTo, refreshScene }) {
  const byId = name => document.getElementById('bookmark-' + name);
  const root = document.getElementById('loot-bookmarks');
  const form = byId('form'), position = byId('position'), name = byId('name');
  const list = byId('list'), count = byId('count'), remove = byId('remove');
  const walk = byId('walk'), status = byId('status');
  let point, selected = '';

  const place = entry => mapName(entry.region) + ' · ' + entry.x + '，' + entry.y;
  name.maxLength = bookmarkNameLimit;

  function updateSelection() {
    for (const button of list.querySelectorAll('[data-bookmark]')) {
      button.setAttribute('aria-pressed', String(button.dataset.bookmark === selected));
    }
    walk.disabled = remove.disabled = !selected;
  }

  function refresh() {
    if (root.hidden) return;
    const entries = loot.bookmarks;
    count.textContent = entries.length + ' / ' + bookmarkLimit + ' 處';
    if (!entries.some(entry => bookmarkKey(entry) === selected)) selected = '';
    const rows = entries.map(entry => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bookmark-row';
      button.dataset.bookmark = bookmarkKey(entry);
      const label = document.createElement('strong'), location = document.createElement('small');
      label.textContent = entry.name;
      location.textContent = place(entry);
      button.append(label, location);
      return button;
    });
    if (!rows.length) {
      const empty = document.createElement('p');
      empty.className = 'loot-empty';
      empty.textContent = '還沒有記憶座標。到野外選「記憶座標」即可記下地點。';
      rows.push(empty);
    }
    list.replaceChildren(...rows);
    updateSelection();
  }

  function show() {
    selected = '';
    point = getPoint();
    const canSave = isBookmarkPoint(point);
    form.hidden = !canSave;
    if (canSave) {
      position.textContent = place(point);
      name.value = loot.bookmarks.find(entry => bookmarkKey(entry) === bookmarkKey(point))?.name ?? '';
    }
    status.textContent = point?.error ?? '';
    root.hidden = false;
    refresh();
    list.scrollTop = 0;
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (form.hidden || !isBookmarkPoint(point)) return;
    const at = getPoint();
    if (!isBookmarkPoint(at) || bookmarkKey(at) !== bookmarkKey(point)) {
      show();
      status.textContent = at.error ?? '位置已變更，請確認新座標後再儲存。';
      return;
    }
    const label = name.value.trim() || place(point);
    const result = loot.saveBookmark(point, label);
    if (result === 'success') {
      selected = bookmarkKey(point);
      name.value = label;
      status.textContent = '已記憶「' + label + '」。';
    } else {
      status.textContent = {
        invalid: '請輸入有效的地點名稱。', full: '記憶清單已滿，請先刪除一處。',
        storage: '存檔失敗，記憶座標未儲存。',
      }[result];
    }
    refresh();
    refreshScene();
  });

  list.addEventListener('click', event => {
    const row = event.target.closest('[data-bookmark]');
    if (!row) return;
    selected = row.dataset.bookmark;
    updateSelection();
  });

  remove.addEventListener('click', () => {
    if (!selected) return;
    const result = loot.removeBookmark(selected);
    status.textContent = result === 'success' ? '已刪除選取的記憶座標。' :
      result === 'storage' ? '存檔失敗，記憶座標仍保留。' : '這個記憶座標已移除。';
    refresh();
    refreshScene();
  });

  walk.addEventListener('click', () => {
    const entry=loot.bookmarks.find(point=>bookmarkKey(point)===selected);
    if(entry)walkTo(entry);
  });

  return { show, refresh };
}

