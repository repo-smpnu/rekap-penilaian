import { supabase } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { getGlobalSettings } from '../../lib/settings.js';
import { DataTable } from '../../components/table.js';
import { openModal, closeModal, confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';

export async function renderKelas(container) {
  const content = renderLayout(container, {
    title: 'Data Kelas',
    subtitle: 'Kelola data kelas dan penugasan wali kelas',
    actions: `<button class="btn btn-primary" id="add-kelas-btn">+ Tambah Kelas</button>`,
  });

  content.innerHTML = `<div class="card" id="kelas-table-card"><div class="loading-overlay"><div class="spinner"></div></div></div>`;

  let tableInstance;
  let allData = [];
  let guruList = [];

  async function loadData() {
    const [kelasRes, guruRes] = await Promise.all([
      supabase.from('kelas').select('*').order('tingkat').order('nama'),
      supabase.from('profiles').select('id,full_name').in('role', ['guru', 'wali_kelas', 'kepala_sekolah']).order('full_name'),
    ]);
    allData = kelasRes.data || [];
    guruList = guruRes.data || [];

    // Load wali kelas for each class
    const { data: wkData } = await supabase.from('wali_kelas').select('kelas_id, guru_id, guru:guru_id(full_name)');
    const wkMap = {};
    const wkIdMap = {};
    (wkData || []).forEach(w => { 
      wkMap[w.kelas_id] = w.guru?.full_name || '-'; 
      wkIdMap[w.kelas_id] = w.guru_id;
    });

    const columns = [
      { label: '#', render: (r, i, idx) => idx + 1 },
      { label: 'Nama Kelas', key: 'nama' },
      { label: 'Tingkat', key: 'tingkat' },
      { label: 'Tahun Ajaran', key: 'tahun_ajaran' },
      { label: 'Wali Kelas', render: r => wkMap[r.id] || '<span class="badge badge-gray">Belum Ditugaskan</span>' },
      {
        label: 'Aksi',
        render: r => `
          <div style="display:flex;gap:6px">
            <button class="btn btn-secondary btn-sm edit-btn" data-id="${r.id}"><i class="ph ph-pencil-simple"></i> Edit</button>
            <button class="btn btn-danger btn-sm delete-btn" data-id="${r.id}" data-name="${r.nama}"><i class="ph ph-trash"></i></button>
          </div>`,
      },
    ];

    const tableCard = content.querySelector('#kelas-table-card');
    if (!tableInstance) {
      tableInstance = new DataTable({ container: tableCard, columns, data: allData });
      tableInstance.render();
    } else {
      tableInstance.setData(allData);
    }

    tableCard.querySelectorAll('.edit-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const kelas = allData.find(k => k.id === btn.dataset.id);
        if (kelas) openKelasModal(kelas, guruList, wkIdMap, loadData);
      });
    });
    tableCard.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        confirmDialog({
          title: 'Hapus Kelas',
          message: `Yakin menghapus kelas <strong>${btn.dataset.name}</strong>?`,
          confirmText: '<i class="ph ph-trash"></i> Ya, Hapus',
          onConfirm: async () => {
            const { error } = await supabase.from('kelas').delete().eq('id', btn.dataset.id);
            if (error) { toast.error('Gagal Hapus', error.message); return; }
            toast.success('Dihapus!', `Kelas "${btn.dataset.name}" berhasil dihapus.`);
            loadData();
          },
        });
      });
    });
  }

  document.getElementById('add-kelas-btn').addEventListener('click', () => openKelasModal(null, guruList, wkIdMap, loadData));
  await loadData();
}

async function openKelasModal(kelas, guruList, wkMap, onSaved) {
  const isEdit = !!kelas;
  const settings = await getGlobalSettings();
  const modal = openModal({
    title: isEdit ? '<i class="ph ph-pencil-simple"></i> Edit Kelas' : '+ Tambah Kelas',
    body: `
      <form id="kelas-form">
        <div class="form-group">
          <label class="form-label">Nama Kelas *</label>
          <input type="text" class="form-control" id="nama" value="${kelas?.nama || ''}" placeholder="Contoh: X IPA 1" required />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Tingkat *</label>
            <select class="form-control" id="tingkat" required>
              ${[7,8,9,10,11,12].map(t => `<option value="${t}" ${kelas?.tingkat == t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Tahun Ajaran *</label>
            <input type="text" class="form-control" id="tahun_ajaran" value="${kelas?.tahun_ajaran || settings.tahun_ajaran}" placeholder="2024/2025" required />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Wali Kelas</label>
          <select class="form-control" id="wali_kelas_id">
            <option value="">-- Belum Ditugaskan --</option>
            ${guruList.map(g => `<option value="${g.id}" ${kelas && wkMap[kelas.id] === g.id ? 'selected' : ''}>${g.full_name}</option>`).join('')}
          </select>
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
      nama: modal.querySelector('#nama').value.trim(),
      tingkat: parseInt(modal.querySelector('#tingkat').value),
      tahun_ajaran: modal.querySelector('#tahun_ajaran').value.trim(),
    };

    if (!payload.nama || !payload.tahun_ajaran) {
      errorEl.textContent = 'Nama dan Tahun Ajaran wajib diisi.';
      errorEl.style.display = 'block';
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = '⏳ Menyimpan...';

    const { data: savedKelas, error } = isEdit
      ? await supabase.from('kelas').update(payload).eq('id', kelas.id).select('id').single()
      : await supabase.from('kelas').insert(payload).select('id').single();

    if (error) {
      errorEl.textContent = error.message;
      errorEl.style.display = 'block';
      toast.error('Gagal', error.message);
      saveBtn.disabled = false;
      saveBtn.textContent = '<i class="ph ph-floppy-disk"></i> Simpan';
      return;
    }

    // Assign Wali Kelas
    const waliKelasId = modal.querySelector('#wali_kelas_id').value;
    if (waliKelasId) {
      await supabase.from('wali_kelas').upsert({ 
        kelas_id: savedKelas.id, 
        guru_id: waliKelasId,
        tahun_ajaran: payload.tahun_ajaran
      }, { onConflict: 'kelas_id, tahun_ajaran' });
      
      // Sync Role
      const { data: profile } = await supabase.from('profiles').select('role').eq('id', waliKelasId).single();
      if (profile && profile.role === 'guru') {
        await supabase.from('profiles').update({ role: 'wali_kelas' }).eq('id', waliKelasId);
      }
    } else {
      const { data: oldWk } = await supabase.from('wali_kelas').select('guru_id').eq('kelas_id', savedKelas.id).maybeSingle();
      await supabase.from('wali_kelas').delete().eq('kelas_id', savedKelas.id);
      
      if (oldWk && oldWk.guru_id) {
        // Check if oldWk still has any classes
        const { data: remainingClasses } = await supabase.from('wali_kelas').select('id').eq('guru_id', oldWk.guru_id).limit(1);
        if (!remainingClasses || remainingClasses.length === 0) {
          const { data: profile } = await supabase.from('profiles').select('role').eq('id', oldWk.guru_id).single();
          if (profile && profile.role === 'wali_kelas') {
            await supabase.from('profiles').update({ role: 'guru' }).eq('id', oldWk.guru_id);
          }
        }
      }
    }

    toast.success('Berhasil!', `Kelas "${payload.nama}" berhasil ${isEdit ? 'diperbarui' : 'ditambahkan'}.`);
    closeModal();
    onSaved?.();
  });
}
