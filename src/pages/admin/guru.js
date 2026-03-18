import { supabase } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { DataTable } from '../../components/table.js';
import { openModal, closeModal, confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';

export async function renderGuru(container) {
  const content = renderLayout(container, {
    title: 'Data Guru',
    subtitle: 'Kelola data guru dan penugasan mengajar',
    actions: `
      <a href="#/admin/users" class="btn btn-secondary btn-sm"><i class="ph ph-plus"></i> Tambah Guru (via Pengguna)</a>
    `,
  });

  content.innerHTML = `<div class="card" id="guru-table-card"><div class="loading-overlay"><div class="spinner"></div></div></div>`;

  let tableInstance;
  let allData = [];
  let mapelList = [];
  let kelasList = [];

  async function loadData() {
    // Ambil guru (profil dengan role guru atau wali_kelas)
    const { data: guruData, error } = await supabase
      .from('profiles')
      .select('*')
      .in('role', ['guru', 'wali_kelas', 'kepala_sekolah'])
      .order('full_name');

    if (error) { toast.error('Gagal Memuat Guru', error.message); return; }
    
    // Ambil semua mapel & kelas untuk dropdown modal penugasan
    const [mapelRes, kelasRes, penugasanRes, wkRes] = await Promise.all([
      supabase.from('mata_pelajaran').select('id,nama').order('nama'),
      supabase.from('kelas').select('id,nama,tahun_ajaran').order('tingkat').order('nama'),
      supabase.from('guru_mapel_kelas').select('guru_id, mapel:mapel_id(nama), kelas:kelas_id(nama)'),
      supabase.from('wali_kelas').select('guru_id, kelas:kelas_id(nama)')
    ]);

    mapelList = mapelRes.data || [];
    kelasList = kelasRes.data || [];
    
    const penugasanMap = {};
    (penugasanRes.data || []).forEach(p => {
      if (!penugasanMap[p.guru_id]) penugasanMap[p.guru_id] = [];
      penugasanMap[p.guru_id].push(`${p.mapel?.nama} - ${p.kelas?.nama}`);
    });
    (wkRes.data || []).forEach(w => {
      if (!penugasanMap[w.guru_id]) penugasanMap[w.guru_id] = [];
      penugasanMap[w.guru_id].unshift(`<strong>Wali Kelas ${w.kelas?.nama}</strong>`);
    });

    allData = (guruData || []).map(g => ({
      ...g,
      penugasan: penugasanMap[g.id] || []
    }));

    const columns = [
      { label: '#', render: (r, i, idx) => idx + 1 },
      { label: 'NIP', render: r => r.nip || '-' },
      { label: 'Nama Lengkap', key: 'full_name' },
      { label: 'Role', render: r => `<span class="badge ${r.role === 'wali_kelas' ? 'badge-green' : 'badge-yellow'}">${r.role === 'wali_kelas' ? 'Wali Kelas' : 'Guru'}</span>` },
      { label: 'Penugasan Mengajar', render: r => r.penugasan.length > 0 
          ? r.penugasan.slice(0, 2).map(p => `• ${p}`).join('<br>') + (r.penugasan.length > 2 ? `<br><em style="color:var(--gray-500);font-size:12px">... dan ${r.penugasan.length - 2} lainnya</em>` : '') 
          : '<span style="color:var(--gray-500);font-style:italic">Belum ditugaskan</span>' 
      },
      {
        label: 'Aksi',
        render: r => `<button class="btn btn-primary btn-sm atur-btn" data-id="${r.id}" data-name="${r.full_name}">Atur Penugasan</button>`
      },
    ];

    const tableCard = content.querySelector('#guru-table-card');
    if (!tableInstance) {
      tableInstance = new DataTable({ container: tableCard, columns, data: allData });
      tableInstance.render();
    } else {
      tableInstance.setData(allData);
    }

    tableCard.querySelectorAll('.atur-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const guruId = btn.dataset.id;
        const guruName = btn.dataset.name;
        openPenugasanModal(guruId, guruName);
      });
    });
  }

  async function openPenugasanModal(guruId, guruName) {
    // Cek current Wali Kelas state
    const { data: currentWk } = await supabase.from('wali_kelas').select('kelas_id').eq('guru_id', guruId).maybeSingle();

    const modal = openModal({
      title: `Atur Penugasan: ${guruName}`,
      size: 'large', // Need a larger modal
      body: `
        <div style="background:var(--primary-50);padding:16px;border-radius:8px;margin-bottom:20px;border:1px solid var(--primary-100);">
          <label class="form-label" style="color:var(--primary-700);margin-bottom:8px;"><i class="ph ph-star"></i> Jabatan Wali Kelas</label>
          <div style="display:flex;gap:12px;align-items:center;">
             <select class="form-control" id="select-wali-kelas" style="flex:1;">
               <option value="">-- Bukan Wali Kelas --</option>
               ${kelasList.map(k => `<option value="${k.id}" data-tahun="${k.tahun_ajaran}" ${currentWk?.kelas_id === k.id ? 'selected' : ''}>${k.nama} (${k.tahun_ajaran})</option>`).join('')}
             </select>
             <button class="btn btn-primary btn-sm" id="btn-save-wk" style="white-space:nowrap;"><i class="ph ph-floppy-disk"></i> Simpan Wali Kelas</button>
          </div>
        </div>

        <h3 style="font-size:14px;font-weight:600;margin-bottom:12px;color:var(--gray-700);">Penugasan Mata Pelajaran</h3>
        <div style="display:flex;gap:12px;margin-bottom:16px;">
          <div class="form-group" style="flex:1;margin:0">
            <label class="form-label">Mata Pelajaran</label>
            <select class="form-control" id="pilih-mapel">
              <option value="">-- Pilih Mapel --</option>
              ${mapelList.map(m => `<option value="${m.id}">${m.nama}</option>`).join('')}
            </select>
          </div>
          <div class="form-group" style="flex:1;margin:0">
            <label class="form-label">Kelas</label>
            <select class="form-control" id="pilih-kelas">
              <option value="">-- Pilih Kelas --</option>
              ${kelasList.map(k => `<option value="${k.id}" data-tahun="${k.tahun_ajaran}">${k.nama} (${k.tahun_ajaran})</option>`).join('')}
            </select>
          </div>
          <button class="btn btn-primary" id="btn-tambah-penugasan" style="align-self:flex-end;"><i class="ph ph-plus"></i> Tambah Mapel</button>
        </div>
        <div class="table-wrapper">
          <table class="table" id="tabel-penugasan-modal">
            <thead>
              <tr>
                <th>Mata Pelajaran</th>
                <th>Kelas</th>
                <th>Tahun Ajaran</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody><tr><td colspan="4" align="center"><div class="spinner spinner-sm"></div></td></tr></tbody>
          </table>
        </div>
      `,
      footer: `<button class="btn btn-secondary" id="modal-tutup">Tutup</button>`
    });

    modal.querySelector('#modal-tutup').addEventListener('click', () => {
      closeModal();
      loadData(); // Refresh list when closing
    });

    modal.querySelector('#btn-save-wk').addEventListener('click', async () => {
      const select = modal.querySelector('#select-wali-kelas');
      const kId = select.value;
      const tOption = select.options[select.selectedIndex];
      const btn = modal.querySelector('#btn-save-wk');
      btn.disabled = true;

      try {
        if (!kId) {
          // Remove wali kelas
          await supabase.from('wali_kelas').delete().eq('guru_id', guruId);
          // Demote if they have no other classes (handled simply here by checking if they are not ks)
          const { data: p } = await supabase.from('profiles').select('role').eq('id', guruId).single();
          if (p && p.role === 'wali_kelas') await supabase.from('profiles').update({ role: 'guru' }).eq('id', guruId);
          toast.success('Disimpan', 'Status wali kelas dicabut.');
        } else {
          await supabase.from('wali_kelas').upsert({
            kelas_id: kId,
            guru_id: guruId,
            tahun_ajaran: tOption.dataset.tahun
          }, { onConflict: 'kelas_id, tahun_ajaran' });
          
          const { data: p } = await supabase.from('profiles').select('role').eq('id', guruId).single();
          if (p && p.role === 'guru') await supabase.from('profiles').update({ role: 'wali_kelas' }).eq('id', guruId);
          toast.success('Disimpan', 'Status wali kelas ditugaskan.');
        }
      } catch (e) {
        toast.error('Gagal', e.message);
      } finally {
        btn.disabled = false;
      }
    });

    const tbody = modal.querySelector('#tabel-penugasan-modal tbody');

    // Load existing penugasan
    async function refreshModalList() {
      tbody.innerHTML = `<tr><td colspan="4" align="center"><div class="spinner spinner-sm"></div></td></tr>`;
      const { data, error } = await supabase
        .from('guru_mapel_kelas')
        .select('id, tahun_ajaran, mapel:mapel_id(nama), kelas:kelas_id(nama)')
        .eq('guru_id', guruId);
        
      if (error) {
        tbody.innerHTML = `<tr><td colspan="4" style="color:var(--danger-600)">Gagal memuat: ${error.message}</td></tr>`;
        return;
      }

      if (!data || data.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" align="center" style="color:var(--gray-500)">Belum ada penugasan untuk guru ini.</td></tr>`;
        return;
      }

      tbody.innerHTML = data.map(p => `
        <tr>
          <td>${p.mapel?.nama || '-'}</td>
          <td>${p.kelas?.nama || '-'}</td>
          <td>${p.tahun_ajaran}</td>
          <td><button class="btn btn-danger btn-sm hapus-penugasan-btn" data-id="${p.id}"><i class="ph ph-trash"></i> Hapus</button></td>
        </tr>
      `).join('');

      tbody.querySelectorAll('.hapus-penugasan-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          const { error } = await supabase.from('guru_mapel_kelas').delete().eq('id', btn.dataset.id);
          if (error) toast.error('Gagal Hapus', error.message);
          else {
            toast.success('Dihapus', 'Penugasan berhasil dihapus.');
            refreshModalList();
          }
        });
      });
    }

    // Add new penugasan
    modal.querySelector('#btn-tambah-penugasan').addEventListener('click', async () => {
      const selectMapel = modal.querySelector('#pilih-mapel');
      const selectKelas = modal.querySelector('#pilih-kelas');
      const mapel_id = selectMapel.value;
      const kelas_id = selectKelas.value;
      
      if (!mapel_id || !kelas_id) {
        toast.warning('Input Kurang', 'Pilih Mapel dan Kelas terlebih dahulu.');
        return;
      }

      const optKelas = selectKelas.options[selectKelas.selectedIndex];
      const tahun_ajaran = optKelas.dataset.tahun;

      const btn = modal.querySelector('#btn-tambah-penugasan');
      btn.disabled = true;

      const { error } = await supabase.from('guru_mapel_kelas').insert({
        guru_id: guruId,
        mapel_id,
        kelas_id,
        tahun_ajaran
      });

      if (error) {
        toast.error('Gagal Tambah', error.message.includes('unique') ? 'Penugasan ini sudah ada.' : error.message);
      } else {
        toast.success('Berhasil', 'Penugasan baru ditambahkan.');
        refreshModalList();
      }

      btn.disabled = false;
    });

    refreshModalList();
  }

  await loadData();
}
