export const root = new URL('../../', import.meta.url);
export const validId = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
export const normalize = value => String(value).toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/đ/g, 'd').trim();
export const two = number => String(number).padStart(2, '0');
export const defaultSeries = 'karashi';
export const seriesIndexPath = 'data/series.json';
export const validSeries = id => validId(id) && id.length <= 64;
export const currentSeries = new URLSearchParams(globalThis.location?.search).get('series') || defaultSeries;

function seriesDataPath(series, file) {
  if (!validSeries(series)) throw new Error('Đường dẫn truyện không hợp lệ.');
  return series === defaultSeries ? 'data/' + file : 'data/series/' + series + '/' + file;
}
export const catalogPath = (series = currentSeries) => seriesDataPath(series, 'chapters.json');
export const novelPath = (series = currentSeries) => seriesDataPath(series, 'novel.json');

export function seriesPage(path, series = currentSeries, values = {}, hash = '') {
  const params = new URLSearchParams(values);
  if (series !== defaultSeries) params.set('series', series);
  const query = params.toString();
  return path + (query ? '?' + query : '') + (hash ? '#' + encodeURIComponent(hash) : '');
}

export const episodeUrl = (id, series = currentSeries) => seriesPage('reader.html', series, {id});
export const chapterDirectory = (kind, series = currentSeries) =>
  (series === defaultSeries ? 'novels/' : 'novels/series/' + series + '/') + (kind === 'extra' ? 'extras' : 'main');
export const statusLabels = { published: 'Đã xuất bản', draft: 'Bản nháp', sample: 'Bản mẫu' };
const readingOrder = entry => Number.isSafeInteger(entry.readingOrder) ? entry.readingOrder : entry.number;
export const inOrder = entries => [...entries].sort((a, b) => readingOrder(a) - readingOrder(b));
export const newestStoryFirst = (a, b) => Number.isSafeInteger(a.arc?.readingOrder) && Number.isSafeInteger(b.arc?.readingOrder)
  ? b.arc.readingOrder - a.arc.readingOrder : 0;
export const newestFirst = (a, b) => b.updated.localeCompare(a.updated) || newestStoryFirst(a, b);
export const isPublished = episode => episode.status === 'published';
export const publicationTime = episode => episode.publishedAt ?? episode.updated + 'T00:00:00.000Z';
export const formatDate = value => new Intl.DateTimeFormat('vi-VN', {dateStyle: 'medium', timeZone: 'UTC'})
  .format(new Date(value + 'T00:00:00Z'));

export function projectFile(path, directory, extension) {
  if (typeof path !== 'string' || !path.startsWith(directory + '/') ||
      !/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.[a-zA-Z0-9]+$/.test(path) ||
      !extension.test(path)) return null;
  return new URL(path, root);
}

export const imageFile = path => projectFile(path, 'assets/illustrations', /\.(webp|jpe?g|png)$/i);
export const episodeFile = path => projectFile(path, 'novels', /\.md$/i);
export const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

function requireData(condition, message) {
  if (!condition) throw new Error(message);
}

const nonempty = value => typeof value === 'string' && value.trim().length > 0;

function validateEntries(entries, label) {
  requireData(Array.isArray(entries), 'Thiếu danh sách ' + label + '.');
  const numbers = new Set();
  for (const entry of entries) {
    requireData(entry && validId(entry.id) && Number.isSafeInteger(entry.number) && entry.number > 0 &&
      nonempty(entry.title), 'ID, thứ tự hoặc tiêu đề không hợp lệ trong ' + label + '.');
    requireData(!numbers.has(entry.number), 'Trùng số ' + entry.number + ' trong ' + label + '.');
    numbers.add(entry.number);
  }
  return inOrder(entries);
}

