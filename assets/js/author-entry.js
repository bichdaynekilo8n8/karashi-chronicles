import {loadSeriesIndex, loadNovel, imageFile} from './model.js?v=reading-batch-1';
import {main, esc, showError, icon} from './ui.js?v=reading-batch-1';
import {authorPage, storyPage} from './series-links.js';

const query = new URLSearchParams(location.search);
if (query.has('series') || query.has('create') || query.has('edit')) {
  await import('./author.js?v=content-delete-1');
} else try {
  const {series} = await loadSeriesIndex();
  const books = await Promise.all(series.map(async book => {
    try {
      return {...await loadNovel(book.id), ...book};
    } catch {
      return {...book, title: book.id};
    }
  }));
  books.sort((a, b) => a.title.localeCompare(b.title, 'vi'));
  main.innerHTML = `<section class="shell page-section">
    <header class="manager-intro">
      <div class="page-intro"><h1>Quản lý truyện</h1><p class="muted">Chọn truyện để đăng tập, sửa mục lục hoặc cập nhật thông tin.</p></div>
      <a class="button primary" href="author.html?create=1">Tạo truyện UV</a>
    </header>
    <ul class="manager-library">${books.map(book => {
      const cover = imageFile(book.cover);
      return `<li>
        <span class="manager-cover">${cover ? `<img src="${esc(cover.href)}" alt="" width="48" height="64" loading="lazy">` : icon('book')}</span>
        <div><p class="eyebrow">${esc(book.source)}</p><h2>${esc(book.title)}</h2></div>
        <div class="actions"><a class="button" href="${storyPage(book.id)}">Xem truyện</a>
          <a class="button primary" href="${authorPage(book.id)}" aria-label="Quản lý ${esc(book.title)}">Quản lý</a></div>
      </li>`;
    }).join('')}</ul>
  </section>`;
} catch (error) {
  showError(error, './');
}
