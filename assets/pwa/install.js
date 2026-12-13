(() => {
  'use strict';
  const home = new URL('../../', document.currentScript.src);
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register(new URL('sw.js', home), {scope: home.pathname})
      .catch(() => { /* The site remains usable if offline storage is unavailable. */ });
  }
  const main = document.querySelector('#main');
  if (!main) return;
  const bar = document.createElement('aside');
  bar.className = 'pwa-bar shell';
  bar.setAttribute('aria-label', 'Cài ứng dụng và đọc ngoại tuyến');
  bar.innerHTML = `
    <div class="pwa-bar-inner">
      <details data-install>
        <summary class="button">Cài ứng dụng</summary>
        <div class="pwa-install-panel">
          <button class="button primary" type="button" data-prompt hidden>Cài Karashi Chronicles</button>
          <p data-steps></p>
          <p>Để đọc khi mất mạng, hãy mở tập trong ứng dụng ít nhất một lần khi có mạng.</p>
          <p>Tiến độ đọc lưu trên thiết bị, không tự đồng bộ giữa các máy.</p>
        </div>
      </details>
      <span data-offline role="status" hidden>Không tải được dữ liệu mới. Bạn có thể đọc lại các tập đã lưu trên thiết bị.</span>
    </div>`;
  main.before(bar);
  const panel = bar.querySelector('[data-install]');
  const button = bar.querySelector('[data-prompt]');
  const status = bar.querySelector('[data-offline]');
  const steps = bar.querySelector('[data-steps]');
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  steps.textContent = ios
    ? 'Mở trang trong Safari → Chia sẻ → Thêm vào MH chính. Bật “Mở dưới dạng ứng dụng web” nếu có, rồi bấm Thêm.'
    : /Android/.test(ua)
      ? 'Mở trang trong Chrome → ⋮ → Thêm vào màn hình chính hoặc Cài đặt ứng dụng.'
      : 'Mở trang trong Chrome hoặc Edge, rồi chọn biểu tượng cài đặt trên thanh địa chỉ hoặc mục Cài ứng dụng trong menu trình duyệt.';
  let pending;
  let usingOfflineCopy = false;
  function refresh() {
    panel.hidden = standalone();
    status.hidden = navigator.onLine && !usingOfflineCopy;
    bar.hidden = panel.hidden && status.hidden;
    button.hidden = !pending;
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    pending = event;
    refresh();
  });
  button.addEventListener('click', async () => {
    if (!pending) return;
    const request = pending;
    pending = undefined;
    refresh();
    try {
      await request.prompt();
      const result = await request.userChoice;
      if (result.outcome === 'accepted') panel.open = false;
    } catch { /* The instructions stay available as a fallback. */ }
  });
  window.addEventListener('appinstalled', () => {
    pending = undefined;
    panel.hidden = true;
    status.hidden = navigator.onLine && !usingOfflineCopy;
    bar.hidden = status.hidden;
  });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', event => {
      if (event.data?.type !== 'KARASHI_USING_OFFLINE_COPY') return;
      usingOfflineCopy = true;
      refresh();
    });
  }
  window.addEventListener('online', () => { usingOfflineCopy = false; refresh(); });
  window.addEventListener('offline', refresh);
  refresh();
})();