export function indexCatalog(data) {
  requireData(data?.version === 1, 'Phiên bản chapters.json không được hỗ trợ.');
  const ids = new Set();
  const paths = new Set();
  const byId = new Map();
  const main = [];
  const extras = [];
  const examples = [];
  const useId = id => {
    requireData(!ids.has(id), 'Trùng ID ' + id + ' trong chapters.json.');
    ids.add(id);
  };
  function addEpisodes(entries, context, target) {
    for (const episode of validateEntries(entries, context.arc?.id || context.group?.id || 'bản mẫu')) {
      useId(episode.id);
      requireData(validDate(episode.updated) && (episode.publishedAt === undefined ||
        (typeof episode.publishedAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(episode.publishedAt) &&
          Number.isFinite(Date.parse(episode.publishedAt)))) && episodeFile(episode.file) &&
        (context.kind === 'sample' ? episode.status === 'sample' :
          ['published', 'draft'].includes(episode.status)), 'Ngày, tệp hoặc trạng thái không hợp lệ của ' + episode.id + '.');
      requireData(!paths.has(episode.file), 'Trùng đường dẫn Markdown của ' + episode.id + '.');
      paths.add(episode.file);
      const record = {...episode, ...context};
      byId.set(record.id, record);
      target.push(record);
    }
  }
  const parts = validateEntries(data.parts, 'phần');
  for (const part of parts) {
    useId(part.id);
    requireData(nonempty(part.roman) && typeof part.summary === 'string', 'Thiếu mô tả hoặc số La Mã của ' + part.id + '.');
    for (const arc of validateEntries(part.arcs, part.id)) {
      useId(arc.id);
      requireData(typeof arc.summary === 'string' && typeof arc.theme === 'string', 'Thiếu tóm tắt hoặc chủ đề của ' + arc.id + '.');
      addEpisodes(arc.episodes, {kind: 'main', part, arc}, main);
    }
  }
  const groups = validateEntries(data.extras, 'nhóm ngoại truyện');
  for (const group of groups) {
    useId(group.id);
    addEpisodes(group.episodes, {kind: 'extra', group}, extras);
  }
  addEpisodes(data.examples ?? [], {kind: 'sample'}, examples);
  return {data, parts, groups, byId, main, extras, examples};
}

async function fetchAsset(path, type, fresh = false) {
  let response;
  try {
    const url = new URL(path, root);
    if (fresh) url.searchParams.set('fresh', Date.now().toString(36));
    response = await fetch(url, {cache: 'no-cache'});
  } catch {
    throw new Error('Không thể kết nối để tải ' + path + '.');
  }
  if (!response.ok) throw new Error('Không tải được ' + path + ' (HTTP ' + response.status + ').');
  try {
    return await response[type]();
  } catch {
    throw new Error('Không đọc được dữ liệu trong ' + path + '.');
  }
}

export const loadCatalog = async (fresh = false, series = currentSeries) =>
  indexCatalog(await fetchAsset(catalogPath(series), 'json', fresh));
export const loadEpisode = (episode, fresh = false) => fetchAsset(episodeFile(episode.file), 'text', fresh);

export function validateSeriesIndex(data) {
  requireData(data?.version === 1 && Array.isArray(data.series), 'Danh sách truyện UV không hợp lệ.');
  const ids = new Set();
  for (const item of data.series) {
    requireData(item && validSeries(item.id) && nonempty(item.source) && !ids.has(item.id), 'Thông tin hoặc ID truyện UV không hợp lệ.');
    ids.add(item.id);
  }
  return data;
}

export const loadSeriesIndex = async (fresh = false) =>
  validateSeriesIndex(await fetchAsset(seriesIndexPath, 'json', fresh));

export async function loadNovel(series = currentSeries, fresh = false) {
  const data = await fetchAsset(novelPath(series), 'json', fresh);
  const fields = ['title', 'subtitle', 'author', 'format', 'status', 'description', 'coverAlt', 'footer'];
  requireData(data && fields.every(key => nonempty(data[key])) &&
    (!data.banner || imageFile(data.banner)) && (!data.cover || imageFile(data.cover)) &&
    Array.isArray(data.genres) && data.genres.every(nonempty), 'Thông tin novel.json không hợp lệ.');
  return data;
}

export function readState(key, defaults) {
  try {
    const value = JSON.parse(localStorage.getItem('karashi-chronicles:' + key));
    if (value && typeof value === 'object' && !Array.isArray(value)) return {...defaults, ...value};
  } catch {
    // Reading still works without local storage.
  }
  return {...defaults};
}

export function saveState(key, value) {
  try {
    localStorage.setItem('karashi-chronicles:' + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const settings = () => readState('settings', {
  theme: 'dark', font: 'serif', size: 20, line: 1.85, width: 800, focus: false
});

const readingKey = series => series === defaultSeries ? 'reading' : 'reading:' + series;
export const readingState = (series = currentSeries) =>
  readState(readingKey(series), {last: null, episodes: {}});
export function saveReading(id, patch, activate = false) {
  const state = readingState();
  const episodes = {...state.episodes, [id]: {...state.episodes?.[id], ...patch}};
  return saveState(readingKey(currentSeries), {...state, episodes,
    ...(activate ? {last: id, lastOpenedAt: Date.now()} : {})});
}

export function savedSeries() {
  const {ids} = readState('shelf', {ids: []});
  return Array.isArray(ids) ? ids.filter(validSeries) : [];
}
export function toggleSavedSeries(id) {
  const saved = savedSeries();
  const selected = !saved.includes(id);
  const persisted = saveState('shelf', {ids: selected ? [...saved, id] : saved.filter(value => value !== id)});
  return persisted ? selected : null;
}
