import {formatDate, newestFirst, settings, saveState, two, episodeUrl, seriesPage} from './model.js?v=reading-batch-1';

const icons = {
  print: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6zM6 12h.01"/>',
  book: '<path d="M4 19V5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1 0-4h14M8 7h8m-8 4h6"/>',
  moon: '<path d="M20.9 13.4A9 9 0 0 1 10.6 3a9 9 0 1 0 10.3 10.4Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>',
  right: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  left: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  up: '<path d="M12 20V4m-6 6 6-6 6 6"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  focus: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  type: '<path d="M3 17 8 5l5 12M4.5 13h7M16 10a3 3 0 0 1 5 2v5m0-4a3 3 0 1 0 0 3"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  pencil: '<path d="m15 5 4 4M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.1M4 12h.1M4 18h.1"/>'
};
export const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';

const escapes = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
export const esc = value => String(value ?? '').replace(/[&<>"']/g, character => escapes[character]);
export const main = document.querySelector('#main');
export const page = document.body.dataset.page;
const brand = '<img src="assets/mark.svg" width="34" height="34" alt=""><span>Truyện <span class="brand-secondary">UV</span></span>';
const shelf = new URLSearchParams(location.search).get('view') === 'saved';
const links = [
  ['./', 'Thư viện', page === 'library' && !shelf],
  ['library.html?view=saved', 'Tủ truyện', page === 'library' && shelf],
  ['author.html', 'Quản lý truyện', page === 'author']
];

document.querySelector('#site-header').innerHTML = `
  <div class="shell header-inner">
    <a class="brand" href="./" aria-label="Thư viện Truyện UV · Trang chủ">${brand}</a>
    <nav class="primary-nav" aria-label="Điều hướng chính">
      ${links.map(([href, title, active]) => `<a href="${href}"${active ? ' aria-current="page"' : ''}>${title}</a>`).join('')}
    </nav>
    <div class="header-actions">
      <a class="icon-button header-search" href="library.html?search=1" aria-label="Tìm kiếm" title="Tìm kiếm">${icon('search')}</a>
      <details class="settings-menu theme-menu">
        <summary class="icon-button" aria-label="Giao diện" title="Giao diện" id="theme-trigger">${icon('moon')}</summary>
        <fieldset class="menu-panel theme-panel">
          <legend class="sr-only">Màu giao diện</legend>
          <label><input type="radio" name="site-theme" value="dark"> Tối</label>
          <label><input type="radio" name="site-theme" value="light"> Sáng</label>
          <label><input type="radio" name="site-theme" value="sepia"> Sepia</label>
        </fieldset>
      </details>
    </div>
  </div>`;

document.querySelector('#site-footer').innerHTML = `
  <div class="shell footer-inner">
    <div><a class="brand" href="./">${brand}</a><p id="footer-note">Thư viện truyện cá nhân lấy cảm hứng từ các bộ anime.</p></div>
    <nav aria-label="Điều hướng chân trang">
      <a href="./">Thư viện</a><a href="library.html?view=saved">Tủ truyện</a>
      <a href="author.html">${icon('pencil')} Quản lý truyện</a>
    </nav>
  </div>`;

const themeMenu = document.querySelector('.theme-menu');
const activeTheme = document.documentElement.dataset.theme;
themeMenu.querySelector('input[value="' + activeTheme + '"]').checked = true;
const themeTrigger = document.querySelector('#theme-trigger');
if (activeTheme === 'light') themeTrigger.innerHTML = icon('sun');
themeMenu.addEventListener('change', event => {
  const theme = event.target.value;
  document.documentElement.dataset.theme = theme;
  themeTrigger.innerHTML = icon(theme === 'light' ? 'sun' : 'moon');
  saveState('settings', {...settings(), theme});
  themeMenu.open = false;
  themeTrigger.focus({preventScroll: true});
});
window.addEventListener('pointerdown', event => {
  if (!themeMenu.contains(event.target)) themeMenu.open = false;
});
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && themeMenu.open) {
    themeMenu.open = false;
    themeTrigger.focus({preventScroll: true});
    event.preventDefault();
  }
});

export function showError(error, back = seriesPage('catalog.html')) {
  main.innerHTML = `<section class="shell page-section error-state">
    <p class="eyebrow">Thư viện Truyện UV</p><h1>Không thể mở trang</h1>
    <p class="muted" role="alert">${esc(error.message)}</p>
    <div class="actions"><a class="button primary" href="${back}">Quay lại</a>
    <button class="button" id="retry">Thử lại</button></div></section>`;
  document.querySelector('#retry').onclick = () => location.reload();
}

export const groupName = episode => episode.arc?.title ?? episode.group?.title ?? 'Bản mẫu Markdown';
export const isNew = episode => {
  const difference = Date.now() - Date.parse(episode.updated);
  return episode.status === 'published' && difference >= -86400000 && difference < 14 * 86400000;
};
export function episodeRow(episode, reading, context = false) {
  const state = reading.episodes?.[episode.id];
  const progress = state?.completed ? 'Đã đọc' : reading.last === episode.id || state?.position ? 'Đang đọc' : '';
  return `<li class="episode-row" id="entry-${episode.id}">
    <a href="${episodeUrl(episode.id)}">
      <span class="episode-number">${two(episode.number)}</span>
      <span class="episode-title"><strong>${esc(episode.title)}</strong>
        ${context ? `<small>${esc(groupName(episode))}</small>` : ''}
      </span>
      <span class="episode-meta">
        ${isNew(episode) ? '<span class="text-accent">Mới cập nhật</span>' : ''}
        ${state?.bookmark ? `<span class="row-bookmark" title="Đã đánh dấu">${icon('bookmark')}<span class="sr-only">Đã đánh dấu</span></span>` : ''}
        ${progress ? `<span>${progress}</span>` : ''}
        <time datetime="${episode.updated}">${formatDate(episode.updated)}</time>
      </span>
      ${icon('chevron')}
    </a></li>`;
}
export const episodeList = (entries, reading, context = false) =>
  `<ul class="episode-list">${entries.map(episode => episodeRow(episode, reading, context)).join('')}</ul>`;
export const latest = entries => [...entries].sort(newestFirst);
