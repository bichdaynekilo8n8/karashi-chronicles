import {loadCatalog, loadEpisode, validId, episodeFile, episodeUrl, readingState, saveReading, settings,
  saveState, isPublished, two, formatDate, seriesPage, currentSeries, loadNovel, imageFile} from './model.js?v=reading-batch-1';
import {esc, icon, main, showError} from './ui.js?v=reading-batch-1';
import {markdownFragment, countWords} from './markdown.js';
import {bindChapterPicker, chapterPickerDialog} from './chapter-picker.js?v=reading-batch-1';

function navLink(episode, direction) {
  if (!episode) return '<span></span>';
  const previous = direction === 'left';
  return `<a class="chapter-neighbor ${previous ? 'previous' : 'next'}" href="${episodeUrl(episode.id)}">
    <span>${previous ? icon('left') : ''} ${previous ? 'Tập trước' : 'Tập tiếp theo'} ${previous ? '' : icon('right')}</span>
    <strong>${esc(episode.title)}</strong>
  </a>`;
}

try {
  const ids = new URLSearchParams(location.search).getAll('id');
  const requested = ids[0];
  if (ids.length !== 1 || !validId(requested)) throw new Error('Đường dẫn tập không hợp lệ. Hãy chọn một tập từ mục lục.');
  const [firstCatalog, novel] = await Promise.all([loadCatalog(), loadNovel()]);
  let index = firstCatalog;
  if (!index.byId.has(requested) || index.byId.get(requested).status === 'draft') {
    index = await loadCatalog(true);
  }
  let episode = index.byId.get(requested);
  if (!episode) {
    const ordinal = /^arc-(\d+)-tap-(\d+)$/.exec(requested);
    if (ordinal) {
      const matchingArcs = index.parts.flatMap(part => part.arcs).filter(arc => arc.number === Number(ordinal[1]));
      if (matchingArcs.length === 1) {
        episode = index.main.find(entry => entry.arc.id === matchingArcs[0].id && entry.number === Number(ordinal[2]));
      }
    }
  }
  if (!episode || episode.status === 'draft') {
    throw new Error('Tập này chưa có trên website hoặc chưa xuất bản. Bạn có thể thử lại sau khi trang cập nhật.');
  }
  const id = episode.id;
  if (id !== requested) history.replaceState(null, '', episodeUrl(id));
  const series = episode.kind === 'main' ? index.main.filter(isPublished) :
    episode.kind === 'extra' ? index.extras.filter(item => item.group.id === episode.group.id && isPublished(item)) :
    index.examples;
  const slot = series.findIndex(entry => entry.id === id);
  const previous = series[slot - 1];
  const next = series[slot + 1];
  const back = episode.group ? seriesPage('extras.html', currentSeries, {}, episode.group.id) :
    seriesPage('catalog.html', currentSeries, {}, episode.arc ? 'entry-' + episode.id : '');
  const markdown = await loadEpisode(episode).catch(() => loadEpisode(episode, true));
  if (!markdown.trim()) throw new Error('Tệp Markdown của tập này đang trống.');
  const fragment = markdownFragment(markdown, episodeFile(episode.file));
  if (!fragment.childElementCount && !fragment.textContent.trim()) throw new Error('Tập này chưa có nội dung để hiển thị.');
  const words = countWords(fragment);
  const minutes = Math.max(1, Math.ceil(words / 220));
  const numberFormat = new Intl.NumberFormat('vi');
  const context = episode.part ? 'Phần ' + episode.part.roman + ' · ' + episode.part.title :
    episode.group ? 'Ngoại truyện · ' + episode.group.title : 'Trình đọc';
  const eyebrow = episode.arc ? 'ARC ' + two(episode.arc.number) + ' · Tập ' + two(episode.number) :
    episode.group ? 'Ngoại truyện · Tập ' + two(episode.number) : 'Bản mẫu Markdown';
  const preferences = settings();
  let state = readingState().episodes?.[id] ?? {};
  let bookmark = state.bookmark;
  let completed = Boolean(state.completed);
  document.title = episode.title + ' · ' + novel.title;
  history.scrollRestoration = 'manual';
  const backdrop = imageFile(novel.readerBackground);
  if (backdrop) {
    document.body.style.setProperty('--reader-art', 'url("' + backdrop.href + '")');
    document.body.classList.add('reader-with-art');
  }

  main.innerHTML = `
    <progress class="reading-progress" id="reading-progress" max="100" value="0" aria-label="Tiến độ đọc"></progress>
    <div class="shell reader-wrap">
      <div class="reader-toolbar">
        <a href="${back}" class="text-link back-link">${icon('left')} ${episode.group ? 'Ngoại truyện' : 'Mục lục'}</a>
        <div class="reader-tools">
          <button class="icon-button" id="open-chapter-picker" aria-haspopup="dialog" aria-label="Chọn tập" title="Chọn tập">${icon('list')}</button>
          <button class="icon-button" id="print-episode" aria-label="In tập hoặc lưu PDF" title="In tập hoặc lưu PDF">${icon('print')}</button>
          <button class="icon-button" id="bookmark" aria-label="Đánh dấu vị trí" title="Đánh dấu vị trí" aria-pressed="false">${icon('bookmark')}</button>
          <button class="icon-button" id="bookmark-jump" aria-label="Về vị trí đã đánh dấu" title="Về vị trí đã đánh dấu" hidden>${icon('clock')}</button>
          <button class="icon-button" id="focus-mode" aria-label="Đọc tập trung" title="Đọc tập trung" aria-pressed="false">${icon('focus')}</button>
          <details class="settings-menu reader-settings"><summary class="icon-button" title="Cài đặt đọc" aria-label="Cài đặt đọc">${icon('type')}</summary>
            <div class="menu-panel">
              <label>Kiểu chữ <select name="font"><option value="serif">Có chân</option><option value="sans">Không chân</option></select></label>
              <label>Cỡ chữ <output data-value="size"></output><input name="size" type="range" min="16" max="30" step="1"></label>
              <label>Giãn dòng <output data-value="line"></output><input name="line" type="range" min="1.35" max="2.4" step="0.05"></label>
              <label>Bề rộng <output data-value="width"></output><input name="width" type="range" min="650" max="950" step="10"></label>
            </div>
          </details>
        </div>
      </div>
      <div class="reader-paper">
        <header class="chapter-head">
          <p class="chapter-context">${esc(context)}</p>
          <p class="eyebrow">${esc(eyebrow)}</p>
          <h1>${esc(episode.title)}</h1>
          ${episode.arc ? `<p class="chapter-arc">${esc(episode.arc.title)}</p>` : ''}
          <div class="chapter-meta"><span>${numberFormat.format(words)} từ</span><span>${icon('clock')} ${minutes} phút đọc</span>
            ${episode.status === 'published' ? `<time datetime="${episode.updated}">${formatDate(episode.updated)}</time>` : ''}
          </div>
        </header>
        <article class="prose" id="story" aria-label="Nội dung tập"></article>
        <footer class="chapter-footer">
          <button id="read-status" class="button" aria-pressed="false">${icon('check')} <span>Đánh dấu đã đọc</span></button>
          <nav class="chapter-nav" aria-label="Điều hướng tập">${navLink(previous, 'left')}${navLink(next, 'right')}</nav>
          <a href="${back}" class="text-link">${icon('list')} Quay về ${episode.group ? 'ngoại truyện' : 'mục lục'}</a>
        </footer>
      </div>
    </div>
    <button id="to-top" class="icon-button to-top" aria-label="Về đầu trang" title="Về đầu trang" hidden>${icon('up')}</button>
    <p class="sr-only" id="reader-notice" role="status"></p>
    ${chapterPickerDialog}
    <dialog id="image-viewer" class="image-viewer" aria-label="Ảnh minh họa">
      <form method="dialog"><button class="icon-button" aria-label="Đóng ảnh">${icon('close')}</button></form>
      <img alt=""><p></p>
    </dialog>`;

  const story = document.querySelector('#story');
  story.append(fragment);
  const chapterPicker = bindChapterPicker(index, id);
  const blocks = [...story.children];
  document.querySelector('#print-episode').addEventListener('click', () => window.print());
  const progressBar = document.querySelector('#reading-progress');
  const topButton = document.querySelector('#to-top');
  const focusButton = document.querySelector('#focus-mode');
  const bookmarkButton = document.querySelector('#bookmark');
  const jumpButton = document.querySelector('#bookmark-jump');
  const readButton = document.querySelector('#read-status');
  const notice = document.querySelector('#reader-notice');
  const settingsMenu = document.querySelector('.reader-settings');
  const viewer = document.querySelector('#image-viewer');
  const unit = {size: ' px', line: '', width: ' px'};

  function applySettings() {
    const font = preferences.font === 'sans' ? 'sans' : 'serif';
    document.body.dataset.readerFont = font;
    settingsMenu.querySelector('select').value = font;
    settingsMenu.querySelectorAll('input').forEach(input => {
      input.value = preferences[input.name];
      document.body.style.setProperty('--reader-' + input.name, input.value + unit[input.name].trim());
      settingsMenu.querySelector('[data-value="' + input.name + '"]').textContent = input.value + unit[input.name];
    });
    document.body.classList.toggle('focus-reading', preferences.focus === true);
    focusButton.setAttribute('aria-pressed', String(preferences.focus === true));
    focusButton.title = preferences.focus ? 'Thoát đọc tập trung (Esc)' : 'Đọc tập trung';
  }

  function showSaved(saved, message) {
    notice.textContent = saved ? message : 'Trình duyệt không lưu được thay đổi.';
  }
  function persistSettings() {
    showSaved(saveState('settings', {...settings(), ...preferences, theme: document.documentElement.dataset.theme}),
      'Đã lưu cài đặt đọc.');
  }
  function displayReadingState() {
    bookmarkButton.setAttribute('aria-pressed', String(Boolean(bookmark)));
    bookmarkButton.setAttribute('aria-label', bookmark ? 'Bỏ đánh dấu' : 'Đánh dấu vị trí');
    bookmarkButton.title = bookmark ? 'Bỏ đánh dấu vị trí' : 'Đánh dấu vị trí';
    jumpButton.hidden = !bookmark;
    readButton.setAttribute('aria-pressed', String(completed));
    readButton.querySelector('span').textContent = completed ? 'Đã đọc' : 'Đánh dấu đã đọc';
  }
  const clamp = (number, min, max) => Math.min(max, Math.max(min, number));
  const smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  const readingLine = () => Math.min(140, innerHeight * 0.2);

  function measure() {
    const enclosing = story.getBoundingClientRect();
    const start = enclosing.top + scrollY - readingLine();
    const end = enclosing.bottom + scrollY - innerHeight * 0.8;
    return {start, distance: Math.max(1, end - start)};
  }
  function getPosition() {
    const {start, distance} = measure();
    const percent = clamp((scrollY - start) / distance, 0, 1);
    if (scrollY < start || !blocks.length) return {percent, block: -1, offset: 0};
    let low = 0;
    let high = blocks.length - 1;
    const line = readingLine();
    while (low < high) {
      const middle = Math.floor((low + high + 1) / 2);
      if (blocks[middle].getBoundingClientRect().top <= line) low = middle;
      else high = middle - 1;
    }
    const rect = blocks[low].getBoundingClientRect();
    return {percent, block: low, offset: clamp((line - rect.top) / Math.max(1, rect.height), 0, 1)};
  }
  function restore(position, behavior = 'instant') {
    if (!position) return;
    let target;
    if (position.block === -1 && !position.percent) target = 0;
    else if (blocks[position.block]) {
      const rect = blocks[position.block].getBoundingClientRect();
      target = rect.top + scrollY + rect.height * clamp(Number(position.offset) || 0, 0, 1) - readingLine();
    } else {
      const {start, distance} = measure();
      target = start + distance * clamp(Number(position.percent) || 0, 0, 1);
    }
    window.scrollTo({top: target, behavior});
    return scrollY;
  }

  let restoreAnchor = state.position;
  let restoredY = 0;
  let frame = 0;
  let saveTimer = 0;
  let moved = false;
  let changed = false;
  let completionEnabled = true;
  function completionPatch(value) {
    return !next && episode.kind !== 'sample' ? {completed: value, caughtUpAt: value ? new Date().toISOString() : null} :
      {completed: value};
  }
  function paint() {
    frame = 0;
    const {start, distance} = measure();
    const percent = clamp((scrollY - start) / distance, 0, 1);
    progressBar.value = Math.round(percent * 100);
    topButton.hidden = scrollY < 540;
    if (completionEnabled && moved && !completed && percent >= 0.995) {
      completed = true;
      displayReadingState();
      saveReading(id, completionPatch(true));
    }
  }
  function storePosition() {
    clearTimeout(saveTimer);
    if (changed) saveReading(id, {position: getPosition()});
    changed = false;
  }
  function changeLayout() {
    const old = getPosition();
    applySettings();
    restore(old);
    persistSettings();
  }

  applySettings();
  displayReadingState();
  saveReading(id, {}, true);
  if (restoreAnchor) {
    measure();
    await document.fonts.ready;
    restoredY = restore(restoreAnchor);
    story.querySelectorAll('img').forEach(img => img.addEventListener('load', () => {
      if (restoreAnchor && img.getBoundingClientRect().top < readingLine()) restoredY = restore(restoreAnchor);
    }, {once: true}));
  }
  paint();
  function userMoved() {
    moved = true;
    restoreAnchor = null;
  }
  for (const event of ['wheel', 'touchmove']) window.addEventListener(event, userMoved, {passive: true});
  window.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(paint);
    if (restoreAnchor && Math.abs(scrollY - restoredY) < 2) return;
    if (scrollY > 0) userMoved();
    changed = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(storePosition, 250);
  }, {passive: true});
  window.addEventListener('resize', paint);
  window.addEventListener('pagehide', storePosition);
  settingsMenu.addEventListener('input', event => {
    const control = event.target;
    if (!control.name) return;
    preferences[control.name] = control.type === 'range' ? Number(control.value) : control.value;
    changeLayout();
  });
  window.addEventListener('pointerdown', event => {
    if (!settingsMenu.contains(event.target)) settingsMenu.open = false;
    if (event.pointerType === 'mouse' && event.target === document.documentElement) userMoved();
  });
  bookmarkButton.onclick = () => {
    bookmark = bookmark ? null : getPosition();
    showSaved(saveReading(id, {bookmark}), bookmark ? 'Đã đánh dấu vị trí.' : 'Đã bỏ đánh dấu.');
    displayReadingState();
  };
  jumpButton.onclick = () => { userMoved(); restore(bookmark, smooth()); };
  readButton.onclick = () => {
    completed = !completed;
    completionEnabled = completed;
    showSaved(saveReading(id, completionPatch(completed)), completed ? 'Đã đánh dấu đọc xong.' : 'Đã bỏ trạng thái đọc xong.');
    displayReadingState();
  };
  focusButton.onclick = () => {
    preferences.focus = !preferences.focus;
    changeLayout();
  };
  topButton.onclick = () => { userMoved(); window.scrollTo({top: 0, behavior: smooth()}); };

  story.addEventListener('click', event => {
    const link = event.target.closest('[data-illustration]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const image = link.querySelector('img');
    const enlarged = viewer.querySelector('img');
    enlarged.src = link.href;
    enlarged.alt = image.alt;
    viewer.querySelector('p').textContent = image.title;
    viewer.showModal();
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });

  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || viewer.open || chapterPicker.open) return;
    if (event.key === 'Escape' && settingsMenu.open) {
      settingsMenu.open = false;
      settingsMenu.querySelector('summary').focus();
      return;
    }
    if (event.key === 'Escape' && preferences.focus) focusButton.click();
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.target.closest?.('input, select, textarea, button, summary, a, [contenteditable]')) return;
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) userMoved();
    if (window.getSelection().toString()) return;
    const destination = event.key === 'ArrowLeft' ? previous : event.key === 'ArrowRight' ? next : null;
    if (destination) {
      event.preventDefault();
      location.assign(episodeUrl(destination.id));
    }
  });
} catch (error) {
  showError(error);
}
