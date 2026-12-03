import {storyPage} from './series-links.js';
import {loadCatalog, loadNovel, isPublished, readingState, seriesPage} from './model.js?v=reading-batch-1';
import {esc, icon, main, showError, episodeList} from './ui.js?v=reading-batch-1';

try {
  const [catalog, novel] = await Promise.all([loadCatalog(), loadNovel()]);
  document.title = 'Ngoại truyện · ' + novel.title;
  const read = readingState();
  const published = catalog.extras.filter(isPublished);
  main.innerHTML = `<section class="shell page-section extras-page">
    <nav class="actions story-breadcrumbs" aria-label="Điều hướng truyện">
      <a class="text-link" href="${storyPage()}">Trang truyện</a><a class="text-link" href="${seriesPage('catalog.html')}">Mục lục</a>
    </nav><div class="page-intro"><p class="eyebrow">${esc(novel.title)}</p><h1>Ngoại truyện</h1>
      <p class="muted">Các tập bên lề được sắp xếp theo chủ đề.</p></div>
    <nav class="chips" aria-label="Nhóm ngoại truyện">
      <a href="#all" data-group="all">Tất cả</a>
      ${catalog.groups.map(group => `<a href="#${group.id}" data-group="${group.id}">${esc(group.title)}</a>`).join('')}
    </nav>
    <div id="extra-groups"></div>
  </section>`;
  const target = document.querySelector('#extra-groups');
  const filters = [...document.querySelectorAll('[data-group]')];
  function render() {
    const requested = location.hash.slice(1);
    const group = catalog.groups.find(entry => entry.id === requested);
    for (const control of filters) {
      if (control.dataset.group === (group?.id ?? 'all')) control.setAttribute('aria-current', 'true');
      else control.removeAttribute('aria-current');
    }
    const next = group ? [group] : catalog.groups;
    target.innerHTML = next.map(entry => {
      const list = published.filter(episode => episode.group.id === entry.id);
      return `<section class="extra-group">
        <h2>${icon('book')} ${esc(entry.title)} <small>${list.length} tập</small></h2>
        ${list.length ? episodeList(list, read) : '<p class="muted">Chưa có tập đã xuất bản trong nhóm này.</p>'}
      </section>`;
    }).join('');
  }
  window.addEventListener('hashchange', render);
  window.addEventListener('pageshow', event => {
    if (event.persisted) { Object.assign(read, readingState()); render(); }
  });
  render();
} catch (error) {
  showError(error, 'library.html');
}
