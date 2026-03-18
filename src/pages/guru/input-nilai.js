import { supabase } from '../../lib/supabase.js';
import { getUser } from '../../lib/auth.js';
import { renderLayout } from '../../components/navbar.js';
import { toast } from '../../components/toast.js';
import { getGlobalSettings } from '../../lib/settings.js';

export async function renderInputNilai(container) {
  const content = renderLayout(container, {
    title: 'Input Nilai',
    subtitle: 'Masukkan dan kelola nilai siswa untuk mata pelajaran yang Anda ampu',
  });
  
  const settings = await getGlobalSettings();

  content.innerHTML = `
    <div class="card" style="margin-bottom:20px">
      <div class="card-body" style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-end;">
        <div class="form-group" style="margin:0;flex:1;min-width:200px">
          <label class="form-label">Pilih Penugasan (Mapel - Kelas)</label>
          <select class="form-control" id="select-penugasan">
            <option value="">-- Pilih Mapel & Kelas --</option>
          </select>
        </div>
        <div class="form-group" style="margin:0;min-width:120px">
          <label class="form-label">Semester</label>
          <select class="form-control" id="select-semester">
            <option value="1" \${settings.semester === 1 ? 'selected' : ''}>Semester 1</option>
            <option value="2" \${settings.semester === 2 ? 'selected' : ''}>Semester 2</option>
          </select>
        </div>
        <button class="btn btn-primary" id="btn-tampilkan">Tampilkan Siswa</button>
      </div>
    </div>
    
    <div id="nilai-container">
      <div class="empty-state">
        <div class="empty-icon">👆</div>
        <h3>Pilih Penugasan</h3>
        <p>Pilih mata pelajaran dan kelas di atas untuk mulai menginput nilai.</p>
      </div>
    </div>
  `;

  const selectPenugasan = content.querySelector('#select-penugasan');
  const selectSemester = content.querySelector('#select-semester');
  const btnTampilkan = content.querySelector('#btn-tampilkan');
  const nilaiContainer = content.querySelector('#nilai-container');

  const userId = getUser()?.id;
  let currentBobot = { harian: 10, tugas: 30, pts: 30, pas: 30 }; // Default

  // Load penugasan & bobot
  const [penugasanRes, bobotRes] = await Promise.all([
    supabase.from('guru_mapel_kelas')
      .select('id, tahun_ajaran, mapel_id, kelas_id, mapel:mapel_id(nama), kelas:kelas_id(nama)')
      .eq('guru_id', userId)
      .eq('tahun_ajaran', settings.tahun_ajaran)
      .order('tahun_ajaran', { ascending: false }),
    supabase.from('bobot_nilai').select('*').order('tahun_ajaran', { ascending: false }).limit(1)
  ]);

  if (bobotRes.data?.[0]) {
    const b = bobotRes.data[0];
    currentBobot = { harian: b.bobot_harian, tugas: b.bobot_tugas, pts: b.bobot_pts, pas: b.bobot_pas };
  }

  const penugasanList = penugasanRes.data || [];
  penugasanList.forEach((p, i) => {
    selectPenugasan.innerHTML += `<option value="${i}">${p.mapel?.nama} — ${p.kelas?.nama} (${p.tahun_ajaran})</option>`;
  });

  btnTampilkan.addEventListener('click', loadSiswaList);

  async function loadSiswaList() {
    const sIdx = selectPenugasan.value;
    if (sIdx === '') {
      toast.warning('Pilih Penugasan', 'Harap pilih mata pelajaran dan kelas terlebih dahulu.');
      return;
    }

    const penugasan = penugasanList[sIdx];
    const semester = parseInt(selectSemester.value);
    
    nilaiContainer.innerHTML = `<div class="card"><div class="card-body"><div class="loading-overlay"><div class="spinner"></div></div></div></div>`;

    const [siswaRes, nilaiRes] = await Promise.all([
      supabase.from('siswa').select('id, nama, nisn').eq('kelas_id', penugasan.kelas_id).order('nama'),
      supabase.from('nilai').select('*')
        .eq('kelas_id', penugasan.kelas_id)
        .eq('mapel_id', penugasan.mapel_id)
        .eq('semester', semester)
        .eq('tahun_ajaran', penugasan.tahun_ajaran)
    ]);

    const siswaData = siswaRes.data || [];
    const nilaiData = nilaiRes.data || [];
    const nilaiMap = {};
    nilaiData.forEach(n => { nilaiMap[n.siswa_id] = n; });

    if (siswaData.length === 0) {
      nilaiContainer.innerHTML = `<div class="card"><div class="empty-state" style="padding:40px"><div class="empty-icon"><i class="ph ph-users"></i></div><h3>Kelas Kosong</h3><p>Tidak ada siswa di kelas ini.</p></div></div>`;
      return;
    }

    renderTable(siswaData, nilaiMap, penugasan, semester);
  }

  function renderTable(siswaData, nilaiMap, penugasan, semester) {
    const isInactiveSemester = semester !== settings.semester;
    const lockPts = settings.kunci_pts || isInactiveSemester;
    const lockPas = settings.kunci_pas || isInactiveSemester;
    const lockHarianTugas = isInactiveSemester;

    let alertHtml = '';
    if (isInactiveSemester) {
      alertHtml = `<div style="padding:10px;background:var(--warning-50);color:var(--warning-700);border:1px solid var(--warning-200);border-radius:var(--radius-sm);margin-bottom:12px;display:flex;align-items:center;gap:8px;"><i class="ph ph-warning-circle"></i> <strong>Peringatan Semester Tidak Aktif:</strong> Anda sedang melihat data dari semester lampau/terkunci. Seluruh pengisian nilai dibekukan.</div>`;
    } else if (settings.kunci_pts || settings.kunci_pas) {
      alertHtml = `<div style="padding:10px;background:var(--primary-50);color:var(--primary-700);border:1px solid var(--primary-200);border-radius:var(--radius-sm);margin-bottom:12px;display:flex;align-items:center;gap:8px;"><i class="ph ph-lock-key"></i> <strong>Input Nilai Dibatasi Admin:</strong> Beberapa kolom nilai (seperti PTS/PAS) telah ditutup oleh administrator.</div>`;
    }

    nilaiContainer.innerHTML = `
      ${alertHtml}
      <div style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;background:var(--info-50);padding:10px 16px;border-radius:var(--radius-sm);border:1px solid var(--info-500);color:var(--info-600);font-size:13px;">
        <div><i class="ph ph-info"></i> Nilai Akhir dihitung otomatis berdasarkan bobot: <strong>Harian ${currentBobot.harian}%, Tugas ${currentBobot.tugas}%, PTS ${currentBobot.pts}%, PAS ${currentBobot.pas}%</strong>.</div>
        <button class="btn btn-primary btn-sm" id="btn-simpan-semua" ${isInactiveSemester ? 'disabled style="opacity:0.6;background:var(--gray-400);border-color:var(--gray-400);cursor:not-allowed;"' : ''}><i class="ph ph-floppy-disk"></i> Simpan Semua Perubahan</button>
      </div>
      <div class="card">
        <div class="table-wrapper" style="max-height:65vh;overflow-y:auto;">
          <table class="table" style="min-width:800px">
            <thead style="position:sticky;top:0;z-index:10;box-shadow:0 1px 2px rgba(0,0,0,0.05);">
              <tr>
                <th>No</th>
                <th>Siswa</th>
                <th style="width:105px">Harian ${lockHarianTugas ? '🔒' : ''}</th>
                <th style="width:105px">Tugas ${lockHarianTugas ? '🔒' : ''}</th>
                <th style="width:105px">PTS ${lockPts ? '🔒' : ''}</th>
                <th style="width:105px">PAS ${lockPas ? '🔒' : ''}</th>
                <th style="width:90px;text-align:center">N. Akhir</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody id="tbody-nilai">
              ${siswaData.map((s, i) => {
                const n = nilaiMap[s.id] || {};
                return `
                  <tr data-siswa-id="${s.id}">
                    <td>${i + 1}</td>
                    <td>
                      <div style="font-weight:600;color:var(--gray-800)">${s.nama}</div>
                      <div style="font-size:12px;color:var(--gray-500)">${s.nisn}</div>
                    </td>
                    <td><input type="number" class="form-control input-nilai" data-jenis="nilai_harian" value="${n.nilai_harian ?? ''}" min="0" max="100" ${lockHarianTugas ? 'disabled title="Akses Ditutup"' : ''} /></td>
                    <td><input type="number" class="form-control input-nilai" data-jenis="nilai_tugas" value="${n.nilai_tugas ?? ''}" min="0" max="100" ${lockHarianTugas ? 'disabled title="Akses Ditutup"' : ''} /></td>
                    <td><input type="number" class="form-control input-nilai" data-jenis="nilai_pts" value="${n.nilai_pts ?? ''}" min="0" max="100" ${lockPts ? 'disabled title="Akses Ditutup Admin"' : ''} /></td>
                    <td><input type="number" class="form-control input-nilai" data-jenis="nilai_pas" value="${n.nilai_pas ?? ''}" min="0" max="100" ${lockPas ? 'disabled title="Akses Ditutup Admin"' : ''} /></td>
                    <td style="text-align:center"><strong class="calc-akhir" style="font-size:15px;color:var(--gray-900)">${n.nilai_akhir ?? '-'}</strong></td>
                    <td class="status-cell">
                      ${n.id ? '<span class="badge badge-green">Tersimpan</span>' : '<span class="badge badge-gray">Kosong</span>'}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const tbody = nilaiContainer.querySelector('#tbody-nilai');

    // Auto calculate on input
    tbody.querySelectorAll('.input-nilai').forEach(input => {
      input.addEventListener('input', (e) => {
        let val = parseFloat(e.target.value);
        if (val < 0) e.target.value = 0;
        if (val > 100) e.target.value = 100;
        
        const tr = e.target.closest('tr');
        const h = parseFloat(tr.querySelector('[data-jenis="nilai_harian"]').value) || 0;
        const t = parseFloat(tr.querySelector('[data-jenis="nilai_tugas"]').value) || 0;
        const pts = parseFloat(tr.querySelector('[data-jenis="nilai_pts"]').value) || 0;
        const pas = parseFloat(tr.querySelector('[data-jenis="nilai_pas"]').value) || 0;

        const akhir = (
          h * (currentBobot.harian / 100) +
          t * (currentBobot.tugas / 100) +
          pts * (currentBobot.pts / 100) +
          pas * (currentBobot.pas / 100)
        );

        const isEmpty = !tr.querySelector('[data-jenis="nilai_harian"]').value && 
                        !tr.querySelector('[data-jenis="nilai_tugas"]').value && 
                        !tr.querySelector('[data-jenis="nilai_pts"]').value && 
                        !tr.querySelector('[data-jenis="nilai_pas"]').value;

        tr.querySelector('.calc-akhir').textContent = isEmpty ? '-' : akhir.toFixed(2);
        
        const statusCell = tr.querySelector('.status-cell');
        statusCell.innerHTML = `<span class="badge badge-yellow">Belum Disimpan</span>`;
      });
    });

    // Save All
    nilaiContainer.querySelector('#btn-simpan-semua').addEventListener('click', async () => {
      const btn = nilaiContainer.querySelector('#btn-simpan-semua');
      btn.disabled = true;
      btn.textContent = '⏳ Menyimpan...';

      const upserts = [];
      const trs = tbody.querySelectorAll('tr');

      trs.forEach(tr => {
        const vHarian = tr.querySelector('[data-jenis="nilai_harian"]').value;
        const vTugas  = tr.querySelector('[data-jenis="nilai_tugas"]').value;
        const vPts    = tr.querySelector('[data-jenis="nilai_pts"]').value;
        const vPas    = tr.querySelector('[data-jenis="nilai_pas"]').value;

        // Skip completely empty rows
        if (!vHarian && !vTugas && !vPts && !vPas) return;

        upserts.push({
          siswa_id: tr.dataset.siswaId,
          mapel_id: penugasan.mapel_id,
          kelas_id: penugasan.kelas_id,
          guru_id: userId,
          semester: semester,
          tahun_ajaran: penugasan.tahun_ajaran,
          nilai_harian: vHarian ? parseFloat(vHarian) : null,
          nilai_tugas:  vTugas  ? parseFloat(vTugas)  : null,
          nilai_pts:    vPts    ? parseFloat(vPts)    : null,
          nilai_pas:    vPas    ? parseFloat(vPas)    : null,
        });
      });

      if (upserts.length === 0) {
        toast.warning('Kosong', 'Tidak ada data nilai yang diisi.');
        btn.disabled = false;
        btn.textContent = '<i class="ph ph-floppy-disk"></i> Simpan Semua Perubahan';
        return;
      }

      const { error } = await supabase.from('nilai').upsert(upserts, {
        onConflict: 'siswa_id,mapel_id,kelas_id,semester,tahun_ajaran'
      });

      if (error) {
        toast.error('Gagal Menyimpan', error.message);
      } else {
        toast.success('Disimpan!', `Berhasil menyimpan nilai ${upserts.length} siswa.`);
        loadSiswaList(); // Reload to get calculated nilai_akhir from DB trigger and reset status badges
      }

      btn.disabled = false;
      btn.textContent = '<i class="ph ph-floppy-disk"></i> Simpan Semua Perubahan';
    });
  }
}
