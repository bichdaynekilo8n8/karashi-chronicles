import {indexCatalog, validId, validDate, two, root, currentSeries, validSeries, defaultSeries,
  catalogPath, novelPath, seriesIndexPath, validateSeriesIndex, chapterDirectory, normalize} from './model.js?v=reading-batch-1';
import {applyChanges, editStructure, editEpisode, storyFields, storyInput} from './edit-data.js?v=reading-batch-1';
import {deleteCatalogEntry, deletionLabels} from './delete-data.js';

export const owner = 'bichdaynekilo8n8';
const repository = 'karashi-chronicles';
const api = 'https://api.github.com';
const repo = '/repos/' + owner + '/' + repository;
export const github = 'https://github.com/' + owner + '/' + repository;
export const maxUploadBytes = 2 * 1024 * 1024;
export const maxBatchFiles = 20;
export const maxBatchBytes = 6 * 1024 * 1024;
export const tokenSetup = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({
  name: 'Thu vien Truyen UV', target_name: owner, expires_in: '30', contents: 'write'
});

const encoder = new TextEncoder();
const revision = value => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value);

class GitHubError extends Error {
  constructor(status) {
    const messages = {
      401: 'Mã GitHub đã hết hạn hoặc không hợp lệ. Hãy ngắt kết nối rồi nhập mã mới.',
      403: 'GitHub từ chối quyền ghi. Kiểm tra token đã chọn repo karashi-chronicles và Contents: Read and write.',
      404: 'GitHub không tìm thấy dữ liệu. Hãy kiểm tra token có quyền truy cập repo karashi-chronicles.',
      409: 'GitHub đang thay đổi nhánh chính. Hãy bấm Upload lại.',
      422: 'GitHub từ chối cập nhật nhánh chính. Hãy thử lại và kiểm tra quy tắc bảo vệ nhánh nếu lỗi còn xuất hiện.',
      429: 'GitHub đang giới hạn số yêu cầu. Hãy đợi một lát rồi thử lại.'
    };
    super(messages[status] ?? 'GitHub chưa hoàn tất yêu cầu (HTTP ' + status + '). Hãy thử lại.');
    this.status = status;
  }
}

export function groupIn(data, kind, id) {
  const groups = kind === 'main' ? data.parts.flatMap(part => part.arcs) : data.extras;
  return groups.find(group => group.id === id);
}

export function suggestedId(kind, group, number) {
  if (!group || !Number.isSafeInteger(number) || number <= 0) return '';
  return (kind === 'extra' ? 'ngoai-' : '') + group.id + '-tap-' + two(number);
}

export function prepareEpisode(input) {
  const {kind, group, id, number, title, updated, status, series = currentSeries} = input;
  if (!validSeries(series) || !['main', 'extra'].includes(kind) || !validId(group) || !validId(id) || id.length > 100 ||
      !Number.isSafeInteger(number) || number < 1 || typeof title !== 'string' || !title.trim() ||
      title.trim().length > 200 || /[\r\n]/.test(title) || !validDate(updated) ||
      !['published', 'draft'].includes(status) || typeof input.markdown !== 'string' ||
      !input.markdown.trim() || input.markdown.includes('\0')) {
    throw new Error('Kiểm tra ARC hoặc nhóm, tiêu đề, số tập, ID, ngày cập nhật và nội dung.');
  }
  const file = chapterDirectory(kind, series) + '/' + id + '.md';
  const markdown = input.markdown.endsWith('\n') ? input.markdown : input.markdown + '\n';
  if (encoder.encode(markdown).byteLength >= maxUploadBytes) throw new Error('Markdown cần nhỏ hơn 2 MB.');
  return {kind, group, series, markdown, episode: {id, number, title: title.trim(), updated, status, file}};
}

function sameEpisode(stored, episode, source) {
  return stored && (stored.arc?.id ?? stored.group?.id) === source.group && stored.kind === source.kind &&
    Object.keys(episode).every(key => episode[key] === stored[key]);
}

