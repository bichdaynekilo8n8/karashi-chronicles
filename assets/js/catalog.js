import {storyPage} from './series-links.js';
import {episodeUrl, inOrder, isPublished, loadCatalog, loadNovel, normalize, readingState, two, seriesPage, currentSeries} from './model.js?v=definitive-1';
import {esc, icon, main, showError, latest, episodeList, groupName} from './ui.js?v=definitive-1';

const params = new URLSearchParams(location.search);
const batchSize = 40;
const match = (words, value) => words.every(word => value.includes(word));
const sourceTerms = arc => (Array.isArray(arc?.sourceArcs) ? arc.sourceArcs : []).map(n => ' ARC ' + String(n).padStart(3, '0') + ' ARC ' + n).join('');

function resultList(results) {
  return `<ul class="result-list">${results.map(item => `
    <li><a href="${item.href}">
      <span><strong>${esc(item.title)}</strong><small>${esc(item.label)}</small></span>${icon('chevron')}
    </a></li>`).join('')}</ul>`;
}

try {
  const [catalog, novel] = await Promise.all([loadCatalog(), loadNovel()]);
  document.title = 'Mục lục · ' + novel.title;
  const read = readingState();
  const published = [...catalog.main, ...catalog.extras].filter(isPublished);
  const availableByArc = new Map();
  for (const episode of catalog.main.filter(isPublished)) {
    const episodes = availableByArc.get(episode.arc.id) ?? [];
    episodes.push(episode);
    availableByArc.set(episode.arc.id, episodes);
  }
  const summaries = [
    ...catalog.parts.flatMap(part => [
      {title: part.title, label: 'Phần ' + part.roman, href: '#' + part.id},
      ...inOrder(part.arcs).map(arc => ({
        title: arc.title, label: 'Phần ' + part.roman + ' · ARC ' + two(arc.number), sources: sourceTerms(arc), href: '#' + arc.id
      }))
    ]),
    ...catalog.groups.map(group => ({title: group.title, label: 'Nhóm ngoại truyện', href: seriesPage('extras.html', currentSeries, {}, group.id)}))
  ].map(item => ({...item, search: normalize(item.title + ' ' + item.label + (item.sources ?? ''))}));
  const searchEpisodes = published.map(episode => ({
    episode, search: normalize(episode.title + ' Tập ' + episode.number + ' ' + groupName(episode) + ' ' +
      (episode.part ? 'Phần ' + episode.part.roman + ' ' + episode.part.title + ' ARC ' + two(episode.arc.number) + sourceTerms(episode.arc) : 'Ngoại truyện'))
  }));

  main.innerHTML = `<section class="shell page-section">
    <nav class="actions story-breadcrumbs" aria-label="Điều hướng truyện">
      <a class="text-link" href="${storyPage()}">Trang truyện</a><a class="text-link" href="${seriesPage('extras.html')}">Ngoại truyện</a>
    </nav><div class="page-intro"><p class="eyebrow">${esc(novel.title)}</p><h1>Mục lục</h1>
      <p class="muted">Khám phá bộ truyện theo phần, ARC và tập.</p></div>
    <div class="catalog-controls">
      <label class="search-field">${icon('search')}<span class="sr-only">Tìm phần, ARC, tập hoặc ngoại truyện</span>
        <input type="search" id="query" placeholder="Tìm phần, ARC, tập hoặc ngoại truyện" autocomplete="off"></label>
      <label class="select-field"><span>Sắp xếp</span><select id="sort">
        <option value="story">Thứ tự truyện</option><option value="recent">Mới cập nhật</option>
      </select></label>
      <label class="select-field"><span>Tiến độ</span><select id="reading-filter">
        <option value="all">Tất cả</option><option value="active">Đang đọc</option>
        <option value="finished">Đã đọc</option><option value="bookmarked">Đã đánh dấu</option>
      </select></label>
    </div>
    <div id="found" class="result-count" aria-live="polite"></div>
    <div id="catalog-results"></div>
  </section>`;

  const query = document.querySelector('#query');
  const sort = document.querySelector('#sort');
  const filter = document.querySelector('#reading-filter');
  const found = document.querySelector('#found');
  const result = document.querySelector('#catalog-results');
  query.value = params.get('q') ?? '';
  if (params.get('view') === 'bookmarked') filter.value = 'bookmarked';
  let limit = batchSize;
  let activeTarget = location.hash.slice(1);

  const allowEpisode = episode => {
    const state = read.episodes?.[episode.id];
    if (filter.value === 'finished') return Boolean(state?.completed);
    if (filter.value === 'active') return !state?.completed && (read.last === episode.id || Boolean(state?.position));
    if (filter.value === 'bookmarked') return Boolean(state?.bookmark);
    return true;
  };

  function renderTree() {
    found.textContent = '';
    result.innerHTML = catalog.parts.map((part, index) => `
      <details class="part-detail" id="${part.id}"${index === 0 ? ' open' : ''}>
        <summary><span class="part-numeral">${esc(part.roman)}</span>
          <span><strong>${esc(part.title)}</strong><small>${esc(part.summary)}</small></span>
          <span class="part-total">${part.arcs.length} ARC</span>${icon('chevron')}
        </summary>
        <div class="arc-stack">${inOrder(part.arcs).map(arc => {
          const count = availableByArc.get(arc.id)?.length ?? 0;
          return `<details class="arc-detail" id="${arc.id}">
            <summary><span class="arc-number">ARC ${two(arc.number)}</span>
              <strong>${esc(arc.title)}</strong><span class="part-total">${count} tập</span>${icon('chevron')}</summary>
            <div class="arc-content">
              ${arc.theme ? `<p class="text-accent">${esc(arc.theme)}</p>` : ''}
              ${arc.summary ? `<p>${esc(arc.summary)}</p>` : ''}
              <div data-episode-list></div>
            </div>
          </details>`;
        }).join('')}</div>
      </details>`).join('') || '<p class="empty-state">Mục lục chưa có phần truyện.</p>';

    result.querySelectorAll('.arc-detail').forEach(arc => {
      arc.addEventListener('toggle', () => {
        if (!arc.open) return;
        const slot = arc.querySelector('[data-episode-list]');
        if (slot.childElementCount) return;
        const entries = availableByArc.get(arc.id) ?? [];
        slot.innerHTML = entries.length ? episodeList(entries, read)
          : '<p class="muted">ARC này chưa có tập đã xuất bản.</p>';
      });
    });
  }

  function render() {
    const words = normalize(query.value).split(/\s+/).filter(Boolean);
    if (!words.length && sort.value === 'story' && filter.value === 'all') {
      renderTree();
      return;
    }

    const titles = words.length && filter.value === 'all' ? summaries.filter(item => match(words, item.search)) : [];
    const matching = searchEpisodes.filter(item =>
      (words.length || filter.value === 'bookmarked' || item.episode.kind === 'main') &&
      match(words, item.search) && allowEpisode(item.episode))
      .map(item => item.episode);
    const episodes = sort.value === 'recent' ? latest(matching) : matching;
    const combined = titles.length + episodes.length;
    found.textContent = combined + ' kết quả';
    result.innerHTML = combined ? `
      ${titles.length ? resultList(titles.slice(0, limit)) : ''}
      ${episodes.length && limit > titles.length ? episodeList(episodes.slice(0, limit - titles.length), read, true) : ''}
      ${combined > limit ? '<button type="button" class="button more" id="more-results">Xem thêm kết quả</button>' : ''}
      ` : '<p class="empty-state">Không tìm thấy kết quả phù hợp.</p>';
    result.querySelector('#more-results')?.addEventListener('click', () => {
      const firstNew = limit;
      limit += batchSize;
      render();
      result.querySelectorAll('li a')[firstNew]?.focus();
    });
  }

  function revealHash() {
    if (!activeTarget) return;
    const episode = catalog.byId.get(activeTarget.replace(/^entry-/, ''));
    const item = document.getElementById(episode?.arc?.id ?? activeTarget);
    if (!item) return;
    const details = item.closest('details');
    if (details) details.open = true;
    const parent = details?.parentElement.closest('details');
    if (parent) parent.open = true;
    const sought = episode ? document.getElementById('entry-' + episode.id) : item;
    if (sought) requestAnimationFrame(() => sought.scrollIntoView({block: 'start'}));
    else setTimeout(() => (document.getElementById('entry-' + episode.id) ?? item).scrollIntoView(), 50);
  }

  let timer;
  const update = () => { limit = batchSize; render(); };
  query.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(update, 110);
  });
  sort.addEventListener('change', update);
  filter.addEventListener('change', update);
  result.addEventListener('click', event => {
    const link = event.target.closest('.result-list a[href^="#"]');
    if (!link) return;
    event.preventDefault();
    query.value = '';
    sort.value = 'story';
    filter.value = 'all';
    activeTarget = link.hash.slice(1);
    history.pushState(null, '', link.hash);
    update();
    revealHash();
  });
  window.addEventListener('hashchange', () => {
    activeTarget = location.hash.slice(1);
    revealHash();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      Object.assign(read, readingState());
      update();
      revealHash();
    }
  });
  render();
  revealHash();
  if (params.has('search')) query.focus();
} catch (error) {
  showError(error, 'library.html');
}
