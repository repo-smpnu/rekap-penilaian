import { supabase } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { createBarChart, createDoughnutChart } from '../../components/chart.js';
import { getGlobalSettings, updateGlobalSettings } from '../../lib/settings.js';
import { toast } from '../../components/toast.js';

export async function renderAdminDashboard(container) {
  const content = renderLayout(container, {
    title: 'Dashboard Admin',
    subtitle: 'Ringkasan keseluruhan sistem',
  });

  const settings = await getGlobalSettings();

  content.innerHTML = `
    <div class="card" style="margin-bottom: 24px; border-left: 4px solid var(--primary-500);">
      <div class="card-header"><span class="card-title"><i class="ph ph-gear"></i> Pengaturan Aplikasi Global</span></div>
      <div class="card-body" style="display:flex; gap:16px; align-items:flex-end; flex-wrap:wrap;">
        <div class="form-group" style="margin:0; flex:1; min-width:200px;">
          <label class="form-label">Tahun Ajaran Aktif</label>
          <input type="text" id="setting-tahun" class="form-control" value="${settings.tahun_ajaran}" placeholder="2024/2025" />
        </div>
        <div class="form-group" style="margin:0; flex:1; min-width:200px;">
          <label class="form-label">Semester Aktif</label>
          <select id="setting-semester" class="form-control">
            <option value="1" ${settings.semester === 1 ? 'selected' : ''}>Ganjil (1)</option>
            <option value="2" ${settings.semester === 2 ? 'selected' : ''}>Genap (2)</option>
          </select>
        </div>
        
        <div style="display:flex; flex-direction:column; gap:8px; margin:0; flex:1; min-width:200px; padding-bottom:4px;">
          <label style="display:flex; align-items:center; gap:8px; cursor:pointer;" class="form-label" title="Jika dicentang, guru tidak akan bisa mengisi/mengubah nilai PTS">
            <input type="checkbox" id="setting-kunci-pts" ${settings.kunci_pts ? 'checked' : ''} style="width:16px;height:16px;" />
            <span style="font-weight:600;color:var(--gray-800)">🔒 Tutup Input PTS</span>
          </label>
          <label style="display:flex; align-items:center; gap:8px; cursor:pointer;" class="form-label" title="Jika dicentang, guru tidak akan bisa mengisi/mengubah nilai PAS">
            <input type="checkbox" id="setting-kunci-pas" ${settings.kunci_pas ? 'checked' : ''} style="width:16px;height:16px;" />
            <span style="font-weight:600;color:var(--gray-800)">🔒 Tutup Input PAS</span>
          </label>
        </div>

        <button class="btn btn-primary" id="btn-save-settings" style="height:42px;"><i class="ph ph-floppy-disk"></i> Simpan Pengaturan</button>
      </div>
    </div>

    <div class="stats-grid" id="stats-grid">
      ${['Siswa', 'Guru', 'Kelas', 'Mata Pelajaran'].map(label => `
        <div class="stat-card">
          <div class="stat-icon blue"><div class="spinner spinner-sm"></div></div>
          <div class="stat-info">
            <div class="stat-value">—</div>
            <div class="stat-label">${label}</div>
          </div>
        </div>
      `).join('')}
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:24px;" class="charts-row">
      <div class="card">
        <div class="card-header"><span class="card-title"><i class="ph ph-chart-bar"></i> Rata-rata Nilai per Kelas</span></div>
        <div class="card-body"><div class="chart-container"><canvas id="chart-kelas"></canvas></div></div>
      </div>
      <div class="card">
        <div class="card-header"><span class="card-title">🎯 Distribusi Nilai Akhir</span></div>
        <div class="card-body"><div class="chart-container"><canvas id="chart-dist"></canvas></div></div>
      </div>
    </div>
    <div class="card" id="recent-nilai-card">
      <div class="card-header">
        <span class="card-title"><i class="ph ph-clipboard-text"></i> Nilai Terbaru</span>
      </div>
      <div class="card-body">
        <div class="loading-overlay"><div class="spinner"></div></div>
      </div>
    </div>
  `;

  // Mobile chart fix
  if (window.innerWidth < 640) {
    content.querySelector('.charts-row').style.gridTemplateColumns = '1fr';
  }

  await loadStats(content);
  await loadCharts(content);
  await loadRecentNilai(content);

  // Settings Event Listener
  content.querySelector('#btn-save-settings').addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    const tahun = content.querySelector('#setting-tahun').value.trim();
    const semester = parseInt(content.querySelector('#setting-semester').value);
    const kunciPts = content.querySelector('#setting-kunci-pts').checked;
    const kunciPas = content.querySelector('#setting-kunci-pas').checked;
    
    if (!tahun) return toast.error('Gagal', 'Tahun ajaran wajib diisi.');
    
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner spinner-sm"></div> Menyimpan...';
    try {
      await updateGlobalSettings(tahun, semester, kunciPts, kunciPas);
      toast.success('Berhasil', 'Pengaturan global berhasil diperbarui.');
    } catch (err) {
      toast.error('Gagal Menyimpan', err.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="ph ph-floppy-disk"></i> Simpan Pengaturan';
    }
  });
}

