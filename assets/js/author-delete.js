import {two} from './model.js?v=reading-batch-1';
import {esc} from './ui.js?v=reading-batch-1';
import {deletionEntries, deletionLabels} from './delete-data.js';

export const deletionForm = `
  <details class="author-settings author-advanced" id="delete-panel">
    <summary><strong>Xóa nội dung</strong></summary>
    <form id="delete-content">
      <div class="form-grid">
        <label>Loại nội dung<select name="type">${Object.entries(deletionLabels)
          .map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>
        <label>Mục cần xóa<select name="entry" required></select></label>
      </div>
      <div class="actions"><button type="submit" class="button">Kiểm tra trước khi xóa</button></div>
      <p class="form-message" role="status"></p>
    </form>
    <dialog class="delete-confirmation" id="delete-confirmation" aria-labelledby="delete-heading" aria-describedby="delete-impact">
      <h2 id="delete-heading"></h2>
      <p id="delete-impact"></p>
      <p class="muted">Nội dung bị xóa khỏi website sau khi GitHub Pages cập nhật. Có thể khôi phục từ lịch sử Git.</p>
      <form method="dialog" class="actions">
        <button class="button" value="cancel" autofocus>Hủy</button>
        <button class="button delete-button" value="confirm">Xác nhận xóa</button>
      </form>
    </dialog>
  </details>`;

export function bindDeletion({book, getCatalog, getClient, bindSave, updateCatalog, onSeriesDeleted, addLink}) {
  const form = document.querySelector('#delete-content');
  const type = form.elements.namedItem('type');
  const entry = form.elements.namedItem('entry');
  const button = form.querySelector('button[type=submit]');
  const dialog = document.querySelector('#delete-confirmation');

  function refresh() {
    const previous = entry.value;
    const entries = type.value === 'series' ? [book] : deletionEntries(getCatalog(), type.value);
    entry.innerHTML = '<option value="">' + (entries.length ? 'Chọn nội dung…' : 'Chưa có nội dung') + '</option>' +
      entries.map(item => {
        const context = item.arc ? 'ARC ' + two(item.arc.number) : item.group?.title;
        const prefix = context ? context + ' · Tập ' + two(item.number) + ' · ' :
          type.value === 'arc' ? 'ARC ' + two(item.number) + ' · ' :
          type.value === 'part' ? 'Phần ' + item.roman + ' · ' : '';
        return `<option value="${esc(item.id)}">${esc(prefix + item.title)}</option>`;
      }).join('');
    if (entries.some(item => item.id === previous)) entry.value = previous;
    entry.disabled = !entries.length;
    button.disabled = !entry.value;
  }

  type.addEventListener('change', () => { entry.value = ''; refresh(); });
  entry.addEventListener('change', () => { button.disabled = !entry.value; });

  bindSave(form, async ({type, entry}, status) => {
    status.textContent = 'Đang kiểm tra nội dung trên GitHub…';
    const deletion = await getClient().prepareDeletion(book.id, type, entry);
    const {parts, arcs, groups, episodes, markdown} = deletion.impact;
    const structure = [[parts, 'phần'], [arcs, 'ARC'], [groups, 'nhóm ngoại truyện']]
      .filter(([count]) => count).map(([count, label]) => count + ' ' + label);
    dialog.querySelector('#delete-heading').textContent = 'Xóa “' + deletion.title + '”?';
    dialog.querySelector('#delete-impact').textContent =
      'Sẽ xóa ' + [...structure, episodes + ' tập truyện', markdown + ' tệp Markdown'].join(', ') + '.';
    dialog.returnValue = '';
    dialog.showModal();
    await new Promise(resolve => dialog.addEventListener('close', resolve, {once: true}));
    if (dialog.returnValue !== 'confirm') {
      status.textContent = 'Đã hủy thao tác xóa.';
      return;
    }
    status.textContent = 'Đang lưu thay đổi trên GitHub…';
    const result = await deletion.commit();
    if (type === 'series') {
      onSeriesDeleted(deletion.title, result.sha);
      return;
    }
    updateCatalog(result.catalog);
    status.textContent = 'Đã xóa trên GitHub. Trang công khai sẽ cập nhật sau khi triển khai.';
    addLink(status, 'Xem commit', result.sha);
  }, refresh);

  refresh();
  return {refresh};
}
