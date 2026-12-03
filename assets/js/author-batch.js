import {currentSeries, episodeUrl, loadCatalog, two} from './model.js?v=reading-batch-1';
import {esc} from './ui.js?v=reading-batch-1';
import {appendEpisodes, groupIn, maxBatchBytes, maxBatchFiles, maxUploadBytes, prepareEpisode, suggestedId}
  from './publisher.js?v=reading-batch-1';

export const batchUploadForm = `
  <details id="batch-upload" class="author-settings author-advanced">
    <summary><strong>Đăng nhiều tập</strong> <span>Tệp Markdown cùng ARC hoặc nhóm</span></summary>
    <form id="batch-upload-form">
      <div class="form-grid">
        <label>Loại tập<select name="kind"><option value="main">Truyện chính</option><option value="extra">Ngoại truyện</option></select></label>
        <label>ARC / nhóm<select name="group" required></select></label>
        <label class="form-wide">Chọn nhiều tệp Markdown
          <input name="files" type="file" multiple accept=".md,.markdown,text/markdown,text/plain">
        </label>
        <p class="form-wide muted">Tối đa 20 tệp và 6 MB mỗi lượt. Mỗi tập dưới 2 MB. Có thể sửa thứ tự bằng ô số tập.</p>
      </div>
      <div id="batch-list" class="batch-rows"></div>
      <p id="batch-check" class="batch-check muted" role="status"></p>
      <div class="actions"><button class="button primary" type="submit" disabled>Đăng tất cả tập</button></div>
      <p class="form-message" role="status"></p>
    </form>
  </details>`;

const filenameOrder = new Intl.Collator('vi', {numeric: true, sensitivity: 'base'});
const formatSize = bytes => (bytes / 1024).toLocaleString('vi', {maximumFractionDigits: 1}) + ' KB';

