import {episodeFile, episodeUrl, loadEpisode, normalize, two, validId} from './model.js?v=reading-batch-1';
import {markdownFragment, countWords} from './markdown.js';
import {esc} from './ui.js?v=reading-batch-1';
import {maxUploadBytes} from './publisher.js?v=reading-batch-1';
import {changesFor, episodeDraft, episodeFields, episodeInput, storyFields, storyInput, storyStatuses,
  structureEntries, structureFields, structureInput, structureLabels} from './edit-data.js?v=reading-batch-1';

const input = (form, name) => form.elements.namedItem(name);
const option = (value, title) => `<option value="${esc(value)}">${esc(title)}</option>`;
const actions = label => `<div class="actions"><button class="button primary" type="submit">${label}</button></div><p class="form-message" role="status"></p>`;

export const editingForms = `
  <details class="author-settings author-advanced">
    <summary><strong>Sửa thông tin truyện</strong></summary>
    <form id="edit-story">
      <div class="form-grid">
        <label>Tên truyện<input name="title" maxlength="100" required></label>
        <label>Tác giả<input name="author" maxlength="100" required></label>
        <label>Anime gốc<input name="source" maxlength="100" required></label>
        <label>Phụ đề<input name="subtitle" maxlength="150" required></label>
        <label class="form-wide">Giới thiệu<textarea name="description" maxlength="500" rows="4" required></textarea></label>
        <label>Thể loại<input name="genres" placeholder="Phân cách bằng dấu phẩy"></label>
        <label>Trạng thái<select name="status">${storyStatuses.map(value => option(value, value)).join('')}</select></label>
      </div>
      ${actions('Lưu thông tin truyện')}
    </form>
  </details>
  <details class="author-settings author-advanced">
    <summary><strong>Sửa phần, ARC hoặc nhóm ngoại truyện</strong></summary>
    <form id="edit-structure">
      <div class="form-grid">
        <label>Loại mục<select name="type">${Object.entries(structureLabels).map(([key, title]) => option(key, title)).join('')}</select></label>
        <label>Mục cần sửa<select name="entry" required></select></label>
        <label class="form-wide">Tên hiển thị<input name="title" maxlength="100" required></label>
        <label class="form-wide">Chủ đề<input name="theme" maxlength="200"></label>
        <label class="form-wide">Mô tả<textarea name="summary" maxlength="1000" rows="4"></textarea></label>
      </div>
      ${actions('Lưu thay đổi mục lục')}
    </form>
  </details>
  <details class="author-settings author-advanced">
    <summary><strong>Thêm nhóm ngoại truyện</strong></summary>
    <form id="create-extra">
      <div class="form-grid"><label class="form-wide">Tên nhóm<input name="title" maxlength="100" required></label></div>
      ${actions('Thêm nhóm')}
    </form>
  </details>
  <details class="author-settings author-advanced" id="edit-episode-panel">
    <summary><strong>Sửa tập đã đăng</strong> <span>Tiêu đề, nội dung, thứ tự và trạng thái</span></summary>
    <form id="edit-episode">
      <div class="form-grid">
        <label>Tìm tập<input type="search" id="find-editor-episode" placeholder="Nhập tên, ID hoặc tên ARC"></label>
        <label>Tập cần sửa<select name="entry" required></select></label>
      </div>
      <p class="form-message" id="episode-load-note" role="status"></p>
      <fieldset id="episode-edit-fields" disabled hidden>
        <div class="form-grid">
          <label class="form-wide">Tiêu đề tập<input name="title" maxlength="200" required></label>
          <label>Số tập<input name="number" type="number" min="1" required></label>
          <label>Ngày cập nhật<input name="updated" type="date" required></label>
          <label>ARC / nhóm<select name="group" required></select></label>
          <label>Trạng thái<select name="status">
            <option value="published">Đã xuất bản</option><option value="draft">Ẩn khỏi trang đọc</option>
          </select></label>
          <p class="form-wide muted" id="episode-edit-visibility" hidden>Ẩn tập khỏi thư viện và trang đọc. Tệp Markdown vẫn có thể truy cập từ kho GitHub công khai.</p>
          <label class="form-wide">Nội dung Markdown<textarea name="markdown" rows="12"></textarea></label>
        </div>
        <details class="author-edit-preview"><summary><strong>Xem trước nội dung</strong> <span id="edit-word-count"></span></summary>
          <article class="prose" id="edit-preview-content"></article>
        </details>
        <div class="actions"><button class="button primary" type="submit">Lưu thay đổi tập</button>
          <a class="button" id="read-edited-episode" target="_blank" rel="noopener noreferrer">Mở trang đọc</a></div>
      </fieldset>
      <p class="form-message" role="status"></p>
    </form>
  </details>`;

