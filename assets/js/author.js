import {loadCatalog, indexCatalog, validId, episodeFile, validDate, two} from './model.js';
import {markdownFragment, countWords} from './markdown.js';
import {esc, icon, showError, main} from './ui.js';

function download(name, contents, type) {
  const link = document.createElement('a');
  const blobUrl = URL.createObjectURL(new Blob([contents], {type}));
  link.href = blobUrl;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
}

function today() {
  const now = new Date();
  return now.getFullYear() + '-' + two(now.getMonth() + 1) + '-' + two(now.getDate());
}

try {
  let base = await loadCatalog();
  main.innerHTML = `<section class="shell page-section">
    <div class="page-intro"><p class="eyebrow">Karashi Chronicles</p><h1>Soạn tập</h1>
      <p class="muted">Soạn Markdown, kiểm tra bản xem trước và tải tệp để cập nhật repository.</p></div>
    <div class="author-import"><label for="import-catalog">Dùng bản chapters.json đã chỉnh sửa</label>
      <input id="import-catalog" type="file" accept=".json,application/json">
      <p id="catalog-source" class="muted" role="status">Đang dùng mục lục của website.</p>
    </div>
    <div class="author-layout">
      <form id="episode-form" class="author-form">
        <h2>Thông tin tập</h2>
        <div class="form-grid">
          <label>Loại tập<select name="kind"><option value="main">Truyện chính</option><option value="extra">Ngoại truyện</option></select></label>
          <label>ARC / nhóm<select name="group" required></select></label>
          <label>ID tập<input name="id" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="100" placeholder="arc-01-tap-01"
            title="Chỉ dùng chữ thường, số và gạch nối." autocomplete="off" spellcheck="false"></label>
          <label>Số tập<input name="number" type="number" min="1" step="1" required></label>
          <label class="form-wide">Tiêu đề<input name="title" required maxlength="200" placeholder="Nhập tiêu đề của tập"></label>
          <label>Ngày cập nhật<input name="updated" type="date" required></label>
          <label>Trạng thái<select name="status"><option value="published">Đã xuất bản</option><option value="draft">Bản nháp</option></select></label>
          <p class="form-wide muted" id="draft-notice" hidden>Để giữ bản nháp riêng tư, hãy lưu tệp ngoài thư mục công khai.</p>
          <label class="form-wide">Nội dung Markdown<textarea name="markdown" placeholder="Dán Markdown của tập truyện…" rows="14" required></textarea></label>
        </div>
        <p class="muted export-path">Đường dẫn lưu <code id="export-path">—</code></p>
        <p class="form-message" id="form-message" role="status"></p>
        <div class="actions">
          <button type="submit" class="button primary" value="markdown">${icon('book')} Tải Markdown</button>
          <button type="submit" class="button" value="json">Tải chapters.json</button>
        </div>
      </form>
      <section class="author-preview" aria-labelledby="preview-heading">
        <div class="section-heading"><h2 id="preview-heading">Xem trước</h2><p class="muted" id="word-count">0 từ</p></div>
        <article class="prose" id="preview-content"><p class="muted">Nội dung xem trước sẽ xuất hiện tại đây.</p></article>
      </section>
    </div>
  </section>`;
  const form = document.querySelector('#episode-form');
  const field = name => form.elements.namedItem(name);
  const preview = document.querySelector('#preview-content');
  const count = document.querySelector('#word-count');
  const message = document.querySelector('#form-message');
  const sourceLabel = document.querySelector('#catalog-source');
  const importInput = document.querySelector('#import-catalog');
  const numberFormat = new Intl.NumberFormat('vi');
  let previewTimer = 0;

  function exportPath(id) {
    return 'novels/' + (field('kind').value === 'extra' ? 'extras' : 'main') + '/' + id + '.md';
  }
  function renderGroups(selected) {
    const selector = field('group');
    if (field('kind').value === 'main') {
      selector.innerHTML = base.parts.map(part => `<optgroup label="Phần ${esc(part.roman)} · ${esc(part.title)}">
        ${part.arcs.map(arc => `<option value="${arc.id}">ARC ${two(arc.number)} · ${esc(arc.title)}</option>`).join('')}
      </optgroup>`).join('');
    } else {
      selector.innerHTML = base.groups.map(group => `<option value="${group.id}">${esc(group.title)}</option>`).join('');
    }
    if ([...selector.options].some(option => option.value === selected)) selector.value = selected;
    applyNextNumber();
  }
  function findGroup(data) {
    const groups = field('kind').value === 'main' ? data.parts.flatMap(part => part.arcs) : data.extras;
    return groups.find(group => group.id === field('group').value);
  }
  function applyNextNumber() {
    const list = findGroup(base.data)?.episodes ?? [];
    field('number').value = list.reduce((maximum, episode) => Math.max(maximum, episode.number), 0) + 1;
  }

  function refreshPath() {
    const id = field('id').value.trim();
    document.querySelector('#export-path').textContent = validId(id) ? exportPath(id) : '—';
  }
  function renderPreview() {
    const text = field('markdown').value;
    if (!text.trim()) {
      count.textContent = '0 từ';
      preview.innerHTML = '<p class="muted">Nội dung xem trước sẽ xuất hiện tại đây.</p>';
      return;
    }
    const id = field('id').value.trim();
    try {
      const file = episodeFile(exportPath(validId(id) ? id : 'xem-truoc'));
      const fragment = markdownFragment(text, file);
      count.textContent = numberFormat.format(countWords(fragment)) + ' từ';
      preview.replaceChildren(fragment);
    } catch (error) {
      preview.textContent = error.message;
      count.textContent = '—';
    }
  }
  function queuePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreview, 140);
  }

  form.addEventListener('input', event => {
    message.textContent = '';
    if (event.target.name === 'id') refreshPath();
    if (event.target.name === 'id' || event.target.name === 'markdown') queuePreview();
  });
  field('kind').addEventListener('change', () => { renderGroups(); refreshPath(); queuePreview(); });
  field('group').addEventListener('change', applyNextNumber);
  field('status').addEventListener('change', () => {
    document.querySelector('#draft-notice').hidden = field('status').value !== 'draft';
  });
  let importSequence = 0;
  importInput.addEventListener('change', async () => {
    const sequence = ++importSequence;
    const file = importInput.files[0];
    if (!file) return;
    try {
      const parsed = indexCatalog(JSON.parse(await file.text()));
      if (sequence !== importSequence) return;
      base = parsed;
      sourceLabel.textContent = 'Đang dùng ' + file.name + '.';
      renderGroups(field('group').value);
    } catch (error) {
      if (sequence !== importSequence) return;
      sourceLabel.textContent = 'Không mở được mục lục. Bản đang dùng được giữ lại. ' + error.message;
      importInput.value = '';
    }
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    message.classList.remove('success');
    try {
      const id = field('id').value.trim();
      const title = field('title').value.trim();
      const number = Number(field('number').value);
      const updated = field('updated').value;
      const markdown = field('markdown').value;
      const file = exportPath(id);
      if (!validId(id) || !title || !Number.isSafeInteger(number) || number < 1 || !validDate(updated) || !markdown.trim()) {
        throw new Error('Kiểm tra lại ID, số tập, tiêu đề, ngày cập nhật và nội dung.');
      }
      const output = structuredClone(base.data);
      const group = findGroup(output);
      if (!group) throw new Error('Hãy chọn ARC hoặc nhóm.');
      group.episodes.push({id, number, title, updated, status: field('status').value, file});
      indexCatalog(output);
      if (event.submitter?.value === 'json') {
        download('chapters.json', JSON.stringify(output, null, 2) + '\n', 'application/json;charset=utf-8');
        message.textContent = 'Đã tạo chapters.json. Đặt vào thư mục data/.';
      } else {
        download(id + '.md', markdown.endsWith('\n') ? markdown : markdown + '\n', 'text/markdown;charset=utf-8');
        message.textContent = 'Đã tạo Markdown. Đặt vào ' + file + '.';
      }
      message.classList.add('success');
    } catch (error) {
      message.textContent = error.message;
    }
  });
  field('updated').value = today();
  renderGroups();
} catch (error) {
  showError(error, './');
}
