/**
 * Toast notification system
 * Usage: toast.success('Tersimpan!', 'Data berhasil disimpan.')
 *        toast.error('Gagal', 'Tidak dapat menyimpan data.')
 *        toast.warning('Perhatian', 'Yakin ingin menghapus?')
 *        toast.info('Info', 'Sedang memuat data...')
 */

const ICONS = {
  success: '✅',
  error: '❌',
  warning: '<i class="ph ph-warning"></i>',
  info: '<i class="ph ph-info"></i>',
};

const TITLES = {
  success: 'Berhasil',
  error: 'Gagal',
  warning: 'Perhatian',
  info: 'Informasi',
};

function show(type, title, message, duration = 4000) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${ICONS[type]}</span>
    <div class="toast-content">
      <div class="toast-title">${title || TITLES[type]}</div>
      ${message ? `<div class="toast-message">${message}</div>` : ''}
    </div>
    <button class="toast-close" aria-label="Tutup">×</button>
  `;

  const closeBtn = toast.querySelector('.toast-close');
  closeBtn.addEventListener('click', () => removeToast(toast));

  container.appendChild(toast);

  if (duration > 0) {
    setTimeout(() => removeToast(toast), duration);
  }

  return toast;
}

function removeToast(toast) {
  if (!toast || toast.classList.contains('removing')) return;
  toast.classList.add('removing');
  setTimeout(() => toast.remove(), 300);
}

export const toast = {
  success: (title, message, duration) => show('success', title, message, duration),
  error: (title, message, duration) => show('error', title, message, duration),
  warning: (title, message, duration) => show('warning', title, message, duration),
  info: (title, message, duration) => show('info', title, message, duration),
};
