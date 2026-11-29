try {
  const saved = JSON.parse(localStorage.getItem('karashi-chronicles:settings') || '{}');
  if (['dark', 'light', 'sepia'].includes(saved?.theme)) {
    document.documentElement.dataset.theme = saved.theme;
  }
} catch {
  // Use the default theme if storage is unavailable.
}
