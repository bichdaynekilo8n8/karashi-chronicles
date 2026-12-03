import {episodeUrl, isPublished, normalize, two} from './model.js?v=reading-batch-1';
import {esc, icon} from './ui.js?v=reading-batch-1';

export const chapterPickerDialog = `<dialog id="chapter-picker" class="chapter-picker" aria-labelledby="picker-heading">
  <div class="section-heading"><h2 id="picker-heading">Chọn tập</h2>
    <form method="dialog"><button class="icon-button" aria-label="Đóng danh sách tập">${icon('close')}</button></form></div>
  <label class="search-field">${icon('search')}<span class="sr-only">Tìm theo tập, phần hoặc ARC</span>
    <input type="search" id="picker-query" placeholder="Tìm theo tập, phần hoặc ARC" autocomplete="off" autofocus></label>
  <p class="muted" id="picker-count" role="status"></p>
  <div id="picker-results" class="picker-results"></div>
  <button type="button" id="picker-more" class="button" hidden>Xem thêm tập</button>
</dialog>`;

export function bindChapterPicker(index, currentId) {
  const button = document.querySelector('#open-chapter-picker');
  const dialog = document.querySelector('#chapter-picker');
  const query = document.querySelector('#picker-query');
  const count = document.querySelector('#picker-count');
  const results = document.querySelector('#picker-results');
  const more = document.querySelector('#picker-more');
  const step = 40;
  let limit = step;
  const entries = [...index.main.filter(isPublished), ...index.extras.filter(isPublished), ...index.examples].map(episode => {
    const group = episode.arc ? 'ARC ' + two(episode.arc.number) + ' · ' + episode.arc.title :
      episode.group ? 'Ngoại truyện · ' + episode.group.title : 'Bản mẫu';
    const label = 'Tập ' + two(episode.number) + ' · ' + episode.title;
    return {id: episode.id, group, label, search: normalize(`${label} ${episode.id} ${group} ${episode.part?.title ?? ''}`)};
  });
  const current = entries.find(entry => entry.id === currentId);
  const row = entry => `<li><a href="${episodeUrl(entry.id)}"${entry.id === currentId ? ' aria-current="page"' : ''}>
    <strong>${esc(entry.label)}</strong><small>${esc(entry.group)}</small></a></li>`;

  function render() {
    const terms = normalize(query.value).split(/\s+/).filter(Boolean);
    const matching = entries.filter(entry => terms.every(term => entry.search.includes(term)));
    const pinned = !terms.length && current;
    const shown = pinned ? matching.filter(entry => entry.id !== currentId) : matching;
    count.textContent = matching.length + ' tập';
    results.innerHTML = matching.length ? `<ul>${pinned ? row(current) : ''}${shown.slice(0, limit).map(row).join('')}</ul>` :
      '<p class="muted">Không tìm thấy tập phù hợp.</p>';
    more.hidden = shown.length <= limit;
  }

  button.addEventListener('click', () => {
    query.value = '';
    limit = step;
    render();
    dialog.showModal();
    results.scrollTop = 0;
  });
  query.addEventListener('input', () => {
    limit = step;
    render();
    results.scrollTop = 0;
  });
  more.addEventListener('click', () => {
    const last = results.querySelectorAll('a').length;
    limit += step;
    render();
    results.querySelectorAll('a')[last]?.focus();
  });
  return dialog;
}
