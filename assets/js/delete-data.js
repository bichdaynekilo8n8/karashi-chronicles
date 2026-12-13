import {indexCatalog} from './model.js?v=reading-batch-1';
import {structureEntries, structureLabels} from './edit-data.js?v=reading-batch-1';

export const deletionLabels = {episode: 'Tập truyện', ...structureLabels, series: 'Toàn bộ truyện'};

export function deletionEntries(catalog, type) {
  return type === 'episode' ? [...catalog.main, ...catalog.extras] : structureEntries(catalog, type);
}

export function deleteCatalogEntry(current, type, id) {
  const data = structuredClone(current.data);
  const copy = indexCatalog(data);
  const target = deletionEntries(copy, type).find(entry => entry.id === id);
  if (!target) throw new Error('Mục đã chọn không còn trong mục lục.');
  const withoutTarget = entries => entries.filter(entry => entry.id !== id);

  if (type === 'part') data.parts = withoutTarget(data.parts);
  if (type === 'extra') data.extras = withoutTarget(data.extras);
  if (type === 'arc') {
    const part = data.parts.find(entry => entry.arcs.includes(target));
    part.arcs = withoutTarget(part.arcs);
  }
  if (type === 'episode') {
    const group = target.arc ?? target.group;
    group.episodes = withoutTarget(group.episodes);
  }
  return {title: target.title, catalog: indexCatalog(data)};
}