export function appendEpisodes(data, sources, publishedAt) {
  const copy = structuredClone(data);
  const index = indexCatalog(copy);
  const occupied = new Set([...index.byId.values()].map(episode => episode.file));
  const ids = new Set(index.byId.keys());
  const touched = new Set();
  for (const source of sources) {
    const {episode} = source;
    const group = groupIn(copy, source.kind, source.group);
    if (!group) throw new Error('ARC hoặc nhóm đã thay đổi. Hãy tải lại trang và chọn lại.');
    if (ids.has(episode.id) || occupied.has(episode.file)) {
      throw new Error('ID hoặc tệp của “' + episode.title + '” đã tồn tại. Hãy kiểm tra số tập hoặc ID.');
    }
    if (group.episodes.some(item => item.number === episode.number)) {
      throw new Error('Số tập ' + episode.number + ' đã có trong ARC hoặc nhóm này.');
    }
    const record = publishedAt ? {...episode, publishedAt} : episode;
    group.episodes.push(record);
    touched.add(group);
    ids.add(episode.id);
    occupied.add(episode.file);
  }
  for (const group of touched) group.episodes.sort((a, b) => a.number - b.number);
  return indexCatalog(copy);
}

export const appendEpisode = (data, source) => appendEpisodes(data, [source]).data;

const jsonText = data => JSON.stringify(data, null, 2) + '\n';
const getNumber = entries => entries.reduce((greatest, entry) => Math.max(greatest, entry.number), 0) + 1;
const label = value => (typeof value === 'string' ? value.trim() : '');

export const seriesSlug = title => normalize(title).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64).replace(/-$/, '');

export function prepareSeries(input) {
  const title = label(input.title);
  const source = label(input.source);
  const description = label(input.description);
  const status = label(input.status);
  const id = seriesSlug(title);
  if (!validSeries(id) || id === defaultSeries || !source || !description ||
      title.length > 100 || source.length > 100 || description.length > 500 ||
      !['Đang sáng tác', 'Hoàn thành', 'Tạm dừng'].includes(status)) {
    throw new Error('Kiểm tra tên truyện, anime gốc, mô tả và trạng thái.');
  }
  const genres = [...new Set(label(input.genres).split(',').map(label).filter(Boolean))].slice(0, 6);
  if (genres.some(genre => genre.length > 36)) throw new Error('Mỗi thể loại cần ngắn hơn 37 ký tự.');
  const partTitle = label(input.part) || 'Mở đầu';
  const arcTitle = label(input.arc) || 'Khởi đầu';
  if (partTitle.length > 100 || arcTitle.length > 100) throw new Error('Tên phần và ARC cần tối đa 100 ký tự.');
  return {
    id, source,
    novel: {
      title, subtitle: 'Dựa trên ' + source, author: 'Nguyễn Tấn Bá Bích',
      format: 'Truyện UV · ' + source, status, description, genres, coverAlt: title,
      footer: 'Truyện UV của Jiko Vortex.'
    },
    chapters: {
      version: 1, examples: [], extras: [{id: 'ngoai-truyen', number: 1, title: 'Ngoại truyện', episodes: []}],
      parts: [{id: 'part-1', number: 1, roman: 'I', title: partTitle, summary: '',
        arcs: [{id: 'arc-01', number: 1, title: arcTitle, theme: '', summary: '', episodes: []}]}]
    }
  };
}

export function appendArc(data, input) {
  const copy = structuredClone(data);
  const title = label(input.title);
  const partName = label(input.partName);
  if (!title || title.length > 100 || partName.length > 100) throw new Error('Kiểm tra tên phần và ARC.');
  let part = copy.parts.find(entry => entry.id === input.part);
  if (input.part === 'new') {
    if (!partName) throw new Error('Hãy điền tên phần mới.');
    if (copy.parts.some(entry => normalize(entry.title) === normalize(partName))) {
      throw new Error('Phần này đã có. Hãy chọn phần trong danh sách.');
    }
    const number = getNumber(copy.parts);
    part = {id: 'part-' + number, number, roman: ['I','II','III','IV','V'][number - 1] ?? String(number),
      title: partName, summary: '', arcs: []};
    copy.parts.push(part);
  }
  if (!part) throw new Error('Phần truyện này đã thay đổi. Hãy tải lại trang.');
  if (part.arcs.some(arc => normalize(arc.title) === normalize(title))) {
    throw new Error('ARC cùng tên đã có trong phần này.');
  }
  const number = getNumber(copy.parts.flatMap(item => item.arcs));
  const arc = {id: 'arc-' + two(number), number, title, theme: '', summary: '', episodes: []};
  part.arcs.push(arc);
  return {catalog: indexCatalog(copy), arc};
}

