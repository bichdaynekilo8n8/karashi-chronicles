import {loadCatalog, loadNovel, imageFile, episodeUrl, readingState, isPublished, inOrder, two, seriesPage, currentSeries, savedSeries, toggleSavedSeries} from './model.js?v=reading-batch-1';
import {authorPage} from './series-links.js';
import {main, esc, icon, showError, latest, episodeList} from './ui.js?v=reading-batch-1';

try {
  const [novel, catalog] = await Promise.all([loadNovel(), loadCatalog()]);
  const reading = readingState();
  const mainEpisodes = catalog.main.filter(isPublished);
  const extraEpisodes = catalog.extras.filter(isPublished);
  const first = mainEpisodes[0] ?? catalog.examples[0];
  const candidate = catalog.byId.get(reading.last);
  const resume = candidate && (candidate.status === 'sample' || isPublished(candidate)) ? candidate : null;
  const arcCount = catalog.parts.reduce((sum, part) => sum + part.arcs.length, 0);
  const updates = latest([...mainEpisodes, ...extraEpisodes]).slice(0, 4);
  document.title = novel.title + ' · ' + novel.subtitle;
  const heroCover = imageFile(novel.heroCover);
  const cover = heroCover ?? imageFile(novel.cover);
  const banner = imageFile(novel.banner);

  main.innerHTML = `
    <section class="hero${novel.bannerLayout === 'portrait-left' ? ' hero--portrait-left' : novel.bannerLayout === 'full' ? ' hero--full-art' : ''}" aria-labelledby="novel-title">
      <div class="hero-picture" aria-hidden="true"></div>
      <div class="shell hero-inner">
        <div class="hero-copy">
          <p class="eyebrow">${esc(novel.format)}</p>
          <h1 id="novel-title">${esc(novel.title)}</h1>
          <p class="hero-subtitle">${esc(novel.subtitle)}</p>
          <p class="hero-description">${esc(novel.description)}</p>
          <div class="hero-meta"><span>${esc(novel.author)}</span><span class="status"><i></i>${esc(novel.status)}</span></div>
          <ul class="genres" aria-label="Thể loại">${novel.genres.map(genre => '<li>' + esc(genre) + '</li>').join('')}</ul>
          <div class="actions hero-actions">
            ${first ? `<a class="button primary" href="${episodeUrl(first.id)}">${icon('book')} ${first.status === 'sample' ? 'Đọc bản mẫu' : 'Bắt đầu đọc'}</a>` : ''}
            ${resume ? `<a class="button hero-secondary" href="${episodeUrl(resume.id)}">${icon('clock')} Tiếp tục đọc</a>` :
            `<a class="button hero-secondary" href="${seriesPage('catalog.html')}">Xem mục lục ${icon('right')}</a>`}
            <button class="button hero-secondary" id="save-series" type="button"></button>
          </div>
          <div class="actions story-links"><a class="text-link" href="./">Về thư viện</a>
            <a class="text-link" href="${authorPage()}">Quản lý truyện</a></div>
        </div>
        <div class="cover${heroCover ? ' cover--wide' : ''}${cover ? '' : ' cover-empty'}">
          ${cover ? `<img src="${esc(cover.href)}" alt="${esc(heroCover ? novel.heroCoverAlt || novel.coverAlt : novel.coverAlt)}"
            width="${heroCover ? 1280 : 480}" height="${heroCover ? 720 : 640}" fetchpriority="high">` : icon('book')}
          <div class="cover-title" aria-hidden="true"><span>${esc(novel.title)}</span><small>${esc(novel.author)}</small></div>
        </div>
        <dl class="hero-stats">
          <div><dt>Phần truyện</dt><dd>${catalog.parts.length}</dd></div>
          <div><dt>ARC</dt><dd>${arcCount}</dd></div>
          <div><dt>Tập đã xuất bản</dt><dd>${mainEpisodes.length + extraEpisodes.length}</dd></div>
        </dl>
      </div>
    </section>
    <section class="shell home-library" aria-labelledby="contents-title">
      <div>
        <div class="section-heading">
          <h2 id="contents-title">Các phần truyện</h2>
          <a class="text-link" href="${seriesPage('catalog.html')}">Mục lục đầy đủ ${icon('right')}</a>
        </div>
        <div class="part-list">${catalog.parts.map(part => `
          <details class="home-part">
            <summary class="part-link">
              <span class="part-numeral">${esc(part.roman)}</span>
              <span class="part-description"><strong>${esc(part.title)}</strong><small>${esc(part.summary)}</small></span>
              <span class="part-total">${part.arcs.length} ARC</span>${icon('chevron')}
            </summary>
            <ul class="home-arc-list">${inOrder(part.arcs).map(arc => `
              <li><a href="${seriesPage('catalog.html', currentSeries, {}, arc.id)}"><span class="arc-number">ARC ${two(arc.number)}</span>${esc(arc.title)}</a></li>`).join('')}</ul>
          </details>`).join('')}</div>
      </div>
      <aside class="home-aside">
        <section aria-labelledby="latest-title">
          <h2 id="latest-title">${icon('clock')} Mới cập nhật</h2>
          ${updates.length ? episodeList(updates, reading, true) :
          `<p class="muted">Các tập đã xuất bản sẽ xuất hiện tại đây.</p>`}
        </section>
        <section aria-labelledby="extras-title">
          <h2 id="extras-title">${icon('book')} Ngoại truyện</h2>
          <p class="muted">${catalog.groups.map(group => esc(group.title)).join(' · ')}</p>
          <a class="text-link" href="${seriesPage('extras.html')}">Xem ngoại truyện ${icon('right')}</a>
        </section>
      </aside>
    </section>`;
  if (banner) main.querySelector('.hero-picture').style.backgroundImage = 'url("' + banner.href + '")';
  const button = document.querySelector('#save-series');
  const mark = selected => {
    button.setAttribute('aria-pressed', selected);
    button.innerHTML = icon('bookmark') + (selected ? ' Đã lưu vào tủ' : ' Lưu vào tủ');
  };
  mark(savedSeries().includes(currentSeries));
  button.addEventListener('click', () => {
    const selected = toggleSavedSeries(currentSeries);
    if (selected === null) {
      button.textContent = 'Trình duyệt chưa lưu được';
      return;
    }
    mark(selected);
  });
} catch (error) {
  showError(error);
}