async function loadStats(content) {
  const statGrid = content.querySelector('#stats-grid');
  const [siswaRes, guruRes, kelasRes, mapelRes] = await Promise.all([
    supabase.from('siswa').select('id', { count: 'exact', head: true }),
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'guru'),
    supabase.from('kelas').select('id', { count: 'exact', head: true }),
    supabase.from('mata_pelajaran').select('id', { count: 'exact', head: true }),
  ]);

  const stats = [
    { label: 'Total Siswa', value: siswaRes.count ?? 0, icon: '<i class="ph ph-student"></i>', color: 'blue' },
    { label: 'Total Guru', value: guruRes.count ?? 0, icon: '<i class="ph ph-chalkboard-teacher"></i>', color: 'green' },
    { label: 'Total Kelas', value: kelasRes.count ?? 0, icon: '<i class="ph ph-buildings"></i>', color: 'yellow' },
    { label: 'Mata Pelajaran', value: mapelRes.count ?? 0, icon: '<i class="ph ph-books"></i>', color: 'red' },
  ];

  statGrid.innerHTML = stats.map(s => `
    <div class="stat-card">
      <div class="stat-icon ${s.color}">${s.icon}</div>
      <div class="stat-info">
        <div class="stat-value">${s.value.toLocaleString('id-ID')}</div>
        <div class="stat-label">${s.label}</div>
      </div>
    </div>
  `).join('');
}

async function loadCharts(content) {
  const { data: nilaiData } = await supabase
    .from('nilai')
    .select('nilai_akhir, kelas:kelas_id(nama)');

  if (!nilaiData || nilaiData.length === 0) return;

  // Avg per kelas
  const kelasBucket = {};
  nilaiData.forEach(n => {
    const kelasNama = n.kelas?.nama || 'N/A';
    if (!kelasBucket[kelasNama]) kelasBucket[kelasNama] = [];
    if (n.nilai_akhir != null) kelasBucket[kelasNama].push(n.nilai_akhir);
  });
  const kelasLabels = Object.keys(kelasBucket);
  const kelasAvg = kelasLabels.map(k => +(kelasBucket[k].reduce((a, b) => a + b, 0) / kelasBucket[k].length).toFixed(1));

  const chartKelasEl = content.querySelector('#chart-kelas');
  if (chartKelasEl) {
    createBarChart(chartKelasEl, {
      labels: kelasLabels,
      datasets: [{ label: 'Rata-rata Nilai', data: kelasAvg }],
    });
  }

  // Distribution: A(≥90), B(75-89), C(60-74), D(<60)
  const dist = { A: 0, B: 0, C: 0, D: 0 };
  nilaiData.forEach(n => {
    if (n.nilai_akhir == null) return;
    if (n.nilai_akhir >= 90) dist.A++;
    else if (n.nilai_akhir >= 75) dist.B++;
    else if (n.nilai_akhir >= 60) dist.C++;
    else dist.D++;
  });

  const chartDistEl = content.querySelector('#chart-dist');
  if (chartDistEl) {
    createDoughnutChart(chartDistEl, {
      labels: ['A (≥90)', 'B (75-89)', 'C (60-74)', 'D (<60)'],
      data: [dist.A, dist.B, dist.C, dist.D],
    });
  }
}

async function loadRecentNilai(content) {
  const card = content.querySelector('#recent-nilai-card .card-body');
  const { data, error } = await supabase
    .from('nilai')
    .select('siswa:siswa_id(nama,nisn), mapel:mapel_id(nama), kelas:kelas_id(nama), nilai_akhir, updated_at')
    .order('updated_at', { ascending: false })
    .limit(10);

  if (error || !data?.length) {
    card.innerHTML = `<div class="empty-state"><div class="empty-icon"><i class="ph ph-clipboard-text"></i></div><h3>Belum ada data nilai</h3></div>`;
    return;
  }

  card.innerHTML = `
    <div class="table-wrapper">
      <table class="table">
        <thead><tr><th>Siswa</th><th>NISN</th><th>Kelas</th><th>Mata Pelajaran</th><th>Nilai Akhir</th><th>Diperbarui</th></tr></thead>
        <tbody>
          ${data.map(n => `
            <tr>
              <td>${n.siswa?.nama ?? '-'}</td>
              <td>${n.siswa?.nisn ?? '-'}</td>
              <td>${n.kelas?.nama ?? '-'}</td>
              <td>${n.mapel?.nama ?? '-'}</td>
              <td><span class="badge ${nilaiToBadge(n.nilai_akhir)}">${n.nilai_akhir ?? '-'}</span></td>
              <td style="font-size:12px;color:var(--gray-500)">${n.updated_at ? new Date(n.updated_at).toLocaleDateString('id-ID') : '-'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function nilaiToBadge(v) {
  if (v == null) return 'badge-gray';
  if (v >= 90) return 'badge-green';
  if (v >= 75) return 'badge-blue';
  if (v >= 60) return 'badge-yellow';
  return 'badge-red';
}