export function githubPublisher(token, request = fetch) {
  async function call(path, payload, raw = false) {
    let response;
    try {
      response = await request(api + path, {
        method: payload?.method ?? 'GET',
        headers: {
          Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
          Authorization: 'Bearer ' + token,
          ...(payload ? {'Content-Type': 'application/json'} : {})
        },
        body: payload ? JSON.stringify(payload.body) : undefined,
        cache: 'no-store', credentials: 'omit', redirect: 'error',
        signal: AbortSignal.timeout(20000)
      });
    } catch {
      throw new Error('Không kết nối được GitHub. Hãy kiểm tra mạng rồi thử lại.');
    }
    if (!response.ok) throw new GitHubError(response.status);
    return raw ? response.text() : response.json();
  }

  const get = path => call(repo + path);
  const post = (path, body) => call(repo + path, {method: 'POST', body});
  const file = (path, sha, raw = false) => call(repo + '/contents/' + path + '?ref=' + sha, undefined, raw);
  async function head() {
    const data = await get('/git/ref/heads/main');
    if (!revision(data?.object?.sha)) throw new Error('Không xác định được phiên bản nhánh main.');
    return data.object.sha;
  }
  const readJson = async (path, sha) => JSON.parse(await file(path, sha, true));
  const catalog = async (sha, series = currentSeries) => indexCatalog(await readJson(catalogPath(series), sha));
  async function isExistingFile(episodePath, sha) {
    try {
      await file(episodePath, sha);
      return true;
    } catch (error) {
      if (error.status === 404) return false;
      throw error;
    }
  }

  async function authenticate(series = currentSeries) {
    const account = await call('/user');
    if (account.login?.toLowerCase() !== owner) {
      throw new Error('Hãy dùng token của tài khoản GitHub ' + owner + '.');
    }
    const sha = await head();
    return series === null ? validateSeriesIndex(await readJson(seriesIndexPath, sha)) : catalog(sha, series);
  }

  async function branchChange(prepare) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const sha = await head();
      const {items, message, blobs = [], ...result} = await prepare(sha);
      if (!items) return {...result, sha};
      const parent = await get('/git/commits/' + sha);
      if (!revision(parent.tree?.sha)) throw new Error('Không đọc được cây tệp của nhánh main.');
      const tree = await post('/git/trees', {
        base_tree: parent.tree.sha,
        tree: [...items.map(([path, content]) => ({path, mode: '100644', type: 'blob', content})), ...blobs]
      });
      if (!revision(tree.sha)) throw new Error('GitHub không trả về cây tệp mới.');
      const commit = await post('/git/commits', {message, tree: tree.sha, parents: [sha]});
      if (!revision(commit.sha)) throw new Error('GitHub không trả về mã commit.');
      try {
        const ref = await call(repo + '/git/refs/heads/main', {
          method: 'PATCH', body: {sha: commit.sha, force: false}
        });
        if (ref?.object?.sha !== commit.sha) throw new Error('Chưa xác nhận được commit trên nhánh main.');
        return {...result, sha: commit.sha};
      } catch (error) {
        if (![409, 422].includes(error.status) || await head() === sha) throw error;
      }
    }
    throw new Error('Nhánh main thay đổi liên tục. Hãy thử lại để dùng dữ liệu mới nhất.');
  }

  function publishBatch(sources) {
    const series = sources[0]?.series;
    if (!sources.length || sources.length > maxBatchFiles || !validSeries(series) ||
        sources.some(source => source.series !== series || source.episode.status !== 'published')) {
      throw new Error('Chọn từ 1 đến ' + maxBatchFiles + ' tập đã sẵn sàng xuất bản của cùng một truyện.');
    }
    if (sources.reduce((total, source) => total + encoder.encode(source.markdown).byteLength, 0) > maxBatchBytes) {
      throw new Error('Tổng nội dung mỗi lượt đăng cần tối đa 6 MB.');
    }
    if (new Set(sources.map(source => source.episode.id)).size !== sources.length) {
      throw new Error('Có nhiều tập dùng chung ID. Hãy kiểm tra số tập.');
    }
    const publishedAt = new Date().toISOString();
    return branchChange(async sha => {
      const current = await catalog(sha, series);
      const remaining = await Promise.all(sources.map(async source => {
        const {episode, markdown} = source;
        const stored = current.byId.get(episode.id);
        if (sameEpisode(stored, episode, source) && await file(episode.file, sha, true) === markdown) return null;
        return source;
      }));
      const pending = remaining.filter(Boolean);
      if (!pending.length) return {catalog: current};
      const output = appendEpisodes(current.data, pending, publishedAt);
      await Promise.all(pending.map(async ({episode}) => {
        if (await isExistingFile(episode.file, sha)) {
          throw new Error('Tệp Markdown của “' + episode.title + '” đã tồn tại. Hãy đổi số tập hoặc ID.');
        }
      }));
      const message = sources.length === 1 ? 'Publish ' + series + ' / ' + pending[0].episode.id :
        'Publish ' + pending.length + ' episodes of ' + series;
      return {catalog: output, message, items: [[catalogPath(series), jsonText(output.data)],
        ...pending.map(({episode, markdown}) => [episode.file, markdown])]};
    });
  }

  const publish = source => publishBatch([source]);

  async function artworkBlobs(series, artwork) {
    if (!validSeries(series)) throw new Error('Truyện không hợp lệ.');
    return Promise.all(Object.entries(artwork).map(async ([key, image]) => {
      if (!['cover', 'banner'].includes(key) || !['webp', 'jpg'].includes(image.extension) ||
          !image.content || image.content.length > 4 * 1024 * 1024 ||
          !/^[a-zA-Z0-9+/]+={0,2}$/.test(image.content)) {
        throw new Error('Dữ liệu ảnh không hợp lệ.');
      }
      const blob = await post('/git/blobs', {encoding: 'base64', content: image.content});
      if (!revision(blob?.sha)) throw new Error('GitHub không trả về mã ảnh.');
      const path = 'assets/illustrations/series/' + series + '/' + key + '-' + blob.sha.slice(0, 12) + '.' + image.extension;
      return {key, path, mode: '100644', type: 'blob', sha: blob.sha};
    }));
  }

  function withArtwork(novel, entries) {
    const updated = {...novel};
    for (const {key, path} of entries) {
      updated[key] = path;
      if (key === 'cover') updated.coverAlt = 'Ảnh đại diện của ' + novel.title;
      else {
        updated.readerBackground = path;
        updated.bannerLayout = 'full';
      }
    }
    return updated;
  }

  const treeBlobs = entries => entries.map(({path, mode, type, sha}) => ({path, mode, type, sha}));

  function createSeries(source, artwork = {}) {
    let entries;
    return branchChange(async sha => {
      const index = validateSeriesIndex(await readJson(seriesIndexPath, sha));
      if (index.series.some(item => item.id === source.id)) throw new Error('Đường dẫn truyện đã tồn tại. Hãy chọn tên truyện khác.');
      index.series.push({id: source.id, source: source.source});
      indexCatalog(source.chapters);
      entries ??= await artworkBlobs(source.id, artwork);
      const novel = withArtwork(source.novel, entries);
      return {
        message: 'Create UV series ' + source.id, id: source.id,
        artwork: Object.fromEntries(entries.map(({key, path}) => [key, path])),
        items: [[seriesIndexPath, jsonText(index)], [novelPath(source.id), jsonText(novel)],
          [catalogPath(source.id), jsonText(source.chapters)]],
        blobs: treeBlobs(entries)
      };
    });
  }

  function updateArtwork(series, artwork) {
    if (!Object.keys(artwork).length) throw new Error('Chọn ít nhất một ảnh mới để lưu.');
    let entries;
    return branchChange(async sha => {
      const current = await readJson(novelPath(series), sha);
      entries ??= await artworkBlobs(series, artwork);
      const novel = withArtwork(current, entries);
      const paths = Object.fromEntries(entries.map(({key, path}) => [key, path]));
      if (JSON.stringify(current) === JSON.stringify(novel)) return {novel, artwork: paths};
      return {novel, artwork: paths, message: 'Update artwork for ' + series,
        items: [[novelPath(series), jsonText(novel)]], blobs: treeBlobs(entries)};
    });
  }

  function createArc(series, input) {
    return branchChange(async sha => {
      const current = await catalog(sha, series);
      const changed = appendArc(current.data, input);
      return {...changed, message: 'Add ARC ' + changed.arc.id + ' to ' + series,
        items: [[catalogPath(series), jsonText(changed.catalog.data)]]};
    });
  }

  function updateStory(series, changes) {
    return branchChange(async sha => {
      const [novel, index] = await Promise.all([
        readJson(novelPath(series), sha), readJson(seriesIndexPath, sha).then(validateSeriesIndex)
      ]);
      const entry = index.series.find(book => book.id === series);
      if (!entry) throw new Error('Truyện chưa có trong thư viện.');
      const previous = {...novel, source: entry.source};
      const next = applyChanges(previous, changes, storyFields);
      storyInput({...next, genres: next.genres.join(', ')});
      const {source, ...updated} = next;
      if (Object.hasOwn(novel, 'source')) updated.source = source;
      const items = [];
      if (source !== entry.source) {
        entry.source = source;
        if (updated.format === 'Truyện UV · ' + previous.source) updated.format = 'Truyện UV · ' + source;
        items.push([seriesIndexPath, jsonText(index)]);
      }
      if (updated.title !== novel.title && [novel.title, 'Ảnh đại diện của ' + novel.title].includes(novel.coverAlt)) {
        updated.coverAlt = 'Ảnh đại diện của ' + updated.title;
      }
      if (jsonText(updated) !== jsonText(novel)) items.push([novelPath(series), jsonText(updated)]);
      return {novel: updated, source, message: 'Edit UV series ' + series, items: items.length ? items : undefined};
    });
  }

  function updateStructure(series, type, id, changes) {
    return branchChange(async sha => {
      const current = await catalog(sha, series);
      const updated = editStructure(current.data, type, id, changes);
      const next = jsonText(updated.data);
      return {catalog: updated, message: 'Edit ' + type + ' ' + series + ' / ' + id,
        items: next === jsonText(current.data) ? undefined : [[catalogPath(series), next]]};
    });
  }

  function createExtraGroup(series, input) {
    const title = label(input.title);
    if (!title || title.length > 100) throw new Error('Kiểm tra tên nhóm ngoại truyện.');
    return branchChange(async sha => {
      const current = await catalog(sha, series);
      const {data} = current;
      if (data.extras.some(group => normalize(group.title) === normalize(title))) {
        throw new Error('Nhóm ngoại truyện cùng tên đã có.');
      }
      const number = getNumber(data.extras);
      const group = {id: 'nhom-ngoai-truyen-' + number, number, title, episodes: []};
      data.extras.push(group);
      const updated = indexCatalog(data);
      return {catalog: updated, group, message: 'Add extra group ' + series + ' / ' + group.id,
        items: [[catalogPath(series), jsonText(data)]]};
    });
  }

  async function readEpisode(series, id) {
    const sha = await head();
    const episode = (await catalog(sha, series)).byId.get(id);
    if (!episode || episode.kind === 'sample') throw new Error('Không tìm thấy tập đã chọn.');
    return {episode, markdown: await file(episode.file, sha, true)};
  }

  function updateEpisode(series, id, changes) {
    return branchChange(async sha => {
      const current = await catalog(sha, series);
      const record = current.byId.get(id);
      const markdown = record && Object.hasOwn(changes, 'markdown') ? await file(record.file, sha, true) : undefined;
      const updated = editEpisode(current.data, record, changes, maxUploadBytes, markdown);
      const items = [];
      const next = jsonText(updated.catalog.data);
      if (next !== jsonText(current.data)) items.push([catalogPath(series), next]);
      if (updated.markdown !== markdown) items.push([record.file, updated.markdown]);
      return {...updated, message: 'Edit episode ' + series + ' / ' + id, items: items.length ? items : undefined};
    });
  }

  async function prepareDeletion(series, type, id) {
    if (!validSeries(series) || !Object.hasOwn(deletionLabels, type) ||
        (type === 'series' ? id !== series : !validId(id))) {
      throw new Error('Mục cần xóa không hợp lệ.');
    }
    const approvedHead = await head();
    const registry = validateSeriesIndex(await readJson(seriesIndexPath, approvedHead));
    if (!registry.series.some(entry => entry.id === series)) {
      throw new Error('Truyện đã được gỡ khỏi thư viện.');
    }
    const current = await catalog(approvedHead, series);
    const wholeSeries = type === 'series';
    const {title, catalog: remaining} = wholeSeries ?
      {title: (await readJson(novelPath(series), approvedHead)).title} : deleteCatalogEntry(current, type, id);
    const episodes = [...current.byId.values()].filter(episode => !remaining?.byId.has(episode.id));
    const markdown = new Set(episodes.map(episode => episode.file));
    if (markdown.size) {
      const otherCatalogs = await Promise.all(registry.series.filter(entry => entry.id !== series)
        .map(entry => catalog(approvedHead, entry.id)));
      for (const other of otherCatalogs) {
        for (const episode of other.byId.values()) markdown.delete(episode.file);
      }
    }

    const paths = new Set(markdown);
    if (wholeSeries) {
      paths.add(novelPath(series));
      paths.add(catalogPath(series));
      registry.series = registry.series.filter(entry => entry.id !== series);
    }
    let blobs = [];
    if (paths.size) {
      const parent = await get('/git/commits/' + approvedHead);
      if (!revision(parent.tree?.sha)) throw new Error('Không đọc được cây tệp của nhánh main.');
      const tree = await get('/git/trees/' + parent.tree.sha + '?recursive=1');
      if (!Array.isArray(tree.tree) || tree.truncated) {
        throw new Error('GitHub chưa trả đủ danh sách tệp để xác nhận thao tác xóa.');
      }
      blobs = tree.tree.filter(entry => entry.type === 'blob' && paths.has(entry.path))
        .map(({path, mode, type}) => ({path, mode, type, sha: null}));
    }

    return {
      title,
      impact: {
        parts: current.parts.length - (remaining?.parts.length ?? 0),
        arcs: current.parts.flatMap(part => part.arcs).length - (remaining?.parts.flatMap(part => part.arcs).length ?? 0),
        groups: current.groups.length - (remaining?.groups.length ?? 0),
        episodes: episodes.length,
        markdown: blobs.filter(entry => markdown.has(entry.path)).length
      },
      commit: () => branchChange(sha => {
        if (sha !== approvedHead) {
          throw new Error('Nhánh main đã thay đổi. Hãy kiểm tra lại nội dung cần xóa và xác nhận lại.');
        }
        const items = wholeSeries ? [[seriesIndexPath, jsonText(registry)]] :
          [[catalogPath(series), jsonText(remaining.data)]];
        return {catalog: remaining, message: 'Delete ' + type + ' ' + series + ' / ' + id, items, blobs};
      })
    };
  }

  return {authenticate, publish, publishBatch, createSeries, createArc, updateArtwork, updateStory,
    createExtraGroup, updateStructure, readEpisode, updateEpisode, prepareDeletion};
}

export async function onPublicPages(source, request = fetch) {
  const stamp = Date.now().toString(36);
  const options = {cache: 'no-store', signal: AbortSignal.timeout(10000)};
  const at = path => new URL(path + '?upload-check=' + stamp, root);
  const catalog = await request(at(catalogPath(source.series)), options);
  if (!catalog.ok || !sameEpisode(indexCatalog(await catalog.json()).byId.get(source.episode.id), source.episode, source)) {
    return false;
  }
  const markdown = await request(at(source.episode.file), options);
  return markdown.ok && await markdown.text() === source.markdown;
}
