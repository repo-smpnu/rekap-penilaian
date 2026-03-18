import { supabase } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { DataTable } from '../../components/table.js';
import { openModal, closeModal, confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { exportCSV, exportPDF } from '../../components/export.js';

export async function renderSiswa(container) {
  const content = renderLayout(container, {
    title: 'Data Siswa',
    subtitle: 'Kelola data seluruh siswa',
    actions: `
      <button class="btn btn-secondary btn-sm" id="export-csv-btn"><i class="ph ph-file-text"></i> CSV</button>
      <button class="btn btn-secondary btn-sm" id="export-pdf-btn">📑 PDF</button>
      <button class="btn btn-primary" id="add-siswa-btn">+ Tambah Siswa</button>
    `,
  });

  content.innerHTML = `
    <div style="display:flex;gap:12px;margin-bottom:16px;align-items:center;flex-wrap:wrap;">
      <i class="ph ph-funnel" style="color:var(--gray-500);font-size:18px;"></i>
      <select id="filter-kelas" class="form-control" style="max-width:200px">
        <option value="">Semua Kelas</option>
      </select>
      <select id="filter-jk" class="form-control" style="max-width:200px">
        <option value="">Semua Jenis Kelamin</option>
        <option value="L">Laki-laki (L)</option>
        <option value="P">Perempuan (P)</option>
      </select>
    </div>
    <div class="card" id="siswa-table-card">
      <div class="loading-overlay"><div class="spinner"></div></div>
    </div>
  `;

  let kelasList = [];
  let tableInstance;
  let allData = [];

  async function loadData() {
    const [siswaRes, kelasRes] = await Promise.all([
      supabase.from('siswa').select('*, kelas:kelas_id(nama)').order('nama'),
      supabase.from('kelas').select('id,nama').order('nama'),
    ]);

    if (siswaRes.error) { toast.error('Gagal Memuat', siswaRes.error.message); return; }
    kelasList = kelasRes.data || [];
    allData = siswaRes.data || [];

    const columns = [
      { label: '#', render: (r, i, idx) => idx + 1 },
      { label: 'NISN', key: 'nisn' },
      { label: 'Nama Siswa', key: 'nama' },
      { label: 'Kelas', render: r => r.kelas?.nama || '-' },
      { label: 'L/P', render: r => r.jenis_kelamin === 'L' ? '<span class="badge badge-blue">L</span>' : r.jenis_kelamin === 'P' ? '<span class="badge badge-red">P</span>' : '-' },
      { label: 'Tgl. Lahir', render: r => r.tanggal_lahir ? new Date(r.tanggal_lahir).toLocaleDateString('id-ID') : '-' },
      {
        label: 'Aksi',
        render: r => `
          <div style="display:flex;gap:6px">
            <button class="btn btn-secondary btn-sm edit-btn" data-id="${r.id}"><i class="ph ph-pencil-simple"></i> Edit</button>
            <button class="btn btn-danger btn-sm delete-btn" data-id="${r.id}" data-name="${r.nama}"><i class="ph ph-trash"></i></button>
          </div>`,
      },
    ];

    const tableCard = content.querySelector('#siswa-table-card');
    if (!tableInstance) {
      tableInstance = new DataTable({ container: tableCard, columns, data: allData });
      tableInstance.render();
      
      const fKelas = content.querySelector('#filter-kelas');
      fKelas.innerHTML = '<option value="">Semua Kelas</option>' + kelasList.map(k => `<option value="${k.id}">${k.nama}</option>`).join('');
      
      content.querySelector('#filter-kelas').addEventListener('change', filterData);
      content.querySelector('#filter-jk').addEventListener('change', filterData);
    } else {
      filterData();
    }

    bindTableActions(tableCard, allData);
  }

  function filterData() {
    const kId = content.querySelector('#filter-kelas').value;
    const jk = content.querySelector('#filter-jk').value;
    
    let filtered = allData;
    if (kId) filtered = filtered.filter(s => s.kelas_id === kId);
    if (jk) filtered = filtered.filter(s => s.jenis_kelamin === jk);
    
    tableInstance.setData(filtered);
    bindTableActions(content.querySelector('#siswa-table-card'), filtered);
  }

  function bindTableActions(tableCard, data) {
    tableCard.querySelectorAll('.edit-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const siswa = data.find(s => s.id === btn.dataset.id);
        if (siswa) openSiswaModal(siswa, kelasList, loadData);
      });
    });
    tableCard.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        confirmDialog({
          title: 'Hapus Siswa',
          message: `Yakin menghapus siswa <strong>${btn.dataset.name}</strong>? Semua nilai siswa ini juga akan terhapus.`,
          confirmText: '<i class="ph ph-trash"></i> Ya, Hapus',
          onConfirm: async () => {
            const { error } = await supabase.from('siswa').delete().eq('id', btn.dataset.id);
            if (error) { toast.error('Gagal Hapus', error.message); return; }
            toast.success('Dihapus!', `Siswa "${btn.dataset.name}" berhasil dihapus.`);
            loadData();
          },
        });
      });
    });
  }

  document.getElementById('add-siswa-btn').addEventListener('click', () => openSiswaModal(null, kelasList, loadData));
  document.getElementById('export-csv-btn').addEventListener('click', () => {
    exportCSV(allData, [
      { label: 'NISN', key: 'nisn' },
      { label: 'Nama', key: 'nama' },
      { label: 'L/P', key: 'jenis_kelamin' },
      { label: 'Tanggal Lahir', key: 'tanggal_lahir' },
    ], 'data-siswa.csv');
    toast.success('Export Berhasil', 'File CSV telah diunduh.');
  });
  document.getElementById('export-pdf-btn').addEventListener('click', () => {
    exportPDF(allData, [
      { label: 'NISN', key: 'nisn' },
      { label: 'Nama', key: 'nama' },
      { label: 'L/P', key: 'jenis_kelamin' },
    ], 'data-siswa.pdf', 'Data Siswa');
    toast.success('Export Berhasil', 'File PDF telah diunduh.');
  });

  await loadData();
}

