import {loadSeriesIndex, loadNovel, imageFile, normalize, episodeUrl,
  validId, readingState, savedSeries, toggleSavedSeries, loadCatalog, publicationTime, two} from './model.js?v=reading-batch-1';
import {main, esc, icon, showError} from './ui.js?v=reading-batch-1';
import {storyPage} from './series-links.js';
import {newestEpisodes, readingGuide} from './reading-guide.js?v=reading-batch-1';

const param = new URLSearchParams(location.search);
const publicationDate = new Intl.DateTimeFormat('vi-VN', {dateStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh'});
const story = param.get('series');
if (story && document.body.dataset.page === 'library' && !location.pathname.endsWith('/library.html')) {
  // Previous introductions used the home URL with a series query.
  document.body.dataset.page = 'story';
  await import('./home.js?v=reading-batch-1');
} else try {
  const {series} = await loadSeriesIndex();
  const loaded = await Promise.allSettled(series.map(async item => ({...await loadNovel(item.id), ...item})));
  const books = loaded.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
  const sources = [...new Set(books.map(book => book.source))].sort((a, b) => a.localeCompare(b, 'vi'));
  const catalogs = new Map();
  let pendingCatalogs = books.length > 0;
  let catalogErrors = 0;
  main.innerHTML = `<section class="shell page-section shelf-page">
    <header class="shelf-intro">
      <p class="eyebrow">Jiko Vortex</p>
      <h1 id="shelf-heading">Thư viện Truyện UV</h1>
      <p class="muted">Truyện chữ viết lại từ những thế giới anime.</p>
      <a class="text-link" href="#library-updates">${icon('clock')} Tập mới cập nhật</a>
    </header>
    <section id="continue-shelf" class="shelf-section" aria-labelledby="continue-heading" hidden>
      <h2 id="continue-heading">Đọc tiếp</h2><ul id="continue-list" class="continue-list"></ul>
    </section>
    <div class="catalog-controls shelf-controls" role="search" aria-label="Lọc truyện">
      <label class="search-field">${icon('search')}<span class="sr-only">Tìm theo tên, anime hoặc thể loại</span>
        <input id="shelf-query" type="search" placeholder="Tìm theo tên, anime hoặc thể loại" autocomplete="off"></label>
      <label class="select-field"><span>Anime gốc</span><select id="shelf-source">
        <option value="">Tất cả anime</option>${sources.map(source => `<option>${esc(source)}</option>`).join('')}
      </select></label>
      <label class="select-field"><span>Hiển thị</span><select id="shelf-view">
        <option value="all">Tất cả truyện</option><option value="saved">Đã lưu</option>
        <option value="reading">Có lịch sử đọc</option><option value="completed">Đã hoàn thành</option>
      </select></label>
    </div>
    ${books.length < series.length ? '<p class="muted">Một số truyện chưa tải được. Hãy thử làm mới trang.</p>' : ''}
    <p class="result-count" id="shelf-status" role="status"></p><div class="series-grid" id="series-grid"></div>
    <section id="library-updates" class="shelf-section shelf-updates" aria-labelledby="updates-heading">
      <div class="section-heading"><h2 id="updates-heading">Tập mới cập nhật</h2>
        <label class="updates-filter"><input type="checkbox" id="only-shelf-updates"> Chỉ truyện trong tủ</label></div>
      <div id="latest-list" aria-live="polite"></div>
    </section>
  </section>`;
  const field = id => document.getElementById(id);
  const query = field('shelf-query');
  const source = field('shelf-source');
  const view = field('shelf-view');
  const grid = field('series-grid');
  const status = field('shelf-status');
  const onlySaved = field('only-shelf-updates');
  onlySaved.checked = param.get('view') === 'saved';

  function renderUpdates() {
    const list = field('latest-list');
    const updates = newestEpisodes(books, catalogs, onlySaved.checked ? savedSeries() : null);
    const notice = catalogErrors ? '<p class="muted">Một số mục lục chưa tải được.</p>' : '';
    if (!updates.length) {
      list.innerHTML = notice + `<p class="muted">${pendingCatalogs ? 'Đang tải mục lục…' :
        onlySaved.checked ? 'Chưa có tập xuất bản từ các truyện trong tủ.' : 'Chưa có tập xuất bản.'}</p>`;
      return;
    }
    list.innerHTML = notice + `<ol class="shelf-update-list">${updates.map(({book, episode}) => {
      const date = publicationTime(episode);
      const group = episode.arc ? 'ARC ' + two(episode.arc.number) + ' · ' + episode.arc.title : episode.group.title;
      return `<li><div><p class="muted">${esc(book.title)} · ${esc(group)}</p>
        <a href="${episodeUrl(episode.id, book.id)}">Tập ${two(episode.number)} · ${esc(episode.title)}</a></div>
        <time datetime="${date}">${publicationDate.format(new Date(date))}</time></li>`;
    }).join('')}</ol>`;
  }

  function renderContinue() {
    const entries = books.map(book => ({book, guide: readingGuide(catalogs.get(book.id), readingState(book.id))}))
      .filter(({guide}) => guide && guide.percent < 100)
      .sort((a, b) => b.guide.lastOpenedAt - a.guide.lastOpenedAt).slice(0, 4);
    field('continue-shelf').hidden = !entries.length || !['all', 'reading'].includes(view.value) ||
      !!query.value.trim() || !!source.value;
    field('continue-list').innerHTML = entries.map(({book, guide}) => `<li><a href="${episodeUrl(guide.resume.id, book.id)}">
      <strong>${esc(book.title)}</strong><span>Tập ${two(guide.resume.number)} · ${esc(guide.resume.title)}</span>
      <progress max="100" value="${guide.percent}" aria-label="Tiến độ ${esc(guide.resume.title)}"></progress>
      <small>${guide.next ? 'Tập tiếp theo' : guide.percent + '% đã đọc'}</small></a></li>`).join('');
  }
  query.value = param.get('q') ?? '';
  if (['saved', 'reading', 'completed'].includes(param.get('view'))) view.value = param.get('view');

  function render() {
    const terms = normalize(query.value).split(/\s+/).filter(Boolean);
    const saved = savedSeries();
    const matching = books.map(book => {
      const state = readingState(book.id);
      return {...book, last: state.last, guide: readingGuide(catalogs.get(book.id), state)};
    })
      .filter(book => {
        if (source.value && source.value !== book.source) return false;
        if (view.value === 'saved' && !saved.includes(book.id)) return false;
        if (view.value === 'reading' && !(book.guide || (pendingCatalogs && validId(book.last)))) return false;
        if (view.value === 'completed' && book.status !== 'Hoàn thành') return false;
        const searchable = normalize([book.title, book.author, book.source, ...book.genres].join(' '));
        return terms.every(term => searchable.includes(term));
      })
      .sort((a, b) => a.title.localeCompare(b.title, 'vi'));
    const inSavedView = view.value === 'saved';
    field('shelf-heading').textContent = inSavedView ? 'Tủ truyện' : 'Thư viện Truyện UV';
    status.textContent = matching.length + ' truyện';
    grid.innerHTML = matching.map(book => {
      const intro = storyPage(book.id);
      const cover = imageFile(book.cover);
      const banner = imageFile(book.banner);
      const inShelf = saved.includes(book.id);
      return `<article class="series-card">
        <a class="series-visual" href="${intro}" aria-label="Mở ${esc(book.title)}">
          ${banner ? `<img class="series-banner" src="${esc(banner.href)}" alt="" loading="lazy">` : ''}
          <span class="series-art">${cover ? `<img src="${esc(cover.href)}" alt="" loading="lazy" width="98" height="131">` : icon('book')}</span>
        </a>
        <div class="series-copy">
          <p class="eyebrow">${esc(book.source)}</p><h2><a href="${intro}">${esc(book.title)}</a></h2>
          <p class="muted series-description">${esc(book.description)}</p>
          ${book.genres.length ? `<ul class="genres" aria-label="Thể loại">${book.genres.map(genre => `<li>${esc(genre)}</li>`).join('')}</ul>` : ''}
          <div class="series-statuses"><p class="status"><i></i>${esc(book.status)}</p>
            ${inShelf && book.guide?.hasNew ? '<span class="new-episode-badge">Có tập mới</span>' : ''}</div>
          <div class="actions">
            ${book.guide ? `<a class="button primary" href="${episodeUrl(book.guide.resume.id, book.id)}">${icon('clock')} ${book.guide.percent === 100 ? 'Đọc lại' : 'Đọc tiếp'}</a>` :
              `<a class="button primary" href="${intro}">Xem truyện</a>`}
            <button type="button" class="button" data-save="${book.id}" aria-label="Lưu vào tủ · ${esc(book.title)}" aria-pressed="${inShelf}">${icon('bookmark')} ${inShelf ? 'Đã lưu' : 'Lưu vào tủ'}</button>
          </div>
        </div>
      </article>`;
    }).join('');
    if (!matching.length) grid.innerHTML = `<p class="muted">${inSavedView && !saved.length ? 'Tủ truyện đang trống. Bạn có thể lưu truyện từ thư viện.' : 'Không có truyện phù hợp.'}</p>`;
    renderContinue();
  }

  query.addEventListener('input', render);
  source.addEventListener('change', render);
  view.addEventListener('change', () => {
    onlySaved.checked = view.value === 'saved';
    render();
    renderUpdates();
  });
  onlySaved.addEventListener('change', renderUpdates);
  grid.addEventListener('click', event => {
    const button = event.target.closest('[data-save]');
    if (!button) return;
    const id = button.dataset.save;
    if (toggleSavedSeries(id) === null) status.textContent = 'Trình duyệt chưa lưu được tủ truyện.';
    else {
      render();
      renderUpdates();
      (grid.querySelector(`[data-save="${id}"]`) ?? view).focus();
    }
  });
  window.addEventListener('pageshow', event => { if (event.persisted) { render(); renderUpdates(); } });
  render();
  renderUpdates();
  if (param.has('search')) query.focus();
  await Promise.all(books.map(async book => {
    try { catalogs.set(book.id, await loadCatalog(false, book.id)); }
    catch { catalogErrors++; }
  }));
  pendingCatalogs = false;
  render();
  renderUpdates();
} catch (error) {
  showError(error, './');
}
