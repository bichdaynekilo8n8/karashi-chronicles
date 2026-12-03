import {indexCatalog, publicationTime, validDate} from './model.js?v=reading-batch-1';

export const storyStatuses = ['Đang sáng tác', 'Hoàn thành', 'Tạm dừng'];
export const structureLabels = {part: 'Phần truyện', arc: 'ARC', extra: 'Nhóm ngoại truyện'};
export const storyFields = ['title', 'author', 'source', 'subtitle', 'description', 'genres', 'status'];
export const episodeFields = ['title', 'number', 'updated', 'status', 'group', 'markdown'];
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const clean = text => typeof text === 'string' ? text.trim() : '';

export function changesFor(fields, before, after) {
  const changes = {};
  for (const key of fields) {
    if (!same(before[key], after[key])) changes[key] = {before: before[key], after: after[key]};
  }
  return changes;
}

export function applyChanges(record, changes, fields) {
  const result = {...record};
  for (const key of fields) {
    if (!Object.hasOwn(changes, key)) continue;
    const {before, after} = changes[key];
    if (!same(record[key], before) && !same(record[key], after)) {
      throw new Error('Dữ liệu bạn đang sửa đã thay đổi. Hãy tải lại và đối chiếu bản mới trước khi lưu.');
    }
    result[key] = after;
  }
  return result;
}

export function storyInput(input) {
  const fields = Object.fromEntries(storyFields.map(key => [key, clean(input[key])]));
  const {title, author, source, subtitle, description, status} = fields;
  const genres = [...new Set(fields.genres.split(',').map(clean).filter(Boolean))];
  if (!title || !author || !source || !subtitle || !description || title.length > 100 ||
      author.length > 100 || source.length > 100 || subtitle.length > 150 || description.length > 500 ||
      !storyStatuses.includes(status) || genres.length > 12 || genres.some(genre => genre.length > 36)) {
    throw new Error('Kiểm tra thông tin truyện. Có thể nhập tối đa 12 thể loại, mỗi thể loại tối đa 36 ký tự.');
  }
  return {...fields, genres};
}

export function structureFields(type) {
  if (type === 'part') return ['title', 'summary'];
  if (type === 'arc') return ['title', 'summary', 'theme'];
  if (type === 'extra') return ['title'];
  throw new Error('Loại mục lục không hợp lệ.');
}

export function structureEntries(index, type) {
  if (type === 'part') return index.parts;
  if (type === 'arc') return index.parts.flatMap(part => part.arcs);
  return type === 'extra' ? index.groups : [];
}

export function structureInput(type, input) {
  const fields = Object.fromEntries(structureFields(type).map(key => [key, clean(input[key])]));
  if (!fields.title || fields.title.length > 100 || fields.summary?.length > 1000 || fields.theme?.length > 200) {
    throw new Error('Kiểm tra tên, chủ đề và mô tả mục lục.');
  }
  return fields;
}

export function editStructure(data, type, id, changes) {
  const copy = structuredClone(data);
  const fields = structureFields(type);
  const record = structureEntries(indexCatalog(copy), type).find(item => item.id === id);
  if (!record) throw new Error('Không tìm thấy mục đã chọn.');
  const next = applyChanges(record, changes, fields);
  structureInput(type, next);
  Object.assign(record, next);
  return indexCatalog(copy);
}

export function episodeGroup(episode) {
  return episode.arc?.id ?? episode.group?.id;
}

export function episodeDraft(record, markdown) {
  return {title: record.title, number: record.number, updated: record.updated, status: record.status,
    group: episodeGroup(record), markdown};
}

export function episodeInput(input, maxBytes, changedMarkdown = true) {
  const prepared = {...input, title: clean(input.title), number: Number(input.number)};
  if (!prepared.title || prepared.title.length > 200 || /[\r\n]/.test(prepared.title) ||
      !Number.isSafeInteger(prepared.number) || prepared.number < 1 || !validDate(prepared.updated) ||
      !['published', 'draft'].includes(prepared.status)) {
    throw new Error('Kiểm tra tiêu đề, số tập, ngày, trạng thái và nội dung của tập.');
  }
  if (changedMarkdown && (typeof prepared.markdown !== 'string' || !prepared.markdown.trim() || prepared.markdown.includes('\0'))) {
    throw new Error('Nội dung Markdown chưa hợp lệ hoặc đang trống.');
  }
  if (changedMarkdown && new TextEncoder().encode(prepared.markdown).byteLength >= maxBytes) {
    throw new Error('Markdown cần nhỏ hơn 2 MB.');
  }
  return prepared;
}

export function editEpisode(data, current, changes, maxBytes, markdown) {
  if (!current || current.kind === 'sample') throw new Error('Không tìm thấy tập đã chọn.');
  const copy = structuredClone(data);
  const groups = structureEntries(indexCatalog(copy), current.kind === 'main' ? 'arc' : 'extra');
  const previousGroup = groups.find(group => group.id === episodeGroup(current));
  const record = previousGroup.episodes.find(episode => episode.id === current.id);
  const next = applyChanges(episodeDraft(current, markdown), changes, episodeFields);
  const target = groups.find(group => group.id === next.group);
  if (!target) throw new Error('Không tìm thấy ARC hoặc nhóm đích.');
  const {title, number, updated, status} = next;
  if (!title || title.length > 200 || !Number.isSafeInteger(number) || number < 1 ||
      !validDate(updated) || !['published', 'draft'].includes(status)) throw new Error('Thông tin tập không hợp lệ.');
  if (Object.hasOwn(changes, 'markdown')) episodeInput(next, maxBytes);
  if (target.episodes.some(episode => episode.id !== current.id && episode.number === number)) {
    throw new Error('Số tập đã có trong ARC hoặc nhóm đích.');
  }
  if (record.publishedAt === undefined && (record.status === 'published' || status === 'published')) {
    record.publishedAt = record.status === 'published' ? publicationTime(record) : new Date().toISOString();
  }
  Object.assign(record, {title, number, updated, status});
  if (target !== previousGroup) {
    previousGroup.episodes = previousGroup.episodes.filter(episode => episode.id !== current.id);
    target.episodes.push(record);
  }
  target.episodes.sort((a, b) => a.number - b.number);
  return {catalog: indexCatalog(copy), markdown: next.markdown, episode: record};
}
