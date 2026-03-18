import { supabase } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { DataTable } from '../../components/table.js';
import { openModal, closeModal, confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';

export async function renderMapel(container) {
  const content = renderLayout(container, {
    title: 'Mata Pelajaran',
    subtitle: 'Kelola daftar mata pelajaran',
    actions: `<button class="btn btn-primary" id="add-mapel-btn">+ Tambah Mapel</button>`,
  });

  content.innerHTML = `<div class="card" id="mapel-table-card"><div class="loading-overlay"><div class="spinner"></div></div></div>`;

  let tableInstance;
  let allData = [];

  async function loadData() {
    const { data, error } = await supabase.from('mata_pelajaran').select('*').order('nama');
    if (error) { toast.error('Gagal Memuat', error.message); return; }
    allData = data || [];

    const columns = [
      { label: '#', render: (r, i, idx) => idx + 1 },
      { label: 'Kode', render: r => r.kode ? `<span class="badge badge-blue">${r.kode}</span>` : '-' },
      { label: 'Nama Mata Pelajaran', key: 'nama' },
      {
        label: 'Aksi',
        render: r => `
          <div style="display:flex;gap:6px">
            <button class="btn btn-secondary btn-sm edit-btn" data-id="${r.id}"><i class="ph ph-pencil-simple"></i> Edit</button>
            <button class="btn btn-danger btn-sm delete-btn" data-id="${r.id}" data-name="${r.nama}"><i class="ph ph-trash"></i></button>
          </div>`,
      },
    ];

    const tableCard = content.querySelector('#mapel-table-card');
    if (!tableInstance) {
      tableInstance = new DataTable({ container: tableCard, columns, data: allData });
      tableInstance.render();
    } else {
      tableInstance.setData(allData);
    }

    tableCard.querySelectorAll('.edit-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mapel = allData.find(m => m.id === btn.dataset.id);
        if (mapel) openMapelModal(mapel, loadData);
      });
    });
    tableCard.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        confirmDialog({
          title: 'Hapus Mata Pelajaran',
          message: `Yakin menghapus mata pelajaran <strong>${btn.dataset.name}</strong>?`,
          confirmText: '<i class="ph ph-trash"></i> Ya, Hapus',
          onConfirm: async () => {
            const { error } = await supabase.from('mata_pelajaran').delete().eq('id', btn.dataset.id);
            if (error) { toast.error('Gagal Hapus', error.message); return; }
            toast.success('Dihapus!', `Mata pelajaran "${btn.dataset.name}" berhasil dihapus.`);
            loadData();
          },
        });
      });
    });
  }

  document.getElementById('add-mapel-btn').addEventListener('click', () => openMapelModal(null, loadData));
  await loadData();
}

function openMapelModal(mapel, onSaved) {
  const isEdit = !!mapel;
  const modal = openModal({
    title: isEdit ? '<i class="ph ph-pencil-simple"></i> Edit Mata Pelajaran' : '+ Tambah Mata Pelajaran',
    body: `
      <form id="mapel-form">
        <div class="form-group">
          <label class="form-label">Nama Mata Pelajaran *</label>
          <input type="text" class="form-control" id="nama" value="${mapel?.nama || ''}" placeholder="Contoh: Matematika" required />
        </div>
        <div class="form-group">
          <label class="form-label">Kode Mapel</label>
          <input type="text" class="form-control" id="kode" value="${mapel?.kode || ''}" placeholder="Contoh: MTK" style="text-transform:uppercase" />
        </div>
        <div id="form-error" style="display:none;color:var(--danger-600);font-size:13px;padding:10px;background:var(--danger-50);border-radius:6px;"></div>
      </form>
    `,
    footer: `
      <button class="btn btn-secondary" id="modal-cancel">Batal</button>
      <button class="btn btn-primary" id="modal-save"><i class="ph ph-floppy-disk"></i> Simpan</button>
    `,
  });

  modal.querySelector('#modal-cancel').addEventListener('click', closeModal);
  modal.querySelector('#kode').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase(); });
  modal.querySelector('#modal-save').addEventListener('click', async () => {
    const saveBtn = modal.querySelector('#modal-save');
    const errorEl = modal.querySelector('#form-error');
    errorEl.style.display = 'none';

    const nama = modal.querySelector('#nama').value.trim();
    const kode = modal.querySelector('#kode').value.trim() || null;

    if (!nama) {
      errorEl.textContent = 'Nama mata pelajaran wajib diisi.';
      errorEl.style.display = 'block';
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = '⏳ Menyimpan...';

    const { error } = isEdit
      ? await supabase.from('mata_pelajaran').update({ nama, kode }).eq('id', mapel.id)
      : await supabase.from('mata_pelajaran').insert({ nama, kode });

    if (error) {
      errorEl.textContent = error.message;
      errorEl.style.display = 'block';
      toast.error('Gagal', error.message);
      saveBtn.disabled = false;
      saveBtn.textContent = '<i class="ph ph-floppy-disk"></i> Simpan';
      return;
    }

    toast.success('Berhasil!', `Mata pelajaran "${nama}" berhasil ${isEdit ? 'diperbarui' : 'ditambahkan'}.`);
    closeModal();
    onSaved?.();
  });
}
