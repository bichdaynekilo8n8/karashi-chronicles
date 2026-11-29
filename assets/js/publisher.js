import {indexCatalog, validId, validDate, two, root} from './model.js?v=web-upload';

export const owner = 'bichdaynekilo8n8';
const repository = 'karashi-chronicles';
const api = 'https://api.github.com';
const repo = '/repos/' + owner + '/' + repository;
export const github = 'https://github.com/' + owner + '/' + repository;
export const maxUploadBytes = 2 * 1024 * 1024;
export const tokenSetup = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({
  name: 'Karashi Chronicles Upload', target_name: owner, expires_in: '30', contents: 'write'
});

const catalogPath = 'data/chapters.json';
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
  const {kind, group, id, number, title, updated, status} = input;
  if (!['main', 'extra'].includes(kind) || !validId(group) || !validId(id) || id.length > 100 ||
      !Number.isSafeInteger(number) || number < 1 || typeof title !== 'string' || !title.trim() ||
      title.trim().length > 200 || /[\r\n]/.test(title) || !validDate(updated) ||
      !['published', 'draft'].includes(status) || typeof input.markdown !== 'string' ||
      !input.markdown.trim() || input.markdown.includes('\0')) {
    throw new Error('Kiểm tra ARC hoặc nhóm, tiêu đề, số tập, ID, ngày cập nhật và nội dung.');
  }
  const file = 'novels/' + (kind === 'main' ? 'main' : 'extras') + '/' + id + '.md';
  const markdown = input.markdown.endsWith('\n') ? input.markdown : input.markdown + '\n';
  if (encoder.encode(markdown).byteLength >= maxUploadBytes) throw new Error('Markdown cần nhỏ hơn 2 MB.');
  return {kind, group, markdown, episode: {id, number, title: title.trim(), updated, status, file}};
}

function sameEpisode(stored, episode, source) {
  return stored && (stored.arc?.id ?? stored.group?.id) === source.group && stored.kind === source.kind &&
    Object.keys(episode).every(key => episode[key] === stored[key]);
}

export function appendEpisode(data, source) {
  const copy = structuredClone(data);
  const group = groupIn(copy, source.kind, source.group);
  if (!group) throw new Error('ARC hoặc nhóm đã thay đổi. Hãy tải lại trang và chọn lại.');
  const index = indexCatalog(copy);
  if (index.byId.has(source.episode.id)) throw new Error('ID tập đã tồn tại. Hãy kiểm tra số tập hoặc đổi ID.');
  if (group.episodes.some(item => item.number === source.episode.number)) {
    throw new Error('Số tập đã tồn tại trong ARC hoặc nhóm này. Hãy chọn số tập khác.');
  }
  group.episodes.push(source.episode);
  group.episodes.sort((a, b) => a.number - b.number);
  indexCatalog(copy);
  return copy;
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
      throw new Error('Không kết nối được GitHub. Hãy kiểm tra mạng rồi thử lại với cùng thông tin tập.');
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
  async function catalog(sha) {
    const ref = sha ?? await head();
    return indexCatalog(JSON.parse(await file(catalogPath, ref, true)));
  }
  async function isExistingFile(episodePath, sha) {
    try {
      await file(episodePath, sha);
      return true;
    } catch (error) {
      if (error.status === 404) return false;
      throw error;
    }
  }

  async function authenticate() {
    const account = await call('/user');
    if (account.login?.toLowerCase() !== owner) {
      throw new Error('Hãy dùng token của tài khoản GitHub ' + owner + '.');
    }
    return catalog();
  }

  async function publish(source) {
    const {episode, markdown} = source;
    if (episode.status !== 'published') throw new Error('Hãy chọn Đã xuất bản để đăng lên GitHub.');

    for (let attempt = 0; attempt < 3; attempt++) {
      const sha = await head();
      const current = await catalog(sha);
      const stored = current.byId.get(episode.id);
      if (sameEpisode(stored, episode, source) && (await file(episode.file, sha, true)) === markdown) {
        return {catalog: current, sha};
      }
      const output = appendEpisode(current.data, source);
      const [parent, existing] = await Promise.all([
        get('/git/commits/' + sha), isExistingFile(episode.file, sha)
      ]);
      if (existing) throw new Error('Tệp Markdown đã tồn tại. Hãy chọn một ID khác.');
      if (!revision(parent.tree?.sha)) throw new Error('Không đọc được cây tệp của nhánh main.');
      const tree = await post('/git/trees', {
        base_tree: parent.tree.sha,
        tree: [[catalogPath, JSON.stringify(output, null, 2) + '\n'], [episode.file, markdown]]
          .map(([path, content]) => ({path, mode: '100644', type: 'blob', content}))
      });
      if (!revision(tree.sha)) throw new Error('GitHub không trả về cây tệp mới.');
      const commit = await post('/git/commits', {
        message: 'Publish ' + episode.id, tree: tree.sha, parents: [sha]
      });
      if (!revision(commit.sha)) throw new Error('GitHub không trả về mã commit.');
      try {
        const ref = await call(repo + '/git/refs/heads/main', {
          method: 'PATCH', body: {sha: commit.sha, force: false}
        });
        if (ref?.object?.sha !== commit.sha) throw new Error('Chưa xác nhận được commit trên nhánh main.');
        return {catalog: indexCatalog(output), sha: commit.sha};
      } catch (error) {
        if (![409, 422].includes(error.status) || await head() === sha) throw error;
      }
    }
    throw new Error('Nhánh main thay đổi liên tục. Hãy bấm Upload lại để dùng mục lục mới nhất.');
  }

  return {authenticate, publish};
}

export async function onPublicPages(source, request = fetch) {
  const stamp = Date.now().toString(36);
  const options = {cache: 'no-store', signal: AbortSignal.timeout(10000)};
  const at = path => new URL(path + '?upload-check=' + stamp, root);
  const catalog = await request(at(catalogPath), options);
  if (!catalog.ok || !sameEpisode(indexCatalog(await catalog.json()).byId.get(source.episode.id), source.episode, source)) {
    return false;
  }
  const markdown = await request(at(source.episode.file), options);
  return markdown.ok && await markdown.text() === source.markdown;
}
