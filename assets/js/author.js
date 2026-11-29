import {loadCatalog, indexCatalog, episodeFile, episodeUrl, two} from './model.js?v=web-upload';
import {markdownFragment, countWords} from './markdown.js';
import {esc, icon, showError, main} from './ui.js';
import {appendEpisode, github, githubPublisher, groupIn, maxUploadBytes, onPublicPages, owner,
  prepareEpisode, suggestedId, tokenSetup} from './publisher.js';

const tokenKey = 'karashi-chronicles:github-author';
const numberFormat = new Intl.NumberFormat('vi');

function sessionToken(value) {
  try {
    if (value === undefined) return sessionStorage.getItem(tokenKey) ?? '';
    if (value) sessionStorage.setItem(tokenKey, value);
    else sessionStorage.removeItem(tokenKey);
  } catch { /* The connection can still be used while this page stays open. */ }
  return '';
}

function today() {
  const now = new Date();
  return now.getFullYear() + '-' + two(now.getMonth() + 1) + '-' + two(now.getDate());
}

function download(name, contents, type) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([contents], {type}));
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

try {
  let base = await loadCatalog();
  let client;
  let connectionBusy = false;
  let publishing = false;
  let autoNumber = true;
  let autoId = true;
  let previewTimer;
  let watchSequence = 0;

  main.innerHTML = `<section class="shell page-section">
    <div class="page-intro"><p class="eyebrow">Karashi Chronicles</p><h1>Soạn tập</h1>
      <p class="muted">Dán nội dung hoặc mở Markdown rồi bấm Upload để đăng tập.</p></div>
    <details class="author-settings upload-notice" id="github-settings">
      <summary><strong id="connection-label">Kết nối GitHub</strong> <span id="connection-action">Thiết lập</span></summary>
      <form id="github-form" class="connection-form" autocomplete="off">
        <p><a class="text-link" href="${esc(tokenSetup)}" target="_blank" rel="noopener noreferrer">Tạo mã GitHub</a>
          cho riêng repo <code>karashi-chronicles</code> với quyền <strong>Contents → Read and write</strong>.</p>
        <label for="github-token">Mã truy cập GitHub</label>
        <div class="actions">
          <input type="password" id="github-token" placeholder="github_pat_…" maxlength="255"
            autocomplete="off" spellcheck="false" required>
          <button type="submit" class="button primary" id="connect">Kết nối</button>
        </div>
      </form>
      <button type="button" class="button" id="disconnect" hidden>Ngắt kết nối</button>
      <p id="connection-message" class="connection-message" role="status"></p>
    </details>
    <div class="author-layout">
      <form id="episode-form" class="author-form">
        <h2>Thông tin tập</h2>
        <div class="form-grid">
          <label>Loại tập<select name="kind"><option value="main">Truyện chính</option><option value="extra">Ngoại truyện</option></select></label>
          <label>ARC / nhóm<select name="group" required></select></label>
          <label class="form-wide">Tiêu đề<input name="title" required maxlength="200" placeholder="Nhập tiêu đề của tập"></label>
          <label class="form-wide">Mở tệp Markdown<input id="import-markdown" type="file" accept=".md,.markdown,text/markdown,text/plain"></label>
          <label class="form-wide">Nội dung Markdown<textarea name="markdown" placeholder="Dán nội dung tập truyện…" rows="14" required></textarea></label>
        </div>
        <div class="actions">
          <button type="submit" class="button primary" id="publish" value="upload">${icon('up')} Upload lên GitHub</button>
        </div>
        <p class="form-message" id="form-message" role="status"></p>
        <div id="upload-links" class="upload-links" hidden></div>
        <details class="author-settings author-advanced" id="episode-settings">
          <summary><strong>Chi tiết tập</strong> <span id="episode-summary"></span></summary>
          <div class="form-grid">
            <label>Số tập<input name="number" type="number" min="1" step="1" required></label>
            <label>ID tập<input name="id" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="100"
              title="Chỉ dùng chữ thường, số và gạch nối." autocomplete="off" spellcheck="false"></label>
            <label>Ngày cập nhật<input name="updated" type="date" required></label>
            <label>Trạng thái<select name="status"><option value="published">Đã xuất bản</option><option value="draft">Bản nháp</option></select></label>
            <label class="form-wide">Mở mục lục để xuất tệp thủ công<input id="import-catalog" type="file" accept=".json,application/json"></label>
          </div>
          <div class="actions">
            <button type="submit" class="button" value="markdown">Tải Markdown</button>
            <button type="submit" class="button" value="json">Tải chapters.json</button>
          </div>
        </details>
      </form>
      <section class="author-preview" aria-labelledby="preview-heading">
        <div class="section-heading"><h2 id="preview-heading">Xem trước</h2><p class="muted" id="word-count">0 từ</p></div>
        <article class="prose" id="preview-content"><p class="muted">Nội dung xem trước sẽ xuất hiện tại đây.</p></article>
      </section>
    </div>
  </section>`;

  const form = document.querySelector('#episode-form');
  const field = name => form.elements.namedItem(name);
  const message = document.querySelector('#form-message');
  const preview = document.querySelector('#preview-content');
  const count = document.querySelector('#word-count');
  const uploadLinks = document.querySelector('#upload-links');
  const publishButton = document.querySelector('#publish');
  const connection = document.querySelector('#github-settings');
  const connectForm = document.querySelector('#github-form');
  const connectButton = document.querySelector('#connect');
  const disconnect = document.querySelector('#disconnect');
  const tokenInput = document.querySelector('#github-token');
  const connectionMessage = document.querySelector('#connection-message');
  const selectedGroup = () => groupIn(base.data, field('kind').value, field('group').value);

  function refreshIdentity() {
    const group = selectedGroup();
    if (autoNumber) {
      field('number').value = (group?.episodes.reduce((maximum, episode) => Math.max(maximum, episode.number), 0) ?? 0) + 1;
    }
    if (autoId) field('id').value = suggestedId(field('kind').value, group, Number(field('number').value));
    document.querySelector('#episode-summary').textContent = 'Tập ' + (field('number').value || '—') +
      (field('id').value ? ' · ' + field('id').value : '');
  }

  function renderGroups() {
    const selector = field('group');
    const previous = selector.value;
    if (field('kind').value === 'main') {
      selector.innerHTML = base.parts.map(part => `<optgroup label="Phần ${esc(part.roman)} · ${esc(part.title)}">
        ${part.arcs.map(arc => `<option value="${arc.id}">ARC ${two(arc.number)} · ${esc(arc.title)}</option>`).join('')}
      </optgroup>`).join('');
    } else {
      selector.innerHTML = base.groups.map(group => `<option value="${group.id}">${esc(group.title)}</option>`).join('');
    }
    if ([...selector.options].some(option => option.value === previous)) selector.value = previous;
    refreshIdentity();
  }

  function renderPreview() {
    const text = field('markdown').value;
    if (!text.trim()) {
      count.textContent = '0 từ';
      preview.innerHTML = '<p class="muted">Nội dung xem trước sẽ xuất hiện tại đây.</p>';
      return;
    }
    try {
      const directory = field('kind').value === 'main' ? 'main' : 'extras';
      const fragment = markdownFragment(text, episodeFile('novels/' + directory + '/xem-truoc.md'));
      count.textContent = numberFormat.format(countWords(fragment)) + ' từ';
      preview.replaceChildren(fragment);
    } catch (error) {
      preview.textContent = error.message;
      count.textContent = '—';
    }
  }

  function showStatus(text, success = false) {
    message.textContent = text;
    message.classList.toggle('success', success);
  }

  function showConnection() {
    document.querySelector('#connection-label').textContent = client ? 'Đã kết nối GitHub' : 'Kết nối GitHub';
    document.querySelector('#connection-action').textContent = client ? owner : 'Thiết lập';
    connectForm.hidden = Boolean(client);
    disconnect.hidden = !client;
  }

  async function connect(token) {
    if (connectionBusy || publishing) return;
    if (!/^github_pat_[A-Za-z0-9_]+$/.test(token)) {
      connectionMessage.textContent = 'Dán mã fine-grained bắt đầu bằng github_pat_.';
      return;
    }
    connectionBusy = true;
    connectButton.disabled = true;
    connectionMessage.textContent = 'Đang kiểm tra GitHub…';
    try {
      const candidate = githubPublisher(token);
      base = await candidate.authenticate();
      client = candidate;
      sessionToken(token);
      tokenInput.value = '';
      connectionMessage.textContent = 'Kết nối được giữ trong tab này.';
      connection.open = false;
      renderGroups();
    } catch (error) {
      sessionToken('');
      connectionMessage.textContent = error.message;
      connection.open = true;
    } finally {
      connectionBusy = false;
      connectButton.disabled = false;
      showConnection();
    }
  }

  connectForm.addEventListener('submit', event => {
    event.preventDefault();
    void connect(tokenInput.value.trim());
  });
  disconnect.addEventListener('click', () => {
    client = null;
    sessionToken('');
    tokenInput.value = '';
    connectionMessage.textContent = '';
    showConnection();
    tokenInput.focus();
  });
  const remembered = sessionToken();
  if (remembered) void connect(remembered);
  else connection.open = true;

  form.addEventListener('invalid', event => {
    const details = event.target.closest('#episode-settings');
    if (details) details.open = true;
  }, true);

  form.addEventListener('input', event => {
    if (event.target.name === 'number') autoNumber = false;
    if (event.target.name === 'id') autoId = false;
    if (['number', 'id'].includes(event.target.name)) refreshIdentity();
    if (event.target.name === 'markdown') {
      clearTimeout(previewTimer);
      previewTimer = setTimeout(renderPreview, 140);
    }
  });
  field('kind').addEventListener('change', () => {
    autoId = autoNumber = true;
    renderGroups();
    renderPreview();
  });
  field('group').addEventListener('change', () => {
    autoId = autoNumber = true;
    refreshIdentity();
  });
  field('status').addEventListener('change', () => {
    const draft = field('status').value === 'draft';
    publishButton.disabled = draft;
    if (draft) showStatus('Dùng Tải Markdown để giữ bản nháp.');
    else showStatus('');
  });

  const markdownImport = document.querySelector('#import-markdown');
  markdownImport.addEventListener('change', async () => {
    const file = markdownImport.files[0];
    if (!file) return;
    try {
      if (file.size >= maxUploadBytes) throw new Error('Tệp Markdown cần nhỏ hơn 2 MB.');
      if (field('markdown').value && !window.confirm('Thay nội dung đang soạn bằng tệp vừa chọn?')) return;
      const text = await file.text();
      field('markdown').value = text;
      if (!field('title').value.trim()) {
        const heading = text.match(/^\s*#\s+(.+)$/m);
        if (heading) field('title').value = heading[1].trim().slice(0, 200);
      }
      renderPreview();
    } catch (error) {
      showStatus(error.message);
    } finally {
      markdownImport.value = '';
    }
  });

  const catalogImport = document.querySelector('#import-catalog');
  let manualCatalog;
  catalogImport.addEventListener('change', async () => {
    const file = catalogImport.files[0];
    try {
      manualCatalog = file ? indexCatalog(JSON.parse(await file.text())).data : undefined;
      showStatus(file ? 'Đã đọc mục lục để xuất tệp thủ công.' : '', true);
    } catch (error) {
      manualCatalog = undefined;
      catalogImport.value = '';
      showStatus(error.message);
    }
  });

  function addLink(label, href) {
    const link = document.createElement('a');
    link.className = 'text-link';
    link.textContent = label;
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    uploadLinks.append(link);
  }

  function nextEpisode() {
    for (const name of ['title', 'markdown']) field(name).value = '';
    field('updated').value = today();
    autoId = autoNumber = true;
    refreshIdentity();
    renderPreview();
    field('title').focus();
  }

  async function watchPages(source, sequence) {
    for (let check = 0; check < 24 && sequence === watchSequence; check++) {
      try {
        if (await onPublicPages(source) && sequence === watchSequence) {
          showStatus('Đã đăng. Tập hiện có trên website.', true);
          addLink('Mở tập truyện', episodeUrl(source.episode.id));
          return;
        }
      } catch { /* Pages may still be deploying. */ }
      if (sequence === watchSequence) await new Promise(resolve => setTimeout(resolve, 5000));
    }
    if (sequence === watchSequence) {
      showStatus('Tập đã lưu lên GitHub. Trang công khai chưa xác nhận được bản mới.', true);
      const check = document.createElement('button');
      check.type = 'button';
      check.className = 'button';
      check.textContent = 'Kiểm tra lại';
      check.onclick = () => {
        check.remove();
        showStatus('Đang kiểm tra bản công khai…', true);
        void watchPages(source, sequence);
      };
      uploadLinks.append(check);
    }
  }

  async function upload(source) {
    publishing = true;
    const sequence = ++watchSequence;
    const controls = [...form.elements].filter(control => !control.disabled);
    for (const control of controls) control.disabled = true;
    disconnect.disabled = true;
    uploadLinks.hidden = true;
    uploadLinks.replaceChildren();
    showStatus('Đang lưu tập và cập nhật mục lục trên GitHub…');
    try {
      const result = await client.publish(source);
      base = result.catalog;
      showStatus('Đã lưu lên GitHub. Đang đợi GitHub Pages cập nhật…', true);
      addLink('Xem commit', github + '/commit/' + result.sha);
      addLink('Tiến trình deploy', github + '/actions');
      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'button';
      next.textContent = 'Soạn tập tiếp';
      next.onclick = () => { next.remove(); nextEpisode(); };
      uploadLinks.append(next);
      uploadLinks.hidden = false;
      void watchPages(source, sequence);
    } catch (error) {
      showStatus(error.message);
      if (error.status === 401) {
        client = null;
        sessionToken('');
        showConnection();
        connection.open = true;
      }
    } finally {
      publishing = false;
      for (const control of controls) control.disabled = false;
      disconnect.disabled = false;
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (publishing) return;
    try {
      const values = Object.fromEntries(new FormData(form));
      const source = prepareEpisode({...values, number: Number(values.number), id: values.id.trim()});
      const action = event.submitter?.value ?? 'upload';
      if (action === 'markdown') {
        download(source.episode.id + '.md', source.markdown, 'text/markdown;charset=utf-8');
        showStatus('Đã tạo tệp Markdown.', true);
      } else if (action === 'json') {
        const output = appendEpisode(manualCatalog ?? base.data, source);
        download('chapters.json', JSON.stringify(output, null, 2) + '\n', 'application/json;charset=utf-8');
        showStatus('Đã tạo chapters.json.', true);
      } else if (source.episode.status === 'draft') {
        showStatus('Hãy chọn Đã xuất bản trước khi Upload.');
      } else if (connectionBusy) {
        showStatus('Đang xác nhận kết nối GitHub. Hãy đợi một lát.');
      } else if (!client) {
        connection.open = true;
        tokenInput.focus();
        showStatus('Kết nối GitHub để đăng tập. Nội dung bạn vừa nhập vẫn ở đây.');
      } else {
        void upload(source);
      }
    } catch (error) {
      showStatus(error.message);
    }
  });

  field('updated').value = today();
  renderGroups();
} catch (error) {
  showError(error, './');
}
