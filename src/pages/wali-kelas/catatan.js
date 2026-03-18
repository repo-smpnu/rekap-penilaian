import { supabase } from '../../lib/supabase.js';
import { getUser } from '../../lib/auth.js';
import { renderLayout } from '../../components/navbar.js';
import { DataTable } from '../../components/table.js';
import { confirmDialog, openModal, closeModal } from '../../components/modal.js';
import { getGlobalSettings } from '../../lib/settings.js';
import { toast } from '../../components/toast.js';

export async function renderWkCatatan(container) {
  const content = renderLayout(container, {
    title: 'Catatan Siswa',
    subtitle: 'Input evaluasi dan catatan per siswa',
  });

  content.innerHTML = `<div class="card" id="catatan-table-card"><div class="loading-overlay"><div class="spinner"></div></div></div>`;

  const user = getUser();
  const settings = await getGlobalSettings();
    
  // Cek kelas assignment
  const { data: wkData } = await supabase.from('wali_kelas').select('kelas:kelas_id(id,nama)').eq('guru_id', user.id).maybeSingle();
  if (!wkData) {
    content.querySelector('#catatan-table-card').innerHTML = `<div class="empty-state" style="padding:40px"><div class="empty-icon"><i class="ph ph-buildings"></i></div><h3>Belum ditugaskan sebagai wali kelas</h3></div>`;
    return;
  }
  const kelasId = wkData.kelas.id;

  let tableInstance;

  async function loadData() {
    // Ambil siswa
    const { data: siswaData } = await supabase.from('siswa').select('id,nama,nisn').eq('kelas_id', kelasId).order('nama');
    
    // Ambil catatan yang sudah ada tahun ini
    const { data: catatanData } = await supabase.from('catatan_siswa').select('*').eq('wali_kelas_id', user.id).eq('tahun_ajaran', settings.tahun_ajaran);

    const catatanMap = {};
    (catatanData || []).forEach(c => {
      catatanMap[`${c.siswa_id}-${c.semester}-${c.tahun_ajaran}`] = c;
    });

    const allData = (siswaData || []).map(s => ({
      ...s,
      catatan: catatanMap[`${s.id}-${settings.semester}-${settings.tahun_ajaran}`]?.catatan || '',
      catatan_id: catatanMap[`${s.id}-${settings.semester}-${settings.tahun_ajaran}`]?.id || null,
    }));

    const columns = [
      { label: '#', render: (r, i, idx) => idx + 1 },
      { label: 'Nama Siswa', key: 'nama' },
      { label: 'NISN', key: 'nisn' },
      { label: 'Catatan', render: r => r.catatan ? `<span style="font-size:12.5px;color:var(--gray-600)">${r.catatan.slice(0, 60)}${r.catatan.length > 60 ? '…' : ''}</span>` : '<span class="badge badge-gray">Belum ada catatan</span>' },
      {
        label: 'Aksi',
        render: r => `<button class="btn btn-primary btn-sm edit-catatan-btn" data-id="${r.id}" data-nama="${r.nama}" data-catatan="${(r.catatan || '').replace(/"/g, '&quot;')}" data-catatan-id="${r.catatan_id || ''}"><i class="ph ph-pencil-simple"></i> ${r.catatan ? 'Edit' : 'Tambah'} Catatan</button>`,
      },
    ];

    const tableCard = content.querySelector('#catatan-table-card');
    if (!tableInstance) {
      tableInstance = new DataTable({ container: tableCard, columns, data: allData });
      tableInstance.render();
    } else {
      tableInstance.setData(allData);
    }

    tableCard.querySelectorAll('.edit-catatan-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        openCatatanModal({
          siswaId: btn.dataset.id,
          nama: btn.dataset.nama,
          catatan: btn.dataset.catatan.replace(/&quot;/g, '"'),
          catatanId: btn.dataset.catatanId || null,
          wkId: user.id,
          settings: settings,
          onSaved: loadData,
        });
      });
    });
  }

  await loadData();
}

function openCatatanModal({ siswaId, nama, catatan, catatanId, wkId, settings, onSaved }) {
  const modal = openModal({
    title: `<i class="ph ph-pencil-simple"></i> Catatan: ${nama}`,
    body: `
      <div style="display:flex;gap:15px;margin-bottom:15px;">
        <div class="form-group" style="flex:1;">
          <label class="form-label">Semester</label>
          <select id="catatan-semester" class="form-control">
            <option value="1" ${settings.semester === 1 ? 'selected' : ''}>1 (Ganjil)</option>
            <option value="2" ${settings.semester === 2 ? 'selected' : ''}>2 (Genap)</option>
          </select>
        </div>
        <div class="form-group" style="flex:1;">
          <label class="form-label">Tahun Ajaran</label>
          <input type="text" class="form-control" id="catatan-ta" value="${settings.tahun_ajaran}" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Catatan Evaluasi *</label>
        <textarea class="form-control" id="catatan-text" rows="5" placeholder="Tulis catatan evaluasi untuk siswa…">${catatan || ''}</textarea>
      </div>
      <div id="form-error" style="display:none;color:var(--danger-600);font-size:13px;padding:10px;background:var(--danger-50);border-radius:6px;"></div>
    `,
    footer: `
      <button class="btn btn-secondary" id="modal-cancel">Batal</button>
      <button class="btn btn-primary" id="modal-save"><i class="ph ph-floppy-disk"></i> Simpan Catatan</button>
    `,
  });

  modal.querySelector('#modal-cancel').addEventListener('click', closeModal);
  modal.querySelector('#modal-save').addEventListener('click', async () => {
    const saveBtn = modal.querySelector('#modal-save');
    const errorEl = modal.querySelector('#form-error');
    errorEl.style.display = 'none';

    const catatanText = modal.querySelector('#catatan-text').value.trim();
    const semester = parseInt(modal.querySelector('#catatan-semester').value);
    const tahun_ajaran = modal.querySelector('#catatan-ta').value.trim();

    if (!catatanText) {
      errorEl.textContent = 'Catatan tidak boleh kosong.';
      errorEl.style.display = 'block';
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = '⏳ Menyimpan...';

    const payload = { siswa_id: siswaId, wali_kelas_id: wkId, semester, tahun_ajaran, catatan: catatanText, updated_at: new Date().toISOString() };
    const { error } = catatanId
      ? await supabase.from('catatan_siswa').update(payload).eq('id', catatanId)
      : await supabase.from('catatan_siswa').insert(payload);

    if (error) {
      errorEl.textContent = error.message;
      errorEl.style.display = 'block';
      toast.error('Gagal Simpan', error.message);
      saveBtn.disabled = false;
      saveBtn.textContent = '<i class="ph ph-floppy-disk"></i> Simpan Catatan';
      return;
    }

    toast.success('Catatan Tersimpan!', `Catatan untuk ${nama} berhasil disimpan.`);
    closeModal();
    onSaved?.();
  });
}
