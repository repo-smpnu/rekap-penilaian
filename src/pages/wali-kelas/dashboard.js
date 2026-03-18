import { supabase } from '../../lib/supabase.js';
import { getUser } from '../../lib/auth.js';
import { renderLayout } from '../../components/navbar.js';
import { createBarChart } from '../../components/chart.js';

export async function renderWkDashboard(container) {
  const content = renderLayout(container, {
    title: 'Dashboard Wali Kelas',
    subtitle: 'Pantau perkembangan siswa di kelas Anda',
  });

  content.innerHTML = `<div class="loading-overlay"><div class="spinner"></div></div>`;

  const userId = getUser()?.id;
  const { data: wkData } = await supabase
    .from('wali_kelas')
    .select('kelas:kelas_id(id,nama,tahun_ajaran)')
    .eq('guru_id', userId)
    .single();

  if (!wkData?.kelas) {
    content.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon"><i class="ph ph-buildings"></i></div>
        <h3>Belum Ditugaskan sebagai Wali Kelas</h3>
        <p>Hubungi Admin untuk mendapatkan penugasan kelas.</p>
      </div>`;
    return;
  }

  const kelas = wkData.kelas;

  const { data: siswaData } = await supabase
    .from('siswa').select('id,nama').eq('kelas_id', kelas.id);

  const siswaIds = (siswaData || []).map(s => s.id);
  const { data: nilaiData } = await supabase
    .from('nilai').select('siswa_id,nilai_akhir,mapel:mapel_id(nama)')
    .in('siswa_id', siswaIds);

  // Per-siswa avg
  const siswaAvg = {};
  (nilaiData || []).forEach(n => {
    if (n.nilai_akhir == null) return;
    if (!siswaAvg[n.siswa_id]) siswaAvg[n.siswa_id] = [];
    siswaAvg[n.siswa_id].push(n.nilai_akhir);
  });

  const avgValues = Object.values(siswaAvg).map(arr => arr.reduce((a, b) => a + b, 0) / arr.length);
  const classAvg = avgValues.length ? (avgValues.reduce((a, b) => a + b, 0) / avgValues.length).toFixed(1) : '-';

  content.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-icon blue"><i class="ph ph-student"></i></div><div class="stat-info"><div class="stat-value">${(siswaData || []).length}</div><div class="stat-label">Total Siswa</div></div></div>
      <div class="stat-card"><div class="stat-icon green">⭐</div><div class="stat-info"><div class="stat-value">${classAvg}</div><div class="stat-label">Rata-rata Kelas</div></div></div>
      <div class="stat-card"><div class="stat-icon yellow"><i class="ph ph-clipboard-text"></i></div><div class="stat-info"><div class="stat-value">${(nilaiData || []).length}</div><div class="stat-label">Total Nilai Tercatat</div></div></div>
      <div class="stat-card"><div class="stat-icon red"><i class="ph ph-buildings"></i></div><div class="stat-info"><div class="stat-value">${kelas.nama}</div><div class="stat-label">Kelas yang Diampu (${kelas.tahun_ajaran})</div></div></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
      <div class="card">
        <div class="card-header"><span class="card-title"><i class="ph ph-chart-bar"></i> Nilai Rata-rata per Siswa (Top 10)</span></div>
        <div class="card-body"><div class="chart-container"><canvas id="chart-siswa"></canvas></div></div>
      </div>
      <div class="card">
        <div class="card-header"><span class="card-title">🏆 Peringkat Kelas</span></div>
        <div class="card-body" id="ranking-body" style="padding:0">
          <div class="loading-overlay"><div class="spinner"></div></div>
        </div>
      </div>
    </div>
  `;

  if (window.innerWidth < 640) content.querySelectorAll('[style*="grid-template-columns:1fr 1fr"]').forEach(el => el.style.gridTemplateColumns = '1fr');

  // Build chart & ranking
  const siswaRanking = (siswaData || []).map(s => ({
    nama: s.nama.split(' ')[0],
    avg: siswaAvg[s.id] ? +(siswaAvg[s.id].reduce((a, b) => a + b, 0) / siswaAvg[s.id].length).toFixed(1) : 0,
  })).sort((a, b) => b.avg - a.avg);

  const top10 = siswaRanking.slice(0, 10);
  if (top10.length) {
    createBarChart(content.querySelector('#chart-siswa'), {
      labels: top10.map(s => s.nama),
      datasets: [{ label: 'Rata-rata Nilai', data: top10.map(s => s.avg) }],
    });
  }

  const rankingBody = content.querySelector('#ranking-body');
  if (!siswaRanking.length) {
    rankingBody.innerHTML = `<div class="empty-state" style="padding:24px"><div class="empty-icon"><i class="ph ph-clipboard-text"></i></div><h3>Belum ada nilai</h3></div>`;
  } else {
    rankingBody.innerHTML = `
      <div style="max-height:320px;overflow-y:auto">
        <table class="table">
          <thead><tr><th>#</th><th>Nama Siswa</th><th>Rata-rata</th></tr></thead>
          <tbody>
            ${siswaRanking.map((s, i) => `
              <tr>
                <td><strong>${i + 1}</strong></td>
                <td>${s.nama}</td>
                <td><span class="badge ${s.avg >= 90 ? 'badge-green' : s.avg >= 75 ? 'badge-blue' : s.avg >= 60 ? 'badge-yellow' : 'badge-red'}">${s.avg}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>`;
  }
}
