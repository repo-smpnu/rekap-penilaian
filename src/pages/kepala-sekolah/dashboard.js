import { supabase } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { createBarChart, createLineChart, createDoughnutChart } from '../../components/chart.js';

export async function renderKsDashboard(container) {
  const content = renderLayout(container, {
    title: 'Dashboard Kepala Sekolah',
    subtitle: 'Ringkasan dan statistik kinerja siswa sekolah',
  });

  content.innerHTML = `
    <div class="stats-grid" id="stats-grid">
      ${['Siswa', 'Guru', 'Kelas', 'Rata-rata Nilai'].map(label => `
        <div class="stat-card">
          <div class="stat-icon blue"><div class="spinner spinner-sm"></div></div>
          <div class="stat-info"><div class="stat-value">—</div><div class="stat-label">${label}</div></div>
        </div>
      `).join('')}
    </div>
    <div style="display:grid;grid-template-columns:2fr 1fr;gap:20px;margin-bottom:24px;" id="charts-row">
      <div class="card">
        <div class="card-header"><span class="card-title">📈 Rata-rata Nilai per Kelas</span></div>
        <div class="card-body"><div class="chart-container"><canvas id="chart-kelas"></canvas></div></div>
      </div>
      <div class="card">
        <div class="card-header"><span class="card-title">🎯 Distribusi Nilai</span></div>
        <div class="card-body"><div class="chart-container"><canvas id="chart-dist"></canvas></div></div>
      </div>
    </div>
    <div class="card">
      <div class="card-header"><span class="card-title">🏆 Kelas dengan Nilai Tertinggi</span></div>
      <div class="card-body" id="top-kelas-body"><div class="loading-overlay"><div class="spinner"></div></div></div>
    </div>
  `;

  if (window.innerWidth < 640) content.querySelector('#charts-row').style.gridTemplateColumns = '1fr';

  const [siswaRes, guruRes, kelasRes, nilaiRes] = await Promise.all([
    supabase.from('siswa').select('id', { count: 'exact', head: true }),
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'guru'),
    supabase.from('kelas').select('id', { count: 'exact', head: true }),
    supabase.from('nilai').select('nilai_akhir, kelas:kelas_id(nama)'),
  ]);

  const nilaiData = nilaiRes.data || [];
  const totalNilai = nilaiData.filter(n => n.nilai_akhir != null);
  const avgNilai = totalNilai.length ? (totalNilai.reduce((a, b) => a + b.nilai_akhir, 0) / totalNilai.length).toFixed(1) : 0;

  const statGrid = content.querySelector('#stats-grid');
  statGrid.innerHTML = [
    { label: 'Total Siswa', value: siswaRes.count ?? 0, icon: '<i class="ph ph-student"></i>', color: 'blue' },
    { label: 'Total Guru', value: guruRes.count ?? 0, icon: '<i class="ph ph-chalkboard-teacher"></i>', color: 'green' },
    { label: 'Total Kelas', value: kelasRes.count ?? 0, icon: '<i class="ph ph-buildings"></i>', color: 'yellow' },
    { label: 'Rata-rata Nilai', value: avgNilai, icon: '⭐', color: 'red' },
  ].map(s => `
    <div class="stat-card">
      <div class="stat-icon ${s.color}">${s.icon}</div>
      <div class="stat-info">
        <div class="stat-value">${s.value}</div>
        <div class="stat-label">${s.label}</div>
      </div>
    </div>
  `).join('');

  // Charts
  const kelasBucket = {};
  nilaiData.forEach(n => {
    const k = n.kelas?.nama || 'N/A';
    if (!kelasBucket[k]) kelasBucket[k] = [];
    if (n.nilai_akhir != null) kelasBucket[k].push(n.nilai_akhir);
  });
  const kelasLabels = Object.keys(kelasBucket).sort();
  const kelasAvg = kelasLabels.map(k => +(kelasBucket[k].reduce((a, b) => a + b, 0) / (kelasBucket[k].length || 1)).toFixed(1));

  const dist = { A: 0, B: 0, C: 0, D: 0 };
  nilaiData.forEach(n => {
    if (n.nilai_akhir == null) return;
    if (n.nilai_akhir >= 90) dist.A++;
    else if (n.nilai_akhir >= 75) dist.B++;
    else if (n.nilai_akhir >= 60) dist.C++;
    else dist.D++;
  });

  if (kelasLabels.length) {
    createBarChart(content.querySelector('#chart-kelas'), { labels: kelasLabels, datasets: [{ label: 'Rata-rata', data: kelasAvg }] });
  }
  if (totalNilai.length) {
    createDoughnutChart(content.querySelector('#chart-dist'), { labels: ['A (≥90)', 'B (75-89)', 'C (60-74)', 'D (<60)'], data: [dist.A, dist.B, dist.C, dist.D] });
  }

  // Top classes
  const topKelasBody = content.querySelector('#top-kelas-body');
  const sorted = kelasLabels.map((k, i) => ({ kelas: k, avg: kelasAvg[i] })).sort((a, b) => b.avg - a.avg);
  if (!sorted.length) {
    topKelasBody.innerHTML = `<div class="empty-state"><div class="empty-icon"><i class="ph ph-chart-bar"></i></div><h3>Belum ada data nilai</h3></div>`;
  } else {
    topKelasBody.innerHTML = `
      <div class="table-wrapper"><table class="table">
        <thead><tr><th>Peringkat</th><th>Kelas</th><th>Rata-rata Nilai</th><th>Kategori</th></tr></thead>
        <tbody>
          ${sorted.map((r, i) => `
            <tr>
              <td><strong>${i + 1}</strong></td>
              <td>${r.kelas}</td>
              <td>${r.avg}</td>
              <td><span class="badge ${r.avg >= 90 ? 'badge-green' : r.avg >= 75 ? 'badge-blue' : r.avg >= 60 ? 'badge-yellow' : 'badge-red'}">${r.avg >= 90 ? 'A' : r.avg >= 75 ? 'B' : r.avg >= 60 ? 'C' : 'D'}</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table></div>
    `;
  }
}
