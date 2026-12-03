import {loadSeriesIndex, loadNovel, imageFile, normalize, episodeUrl,
  validId, readingState, savedSeries, toggleSavedSeries} from './model.js?v=uv-library';
import {main, esc, icon, showError} from './ui.js?v=shared-library-1';
import {storyPage} from './series-links.js';

const param = new URLSearchParams(location.search);
const story = param.get('series');
if (story && document.body.dataset.page === 'library' && !location.pathname.endsWith('/library.html')) {
  // Previous introductions used the home URL with a series query.
  document.body.dataset.page = 'story';
  await import('./home.js?v=shared-library-1');
} else try {
  const {series} = await loadSeriesIndex();
  const loaded = await Promise.allSettled(series.map(async item => ({...await loadNovel(item.id), ...item})));
  const books = loaded.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
  const sources = [...new Set(books.map(book => book.source))].sort((a, b) => a.localeCompare(b, 'vi'));
  main.innerHTML = `<section class="shell page-section shelf-page">
    <header class="shelf-intro">
      <p class="eyebrow">Jiko Vortex</p>
      <h1 id="shelf-heading">Thư viện Truyện UV</h1>
      <p class="muted">Truyện chữ viết lại từ những thế giới anime.</p>
    </header>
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
  </section>`;
  const field = id => document.getElementById(id);
  const query = field('shelf-query');
  const source = field('shelf-source');
  const view = field('shelf-view');
  const grid = field('series-grid');
  const status = field('shelf-status');
  query.value = param.get('q') ?? '';
  if (['saved', 'reading', 'completed'].includes(param.get('view'))) view.value = param.get('view');

  function render() {
    const terms = normalize(query.value).split(/\s+/).filter(Boolean);
    const saved = savedSeries();
    const matching = books.map(book => ({...book, last: readingState(book.id).last}))
      .filter(book => {
        if (source.value && source.value !== book.source) return false;
        if (view.value === 'saved' && !saved.includes(book.id)) return false;
        if (view.value === 'reading' && !validId(book.last)) return false;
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
          <p class="status"><i></i>${esc(book.status)}</p>
          <div class="actions">
            ${validId(book.last) ? `<a class="button primary" href="${episodeUrl(book.last, book.id)}">${icon('clock')} Đọc tiếp</a>` : `<a class="button primary" href="${intro}">Xem truyện</a>`}
            <button type="button" class="button" data-save="${book.id}" aria-label="Lưu vào tủ · ${esc(book.title)}" aria-pressed="${inShelf}">${icon('bookmark')} ${inShelf ? 'Đã lưu' : 'Lưu vào tủ'}</button>
          </div>
        </div>
      </article>`;
    }).join('');
    if (!matching.length) grid.innerHTML = `<p class="muted">${inSavedView && !saved.length ? 'Tủ truyện đang trống. Bạn có thể lưu truyện từ thư viện.' : 'Không có truyện phù hợp.'}</p>`;
  }

  query.addEventListener('input', render);
  source.addEventListener('change', render);
  view.addEventListener('change', render);
  grid.addEventListener('click', event => {
    const button = event.target.closest('[data-save]');
    if (!button) return;
    const id = button.dataset.save;
    if (toggleSavedSeries(id) === null) status.textContent = 'Trình duyệt chưa lưu được tủ truyện.';
    else {
      render();
      (grid.querySelector(`[data-save="${id}"]`) ?? view).focus();
    }
  });
  window.addEventListener('pageshow', event => { if (event.persisted) render(); });
  render();
  if (param.has('search')) query.focus();
} catch (error) {
  showError(error, './');
}
