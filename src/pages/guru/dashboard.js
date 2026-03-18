import { supabase } from '../../lib/supabase.js';
import { getUser, refreshProfile } from '../../lib/auth.js';
import { renderLayout } from '../../components/navbar.js';
import { getGlobalSettings } from '../../lib/settings.js';

export async function renderGuruDashboard(container) {
  const profile = await refreshProfile();
  
  const content = renderLayout(container, {
    title: 'Dashboard Guru',
    subtitle: `Selamat datang, ${profile?.full_name || 'Guru'}`,
  });

  content.innerHTML = `<div class="loading-overlay"><div class="spinner"></div></div>`;

  const settings = await getGlobalSettings();

  const { data: penugasan, error } = await supabase
    .from('guru_mapel_kelas')
    .select('id, tahun_ajaran, mapel_id, kelas_id, mapel:mapel_id(nama), kelas:kelas_id(nama,tingkat)')
    .eq('guru_id', profile.id)
    .order('tahun_ajaran', { ascending: false });

  if (error) {
    content.innerHTML = `<div class="empty-state"><h3>Gagal memuat data</h3><p>${error.message}</p></div>`;
    return;
  }

  const activeTahun = settings.tahun_ajaran;
  const currentPenugasan = (penugasan || []).filter(p => p.tahun_ajaran === activeTahun);

  // Urutkan kelas secara natural (7, 8, 9, 7A, 7B dll)
  currentPenugasan.sort((a, b) => {
    const nameA = a.kelas?.nama || '';
    const nameB = b.kelas?.nama || '';
    return nameA.localeCompare(nameB, undefined, { numeric: true, sensitivity: 'base' });
  });

  // Hitung progres
  const kelasIds = [...new Set(currentPenugasan.map(p => p.kelas_id))];
  const mapelIds = [...new Set(currentPenugasan.map(p => p.mapel_id))];
  
  let siswaMap = {};
  let nilaiMap = {};

  if (kelasIds.length > 0) {
    const { data: siswaData } = await supabase.from('siswa').select('id, kelas_id').in('kelas_id', kelasIds);
    const siswaToKelas = {};
    (siswaData || []).forEach(s => {
      siswaMap[s.kelas_id] = (siswaMap[s.kelas_id] || 0) + 1;
      siswaToKelas[s.id] = s.kelas_id;
    });

    if (siswaData && siswaData.length > 0) {
      const { data: nilaiData } = await supabase.from('nilai')
        .select('siswa_id, mapel_id')
        .in('mapel_id', mapelIds)
        .eq('semester', settings.semester);
        
      (nilaiData || []).forEach(n => {
        const kId = siswaToKelas[n.siswa_id];
        if (kId) {
          const key = `${n.mapel_id}_${kId}`;
          nilaiMap[key] = (nilaiMap[key] || 0) + 1;
        }
      });
    }
  }

  content.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon blue"><i class="ph ph-books"></i></div>
        <div class="stat-info">
          <div class="stat-value">${new Set(currentPenugasan.map(p => p.mapel?.nama)).size}</div>
          <div class="stat-label">Mapel Diampu</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon yellow"><i class="ph ph-buildings"></i></div>
        <div class="stat-info">
          <div class="stat-value">${new Set(currentPenugasan.map(p => p.kelas?.nama)).size}</div>
          <div class="stat-label">Kelas Diajar</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon green">📅</div>
        <div class="stat-info">
          <div class="stat-value" style="font-size:18px;margin-top:6px;">${activeTahun || '-'}</div>
          <div class="stat-label">Th. Ajaran / Smt ${settings.semester}</div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <span class="card-title"><i class="ph ph-clipboard-text"></i> Penugasan Mengajar Anda</span>
      </div>
      <div class="card-body" style="padding:0">
        ${currentPenugasan.length === 0 ? `
          <div class="empty-state" style="padding:40px">
            <div class="empty-icon">🎒</div>
            <h3>Belum Ada Penugasan</h3>
            <p>Anda belum ditugaskan untuk mengajar di kelas manapun. Hubungi Admin.</p>
          </div>
        ` : `
          <div class="table-wrapper">
            <table class="table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Mata Pelajaran</th>
                  <th>Kelas</th>
                  <th>Tingkat</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${currentPenugasan.map((p, i) => `
                    <tr>
                      <td>${i + 1}</td>
                      <td><strong>${p.mapel?.nama || '-'}</strong></td>
                      <td>${p.kelas?.nama || '-'}</td>
                      <td>Kelas ${p.kelas?.tingkat || '-'}</td>
                      <td>
                        <a href="#/guru/input-nilai" class="btn btn-primary btn-sm"><i class="ph ph-pen"></i> Input Nilai</a>
                      </td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    </div>
    
    ${currentPenugasan.length > 0 ? `
    <div class="card" style="margin-top:24px;">
      <div class="card-header">
        <span class="card-title"><i class="ph ph-chart-line-up"></i> Progres Input Nilai (Semester ${settings.semester})</span>
      </div>
      <div class="card-body">
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:20px;">
          ${currentPenugasan.map((p) => {
            const totalSiswa = siswaMap[p.kelas_id] || 0;
            const totalNilai = nilaiMap[`${p.mapel_id}_${p.kelas_id}`] || 0;
            const percentage = totalSiswa === 0 ? 0 : Math.round((totalNilai / totalSiswa) * 100);
            const color = percentage === 100 ? 'var(--success-500)' : percentage > 0 ? 'var(--info-500)' : 'var(--gray-300)';
            const bgColor = percentage === 100 ? 'var(--success-50)' : percentage > 0 ? 'var(--info-50)' : 'var(--gray-50)';

            return `
              <div style="background:${bgColor}; border:1px solid ${color}; border-opacity:0.2; padding:20px; border-radius:12px; transition:transform 0.2s; box-shadow:0 4px 6px -1px rgba(0,0,0,0.05);">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
                  <div>
                    <div style="font-weight:700; color:var(--gray-900); font-size:15px; margin-bottom:2px;">${p.mapel?.nama || '-'}</div>
                    <div style="font-size:13px; color:var(--gray-600);"><i class="ph ph-users"></i> ${p.kelas?.nama || '-'} (Kls ${p.kelas?.tingkat})</div>
                  </div>
                  <div style="background:white; padding:4px 10px; border-radius:20px; font-weight:700; font-size:13px; color:${color}; box-shadow:0 1px 3px rgba(0,0,0,0.05);">${percentage}%</div>
                </div>
                
                <div class="progress" style="background:rgba(0,0,0,0.06); height:10px; border-radius:5px; margin-bottom:10px; overflow:hidden;">
                  <div class="progress-bar" style="width:${percentage}%; background:${color}; height:100%; border-radius:5px;"></div>
                </div>
                
                <div style="display:flex; justify-content:space-between; font-size:12.5px; color:var(--gray-600); font-weight:500;">
                  <span><strong style="color:var(--gray-900)">${totalNilai}</strong> dari ${totalSiswa} Siswa</span>
                  <span>${percentage === 100 ? 'Selesai ✓' : 'Belum Selesai'}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
    ` : ''}
  `;
}