function openSiswaModal(siswa, kelasList, onSaved) {
  const isEdit = !!siswa;
  const modal = openModal({
    title: isEdit ? '<i class="ph ph-pencil-simple"></i> Edit Siswa' : '+ Tambah Siswa',
    body: `
      <form id="siswa-form">
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">NISN *</label>
            <input type="text" class="form-control" id="nisn" value="${siswa?.nisn || ''}" placeholder="0012345678" required />
          </div>
          <div class="form-group">
            <label class="form-label">Nama Lengkap *</label>
            <input type="text" class="form-control" id="nama" value="${siswa?.nama || ''}" placeholder="Nama siswa" required />
          </div>
          <div class="form-group">
            <label class="form-label">Kelas</label>
            <select class="form-control" id="kelas_id">
              <option value="">-- Pilih Kelas --</option>
              ${kelasList.map(k => `<option value="${k.id}" ${siswa?.kelas_id === k.id ? 'selected' : ''}>${k.nama}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Jenis Kelamin</label>
            <select class="form-control" id="jenis_kelamin">
              <option value="">-- Pilih --</option>
              <option value="L" ${siswa?.jenis_kelamin === 'L' ? 'selected' : ''}>Laki-laki</option>
              <option value="P" ${siswa?.jenis_kelamin === 'P' ? 'selected' : ''}>Perempuan</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Tanggal Lahir</label>
            <input type="date" class="form-control" id="tanggal_lahir" value="${siswa?.tanggal_lahir || ''}" />
          </div>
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
  modal.querySelector('#modal-save').addEventListener('click', async () => {
    const saveBtn = modal.querySelector('#modal-save');
    const errorEl = modal.querySelector('#form-error');
    errorEl.style.display = 'none';

    const payload = {
      nisn: modal.querySelector('#nisn').value.trim(),
      nama: modal.querySelector('#nama').value.trim(),
      kelas_id: modal.querySelector('#kelas_id').value || null,
      jenis_kelamin: modal.querySelector('#jenis_kelamin').value || null,
      tanggal_lahir: modal.querySelector('#tanggal_lahir').value || null,
    };

    if (!payload.nisn || !payload.nama) {
      errorEl.textContent = 'NISN dan Nama wajib diisi.';
      errorEl.style.display = 'block';
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = '⏳ Menyimpan...';

    const { error } = isEdit
      ? await supabase.from('siswa').update(payload).eq('id', siswa.id)
      : await supabase.from('siswa').insert(payload);

    if (error) {
      const msg = error.message.includes('unique') ? 'NISN sudah terdaftar.' : error.message;
      errorEl.textContent = msg;
      errorEl.style.display = 'block';
      toast.error('Gagal', msg);
      saveBtn.disabled = false;
      saveBtn.textContent = '<i class="ph ph-floppy-disk"></i> Simpan';
      return;
    }

    toast.success('Berhasil!', `Siswa "${payload.nama}" berhasil ${isEdit ? 'diperbarui' : 'ditambahkan'}.`);
    closeModal();
    onSaved?.();
  });
}
