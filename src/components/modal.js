/**
 * Generic Modal component
 */

let activeModal = null;

export function openModal({ title, body, footer, size = '', onClose } = {}) {
  closeModal();

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal ${size ? 'modal-' + size : ''}">
      <div class="modal-header">
        <h2 class="modal-title">${title || ''}</h2>
        <button class="modal-close" aria-label="Tutup">×</button>
      </div>
      <div class="modal-body">${body || ''}</div>
      ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
    </div>
  `;

  backdrop.querySelector('.modal-close').addEventListener('click', () => {
    closeModal();
    onClose?.();
  });
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      closeModal();
      onClose?.();
    }
  });

  document.body.appendChild(backdrop);
  activeModal = backdrop;
  return backdrop;
}

export function closeModal() {
  if (activeModal) {
    activeModal.remove();
    activeModal = null;
  }
}

/**
 * Confirm dialog
 */
export function confirmDialog({ title, message, confirmText = 'Ya, Hapus', confirmClass = 'btn btn-danger', onConfirm, onCancel } = {}) {
  const modal = openModal({
    title: title || 'Konfirmasi',
    body: `<p style="color:var(--gray-600);font-size:14px;line-height:1.6;">${message || 'Apakah Anda yakin?'}</p>`,
    footer: `
      <button class="btn btn-secondary" id="modal-cancel-btn">Batal</button>
      <button class="${confirmClass}" id="modal-confirm-btn">${confirmText}</button>
    `,
  });

  modal.querySelector('#modal-cancel-btn').addEventListener('click', () => {
    closeModal();
    onCancel?.();
  });
  modal.querySelector('#modal-confirm-btn').addEventListener('click', () => {
    closeModal();
    onConfirm?.();
  });

  return modal;
}
