import {imageFile} from './model.js?v=reading-batch-1';
import {esc} from './ui.js?v=reading-batch-1';

export const artworkSlots = {
  cover: {title: 'Ảnh đại diện', width: 600, height: 800, ratio: '3:4'},
  banner: {title: 'Ảnh nền', width: 1440, height: 810, ratio: '16:9'}
};

const maxBytes = 15 * 1024 * 1024;
const encodedTypes = {'image/webp': 'webp', 'image/jpeg': 'jpg'};

export function artworkFields() {
  return `<fieldset class="artwork-fields">
    <legend>Ảnh truyện <span>Không bắt buộc</span></legend>
    <p class="muted">JPG, PNG hoặc WebP. Tối đa 15 MB mỗi ảnh.</p>
    <div class="artwork-grid">${Object.entries(artworkSlots).map(([key, slot]) => `
      <div class="artwork-choice" data-artwork="${key}">
        <label><strong>${esc(slot.title)}</strong> <span class="muted">· ${slot.ratio}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp">
        </label>
        <div class="artwork-preview artwork-preview--${key}">
          <img alt="Xem trước ${slot.title.toLowerCase()}" hidden><span>Chưa chọn ảnh</span>
        </div>
        <label class="artwork-position" hidden>Vị trí cắt
          <input type="range" min="0" max="100" value="50">
        </label>
        <div class="actions"><button type="button" class="button" hidden>Bỏ ảnh vừa chọn</button></div>
        <p class="muted" role="status"></p>
      </div>`).join('')}</div>
  </fieldset>`;
}

async function verifyFormat(file) {
  if (!file.size || file.size > maxBytes) throw new Error('Ảnh cần có dung lượng từ 1 byte đến 15 MB.');
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const magic = String.fromCharCode(...header);
  const valid = magic.startsWith('\x89PNG\r\n\x1a\n') ||
    magic.startsWith('\xff\xd8\xff') || (magic.startsWith('RIFF') && magic.slice(8) === 'WEBP');
  if (!valid) throw new Error('Hãy chọn ảnh JPG, PNG hoặc WebP hợp lệ.');
}

export function cropBounds(width, height, ratio, position) {
  const cropWidth = Math.min(width, height * ratio);
  const cropHeight = Math.min(height, width / ratio);
  return [(width - cropWidth) * position, (height - cropHeight) * position, cropWidth, cropHeight];
}

async function encodeImage(image, slot, position) {
  const canvas = document.createElement('canvas');
  canvas.width = slot.width;
  canvas.height = slot.height;
  const drawing = canvas.getContext('2d');
  if (!drawing) throw new Error('Trình duyệt chưa xử lý được ảnh.');
  const bounds = cropBounds(image.naturalWidth, image.naturalHeight, slot.width / slot.height, position);
  drawing.fillStyle = '#171417';
  drawing.fillRect(0, 0, slot.width, slot.height);
  drawing.drawImage(image, ...bounds, 0, 0, slot.width, slot.height);
  const encode = type => new Promise(resolve => canvas.toBlob(resolve, type, 0.86));
  let blob = await encode('image/webp');
  if (!blob || !encodedTypes[blob.type]) blob = await encode('image/jpeg');
  if (!blob || !encodedTypes[blob.type]) throw new Error('Không thể tạo tệp ảnh cho website.');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return {extension: encodedTypes[blob.type], content: btoa(binary)};
}

function bindSlot(container, slot, existingPath) {
  const input = container.querySelector('input[type="file"]');
  const preview = container.querySelector('img');
  const empty = container.querySelector('.artwork-preview span');
  const slider = container.querySelector('input[type="range"]');
  const clear = container.querySelector('button');
  const status = container.querySelector('[role="status"]');
  let existing = imageFile(existingPath);
  let image;
  let objectUrl;
  let pending;
  let selection = 0;
  let error;

  function updatePreview() {
    const src = objectUrl ?? existing?.href;
    if (src) preview.src = src;
    else preview.removeAttribute('src');
    const position = slider.value + '%';
    preview.style.objectPosition = position + ' ' + position;
    preview.hidden = !src;
    empty.hidden = Boolean(src);
    clear.hidden = !image && !error;
    slider.closest('label').hidden = !image ||
      Math.abs(image.naturalWidth / image.naturalHeight - slot.width / slot.height) < 0.005;
  }

  function reset(path = existingPath, clearInput = true) {
    selection++;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    existingPath = path;
    existing = imageFile(path);
    image = objectUrl = pending = error = undefined;
    slider.value = 50;
    if (clearInput) input.value = '';
    status.textContent = '';
    updatePreview();
  }

  input.addEventListener('change', () => {
    const file = input.files[0];
    if (!file) return;
    reset(existingPath, false);
    const sequence = selection;
    pending = (async () => {
      let url;
      try {
        await verifyFormat(file);
        url = URL.createObjectURL(file);
        const decoded = new Image();
        decoded.src = url;
        await decoded.decode();
        if (!decoded.naturalWidth || decoded.naturalWidth * decoded.naturalHeight > 40000000) {
          throw new Error('Ảnh cần nhỏ hơn 40 megapixel.');
        }
        if (sequence !== selection) return;
        image = decoded;
        objectUrl = url;
        status.textContent = 'Ảnh sẵn sàng tải lên.';
      } catch (failure) {
        if (sequence !== selection) return;
        error = new Error(failure instanceof DOMException ? 'Không đọc được tệp ảnh này.' : failure.message);
        status.textContent = error.message;
      } finally {
        if (url && url !== objectUrl) URL.revokeObjectURL(url);
        if (sequence === selection) updatePreview();
      }
    })();
  });
  slider.addEventListener('input', updatePreview);
  clear.addEventListener('click', () => reset());
  updatePreview();

  return {
    reset,
    async encode() {
      await pending;
      if (error) throw error;
      if (!image) return null;
      return encodeImage(image, slot, Number(slider.value) / 100);
    }
  };
}

export function bindArtwork(form, current = {}) {
  const slots = Object.entries(artworkSlots).map(([key, slot]) => [
    key, bindSlot(form.querySelector(`[data-artwork="${key}"]`), slot, current[key])
  ]);
  return {
    reset(novel = {}) {
      for (const [key, editor] of slots) editor.reset(novel[key] ?? '');
    },
    async encode() {
      const files = await Promise.all(slots.map(async ([key, editor]) => [key, await editor.encode()]));
      return Object.fromEntries(files.filter(([, image]) => image));
    }
  };
}