export function batchTitle(file, markdown) {
  const heading = markdown.replace(/^\uFEFF/, '').trimStart().match(/^#{1,6}[ \t]+(.+?)(?:[ \t]+#+[ \t]*)?(?:\r?\n|$)/);
  return (heading?.[1] ?? file.replace(/\.(?:md|markdown)$/i, '').replace(/[-_]+/g, ' ')).trim().slice(0, 200);
}

export function bindBatchUpload({getCatalog, getClient, bindSave, updateCatalog, addLink, today, canChange}) {
  const form = document.querySelector('#batch-upload-form');
  const kind = form.elements.namedItem('kind');
  const group = form.elements.namedItem('group');
  const input = form.elements.namedItem('files');
  const submit = form.querySelector('button[type="submit"]');
  const list = document.querySelector('#batch-list');
  const validation = document.querySelector('#batch-check');
  const output = form.querySelector('.form-message');
  let rows = [];
  let loading = false;
  let selection = 0;
  let watch = 0;

  function renderRows() {
    list.innerHTML = rows.map((row, i) => `<div class="batch-row" data-row="${i}">
      <p class="batch-filename"><strong>${esc(row.name)}</strong> <span class="muted">${formatSize(row.size)}</span></p>
      <div class="form-grid">
        <label>Số tập<input data-field="number" type="number" min="1" step="1" required value="${row.number}"></label>
        <label>Tiêu đề<input data-field="title" maxlength="200" required value="${esc(row.title)}"></label>
        <button class="button" type="button" data-remove aria-label="Bỏ ${esc(row.name)}">Bỏ</button>
      </div>
    </div>`).join('');
  }

  function prepare() {
    const target = groupIn(getCatalog().data, kind.value, group.value);
    if (!target) throw new Error('Hãy chọn ARC hoặc nhóm cần đăng.');
    if (!rows.length) throw new Error('Hãy chọn các tệp Markdown.');
    if (rows.reduce((bytes, row) => bytes + row.size, 0) > maxBatchBytes) throw new Error('Tổng nội dung vượt 6 MB. Hãy chia thành nhiều lượt.');
    const sources = rows.map(row => prepareEpisode({series: currentSeries, kind: kind.value,
      group: target.id, id: suggestedId(kind.value, target, row.number), number: row.number, title: row.title,
      updated: today(), status: 'published', markdown: row.markdown}));
    appendEpisodes(getCatalog().data, sources);
    return sources.sort((a, b) => a.episode.number - b.episode.number);
  }

  function validate() {
    submit.disabled = true;
    validation.textContent = '';
    if (loading || !rows.length) return;
    try {
      prepare();
      validation.textContent = rows.length + ' tập sẵn sàng đăng.';
      submit.disabled = false;
    } catch (error) {
      validation.textContent = error.message;
    }
  }

  function suggestNumbers() {
    const target = groupIn(getCatalog().data, kind.value, group.value);
    const start = (target?.episodes.reduce((max, item) => Math.max(max, item.number), 0) ?? 0) + 1;
    rows.forEach((row, index) => { row.number = start + index; });
    renderRows();
    validate();
  }

  function refresh() {
    const previous = group.value;
    const index = getCatalog();
    group.innerHTML = kind.value === 'main' ? index.parts.map(part => `<optgroup label="${esc(part.title)}">
      ${part.arcs.map(arc => `<option value="${arc.id}">ARC ${two(arc.number)} · ${esc(arc.title)}</option>`).join('')}</optgroup>`).join('') :
      index.groups.map(item => `<option value="${item.id}">${esc(item.title)}</option>`).join('');
    if ([...group.options].some(option => option.value === previous)) group.value = previous;
    validate();
  }

  kind.addEventListener('change', () => { refresh(); suggestNumbers(); });
  group.addEventListener('change', suggestNumbers);
  list.addEventListener('input', event => {
    const row = rows[Number(event.target.closest('[data-row]')?.dataset.row)];
    if (!row) return;
    if (event.target.dataset.field === 'number') row.number = Number(event.target.value);
    else row.title = event.target.value;
    validate();
  });
  list.addEventListener('click', event => {
    if (!event.target.closest('[data-remove]')) return;
    rows.splice(Number(event.target.closest('[data-row]').dataset.row), 1);
    renderRows();
    validate();
  });
  input.addEventListener('change', async () => {
    const files = [...input.files].sort((a, b) => filenameOrder.compare(a.name, b.name));
    input.value = '';
    if (!files.length) return;
    const ticket = ++selection;
    ++watch;
    loading = true;
    submit.disabled = true;
    validation.textContent = 'Đang đọc các tệp đã chọn…';
    output.textContent = '';
    try {
      if (!canChange()) throw new Error('Hãy đợi thao tác đăng hoặc lưu hiện tại hoàn tất.');
      if (files.length > maxBatchFiles || files.reduce((bytes, file) => bytes + file.size, 0) > maxBatchBytes) {
        throw new Error('Mỗi lượt nhận tối đa 20 tệp với tổng dung lượng 6 MB.');
      }
      const selected = await Promise.all(files.map(async file => {
        if (!/\.(?:md|markdown)$/i.test(file.name) || !file.size || file.size >= maxUploadBytes) {
          throw new Error('Tệp “' + file.name + '” cần là Markdown có dung lượng dưới 2 MB.');
        }
        const markdown = await file.text();
        if (!markdown.trim() || markdown.includes('\0')) throw new Error('Tệp “' + file.name + '” trống hoặc không đọc được.');
        return {name: file.name, size: file.size, markdown, title: batchTitle(file.name, markdown)};
      }));
      if (ticket !== selection) return;
      rows = selected;
      loading = false;
      suggestNumbers();
    } catch (error) {
      if (ticket !== selection) return;
      loading = false;
      validate();
      output.textContent = error.message;
    }
  });

  async function watchPages(sources, ticket) {
    for (let attempt = 0; attempt < 22 && ticket === watch; attempt++) {
      if (attempt) await new Promise(resolve => setTimeout(resolve, 5000));
      if (ticket !== watch) return;
      try {
        const publicCatalog = await loadCatalog(true);
        if (ticket === watch && sources.every(({episode}) => {
          const found = publicCatalog.byId.get(episode.id);
          return found?.title === episode.title && found.status === 'published';
        })) {
          output.textContent = sources.length + ' tập đã xuất hiện trên website.';
          addLink(output, 'Mở tập đầu', episodeUrl(sources[0].episode.id));
          return;
        }
      } catch { /* GitHub Pages may still be deploying. */ }
    }
    if (ticket === watch) {
      output.textContent = 'Đã lưu toàn bộ tập trên GitHub. Trang công khai đang cập nhật.';
      addLink(output, 'Mục lục truyện', new URL('catalog.html' + location.search, location.href).href);
    }
  }

  bindSave(form, async () => {
    const sources = prepare();
    const ticket = ++watch;
    const result = await getClient().publishBatch(sources);
    rows = [];
    renderRows();
    updateCatalog(result.catalog);
    output.textContent = 'Đã lưu ' + sources.length + ' tập trên GitHub. Đang kiểm tra trang công khai…';
    void watchPages(sources, ticket);
  }, validate);

  refresh();
  return {refresh, dirty: () => loading || rows.length > 0};
}