export function bindEditing({book, series, getCatalog, getClient, bindSave, updateCatalog, updateBook, getBusy}) {
  const storyForm = document.querySelector('#edit-story');
  const treeForm = document.querySelector('#edit-structure');
  const extraForm = document.querySelector('#create-extra');
  const editor = document.querySelector('#edit-episode');
  const editPanel = document.querySelector('#edit-episode-panel');
  const controls = document.querySelector('#episode-edit-fields');
  const loadNote = document.querySelector('#episode-load-note');
  const query = document.querySelector('#find-editor-episode');
  const visibility = document.querySelector('#episode-edit-visibility');
  const preview = document.querySelector('.author-edit-preview');
  const readLink = document.querySelector('#read-edited-episode');
  const type = input(treeForm, 'type');
  const treeSelect = input(treeForm, 'entry');
  const episodeSelect = input(editor, 'entry');
  let storyBase = Object.fromEntries(storyFields.map(key => [key, key === 'source' ? book.source : book.novel?.[key]]));
  let treeBase;
  let selected;
  let draft;
  let loadedMarkdown;
  let sequence = 0;
  let previewTimer;

  function fillStory() {
    for (const key of storyFields) {
      input(storyForm, key).value = key === 'genres' ? (storyBase.genres ?? []).join(', ') : storyBase[key] ?? '';
    }
  }

  function showTreeItem() {
    const record = structureEntries(getCatalog(), type.value).find(item => item.id === treeSelect.value);
    const fields = structureFields(type.value);
    treeBase = record && Object.fromEntries(fields.map(key => [key, record[key]]));
    for (const key of ['title', 'summary', 'theme']) {
      const field = input(treeForm, key);
      field.closest('label').hidden = !fields.includes(key);
      field.disabled = !fields.includes(key) || !record;
      field.value = treeBase?.[key] ?? '';
    }
    treeForm.querySelector('button[type=submit]').disabled = !record;
  }

  function refreshTree(selectLatest = false) {
    const previous = treeSelect.value;
    const entries = structureEntries(getCatalog(), type.value);
    treeSelect.innerHTML = entries.map(entry => option(entry.id, (type.value === 'arc' ? 'ARC ' + two(entry.number) + ' · ' :
      type.value === 'part' ? 'Phần ' + entry.roman + ' · ' : '') + entry.title)).join('');
    const hasPrevious = entries.some(entry => entry.id === previous);
    if (hasPrevious) treeSelect.value = previous;
    if (selectLatest || !hasPrevious) showTreeItem();
  }

  function refreshEpisodes() {
    const current = selected?.id ?? episodeSelect.value;
    const {main, extras} = getCatalog();
    const terms = normalize(query.value).split(/\s+/).filter(Boolean);
    const entries = [...main, ...extras].filter(item => {
      const searchable = normalize([item.title, item.id, item.arc?.title, item.group?.title, item.part?.title].join(' '));
      return item.id === current || terms.every(term => searchable.includes(term));
    });
    episodeSelect.innerHTML = option('', entries.length ? 'Chọn một tập…' : 'Không tìm thấy tập') + entries.map(item => option(item.id,
      (item.arc ? 'ARC ' + two(item.arc.number) : item.group.title) + ' · Tập ' + two(item.number) + ' · ' + item.title +
      (item.status === 'draft' ? ' (ẩn)' : ''))).join('');
    if (entries.some(entry => entry.id === current)) episodeSelect.value = current;
  }

  function refreshDestinations() {
    const groups = structureEntries(getCatalog(), selected.kind === 'main' ? 'arc' : 'extra');
    input(editor, 'group').innerHTML = groups.map(group => option(group.id,
      selected.kind === 'main' ? 'ARC ' + two(group.number) + ' · ' + group.title : group.title)).join('');
  }

  function renderPreview() {
    if (!selected || !preview.open) return;
    const output = document.querySelector('#edit-preview-content');
    const count = document.querySelector('#edit-word-count');
    try {
      const fragment = markdownFragment(input(editor, 'markdown').value, episodeFile(selected.file));
      count.textContent = new Intl.NumberFormat('vi').format(countWords(fragment)) + ' từ';
      output.replaceChildren(fragment);
    } catch (error) {
      count.textContent = '';
      output.textContent = error.message;
    }
  }

  function showEpisode(record, markdown) {
    selected = record;
    loadedMarkdown = markdown;
    draft = episodeDraft(record, markdown.replace(/\r\n?/g, '\n'));
    refreshDestinations();
    for (const key of episodeFields) input(editor, key).value = draft[key];
    readLink.hidden = record.status === 'draft';
    readLink.href = episodeUrl(record.id, series);
    controls.disabled = false;
    controls.hidden = false;
    visibility.hidden = record.status !== 'draft';
    loadNote.textContent = '';
    renderPreview();
  }

  async function openEpisode(id) {
    const ticket = ++sequence;
    selected = draft = undefined;
    controls.disabled = true;
    controls.hidden = true;
    editor.lastElementChild.textContent = '';
    loadNote.textContent = '';
    if (!id) return;
    try {
      loadNote.textContent = 'Đang tải tập đã chọn…';
      const client = getClient();
      const existing = getCatalog().byId.get(id);
      const current = client ? await client.readEpisode(series, id) :
        {episode: existing, markdown: existing && await loadEpisode(existing, true)};
      if (ticket !== sequence) return;
      if (!current.episode || current.episode.kind === 'sample') throw new Error('Không tìm thấy tập cần sửa.');
      showEpisode(current.episode, current.markdown);
    } catch (error) {
      if (ticket === sequence) loadNote.textContent = error.message;
    }
  }

  type.addEventListener('change', () => refreshTree(true));
  treeSelect.addEventListener('change', showTreeItem);
  query.addEventListener('input', refreshEpisodes);
  episodeSelect.addEventListener('change', () => {
    if (getBusy() || (draft && episodeFields.some(key => String(draft[key]) !== input(editor, key).value) &&
      !window.confirm('Chuyển tập và bỏ các chỉnh sửa chưa lưu?'))) {
      episodeSelect.value = selected?.id ?? '';
      return;
    }
    void openEpisode(episodeSelect.value);
  });
  input(editor, 'status').addEventListener('change', event => { visibility.hidden = event.target.value !== 'draft'; });
  input(editor, 'markdown').addEventListener('input', () => {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreview, 180);
  });
  preview.addEventListener('toggle', renderPreview);

  bindSave(storyForm, async (values, status) => {
    const changes = changesFor(storyFields, storyBase, storyInput(values));
    if (!Object.keys(changes).length) { status.textContent = 'Thông tin truyện chưa thay đổi.'; return; }
    const result = await getClient().updateStory(series, changes);
    storyBase = {...result.novel, source: result.source};
    updateBook(storyBase);
    fillStory();
    status.textContent = 'Đã lưu thông tin truyện trên GitHub. Trang công khai sẽ cập nhật sau khi triển khai.';
  });

  bindSave(treeForm, async (values, status) => {
    if (!treeBase) return;
    const changes = changesFor(structureFields(values.type), treeBase, structureInput(values.type, values));
    if (!Object.keys(changes).length) { status.textContent = 'Mục này chưa thay đổi.'; return; }
    const result = await getClient().updateStructure(series, values.type, values.entry, changes);
    updateCatalog(result.catalog);
    showTreeItem();
    status.textContent = 'Đã lưu thay đổi mục lục trên GitHub.';
  });

  bindSave(extraForm, async (values, status) => {
    const result = await getClient().createExtraGroup(series, values);
    updateCatalog(result.catalog);
    extraForm.reset();
    status.textContent = 'Đã thêm nhóm ngoại truyện. Bạn có thể chọn nhóm này khi đăng tập.';
  });

  bindSave(editor, async (values, status) => {
    if (!draft || values.entry !== selected.id) return;
    const after = episodeInput(values, maxUploadBytes, values.markdown !== draft.markdown);
    const changes = changesFor(episodeFields, draft, after);
    if (!Object.keys(changes).length) { status.textContent = 'Tập này chưa có thay đổi.'; return; }
    if (changes.markdown) changes.markdown.before = loadedMarkdown;
    const result = await getClient().updateEpisode(series, selected.id, changes);
    updateCatalog(result.catalog);
    showEpisode(result.catalog.byId.get(selected.id), result.markdown ?? loadedMarkdown);
    status.textContent = 'Đã lưu thay đổi tập trên GitHub. Trang công khai sẽ cập nhật sau khi triển khai.';
  });

  fillStory();
  refreshTree(true);
  refreshEpisodes();
  const requested = new URLSearchParams(location.search).get('edit');
  if (validId(requested) && getCatalog().byId.has(requested)) {
    episodeSelect.value = requested;
    editPanel.open = true;
    void openEpisode(requested);
    editPanel.scrollIntoView({block: 'start'});
  }
  return {
    dirty: () => Boolean(draft && episodeFields.some(key => String(draft[key]) !== input(editor, key).value)),
    refresh() {
      refreshTree();
      refreshEpisodes();
      if (selected && !getCatalog().byId.has(selected.id)) {
        episodeSelect.value = '';
        void openEpisode('');
      } else if (selected) {
        const group = input(editor, 'group');
        const previous = group.value;
        refreshDestinations();
        if ([...group.options].some(entry => entry.value === previous)) group.value = previous;
      }
    }
  };
}
