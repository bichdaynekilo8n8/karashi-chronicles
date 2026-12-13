import {isPublished, publicationTime, newestStoryFirst} from './model.js?v=definitive-1';

export function newestEpisodes(books, catalogs, shelf, limit = 6) {
  return books.flatMap(book => {
    if (shelf && !shelf.includes(book.id)) return [];
    const catalog = catalogs.get(book.id);
    return catalog ? [...catalog.main, ...catalog.extras].filter(isPublished).map(episode => ({book, episode})) : [];
  }).sort((a, b) => publicationTime(b.episode).localeCompare(publicationTime(a.episode)) ||
    (a.book.id === b.book.id ? newestStoryFirst(a.episode, b.episode) : 0) ||
    b.episode.number - a.episode.number || a.book.title.localeCompare(b.book.title, 'vi')).slice(0, limit);
}

export function readingGuide(catalog, state) {
  const last = catalog?.byId.get(state.last);
  if (!last || (!isPublished(last) && last.status !== 'sample')) return null;
  const current = state.episodes?.[last.id];
  const series = last.kind === 'main' ? catalog.main.filter(isPublished) : last.kind === 'extra' ?
    catalog.extras.filter(episode => isPublished(episode) && episode.group.id === last.group.id) : [];
  const following = series.slice(series.findIndex(episode => episode.id === last.id) + 1);
  const next = current?.completed && following.find(episode => !state.episodes?.[episode.id]?.completed);
  const resume = next || last;
  const record = state.episodes?.[resume.id];
  const percent = record?.completed ? 100 : Math.round(Math.max(0, Math.min(1, Number(record?.position?.percent) || 0)) * 100);
  const caughtUp = [...series].reverse().map(episode => state.episodes?.[episode.id]?.caughtUpAt)
    .filter(value => typeof value === 'string').sort().at(-1);
  const hasNew = Boolean(caughtUp && series.some(episode =>
    publicationTime(episode) > caughtUp && !state.episodes?.[episode.id]?.completed));
  return {resume, percent, hasNew, next: Boolean(next), lastOpenedAt: state.lastOpenedAt ?? 0};
}
