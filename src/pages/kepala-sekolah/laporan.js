import { supabase } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { DataTable } from '../../components/table.js';
import { exportCSV, exportPDF } from '../../components/export.js';
import { toast } from '../../components/toast.js';

export async function renderKsLaporan(container) {
  const content = renderLayout(container, {
    title: 'Laporan Nilai',
    subtitle: 'Lihat dan ekspor laporan nilai seluruh siswa',
    actions: `
      <button class="btn btn-secondary btn-sm" id="export-csv-btn"><i class="ph ph-file-text"></i> CSV</button>
      <button class="btn btn-secondary btn-sm" id="export-pdf-btn">📑 PDF</button>
    `,
  });

  content.innerHTML = `
    <div class="card" style="margin-bottom:16px">
      <div class="card-body" style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end;">
        <div class="form-group" style="margin:0;flex:1;min-width:160px;">
          <label class="form-label">Filter Kelas</label>
          <select class="form-control" id="filter-kelas">
            <option value="">Semua Kelas</option>
          </select>
        </div>
        <div class="form-group" style="margin:0;flex:1;min-width:160px;">
          <label class="form-label">Filter Mata Pelajaran</label>
          <select class="form-control" id="filter-mapel">
            <option value="">Semua Mapel</option>
          </select>
        </div>
        <div class="form-group" style="margin:0;min-width:120px;">
          <label class="form-label">Semester</label>
          <select class="form-control" id="filter-semester">
            <option value="">Semua</option>
            <option value="1">Semester 1</option>
            <option value="2">Semester 2</option>
          </select>
        </div>
        <button class="btn btn-primary" id="filter-btn"><i class="ph ph-magnifying-glass"></i> Filter</button>
      </div>
    </div>
    <div class="card" id="laporan-table-card">
      <div class="loading-overlay"><div class="spinner"></div></div>
    </div>
  `;

  let tableInstance;
  let allData = [];

  // Load filter options
  const [kelasRes, mapelRes] = await Promise.all([
    supabase.from('kelas').select('id,nama').order('nama'),
    supabase.from('mata_pelajaran').select('id,nama').order('nama'),
  ]);

  const filterKelas = content.querySelector('#filter-kelas');
  const filterMapel = content.querySelector('#filter-mapel');
  (kelasRes.data || []).forEach(k => { filterKelas.innerHTML += `<option value="${k.id}">${k.nama}</option>`; });
  (mapelRes.data || []).forEach(m => { filterMapel.innerHTML += `<option value="${m.id}">${m.nama}</option>`; });

  const COLUMNS = [
    { label: '#', render: (r, i, idx) => idx + 1 },
    { label: 'Nama Siswa', key: 'siswa_nama' },
    { label: 'NISN', key: 'siswa_nisn' },
    { label: 'Kelas', key: 'kelas_nama' },
    { label: 'Mata Pelajaran', key: 'mapel_nama' },
    { label: 'Sem.', key: 'semester' },
    { label: 'Harian', key: 'nilai_harian', render: r => r.nilai_harian ?? '-' },
    { label: 'Tugas', key: 'nilai_tugas', render: r => r.nilai_tugas ?? '-' },
    { label: 'PTS', key: 'nilai_pts', render: r => r.nilai_pts ?? '-' },
    { label: 'PAS', key: 'nilai_pas', render: r => r.nilai_pas ?? '-' },
    { label: 'Nilai Akhir', render: r => r.nilai_akhir != null ? `<strong class="badge ${nilaiToBadge(r.nilai_akhir)}">${r.nilai_akhir}</strong>` : '-' },
  ];

  async function loadData() {
    const tableCard = content.querySelector('#laporan-table-card');
    tableCard.innerHTML = `<div class="loading-overlay"><div class="spinner"></div></div>`;

    let query = supabase.from('nilai').select(`
      *, siswa:siswa_id(nama,nisn), mapel:mapel_id(nama), kelas:kelas_id(nama)
    `).order('updated_at', { ascending: false });

    const kelasVal = content.querySelector('#filter-kelas').value;
    const mapelVal = content.querySelector('#filter-mapel').value;
    const semVal   = content.querySelector('#filter-semester').value;

    if (kelasVal) query = query.eq('kelas_id', kelasVal);
    if (mapelVal) query = query.eq('mapel_id', mapelVal);
    if (semVal)   query = query.eq('semester', parseInt(semVal));

    const { data, error } = await query;
    if (error) { toast.error('Gagal Memuat', error.message); return; }

    allData = (data || []).map(n => ({
      ...n,
      siswa_nama: n.siswa?.nama || '-',
      siswa_nisn: n.siswa?.nisn || '-',
      kelas_nama: n.kelas?.nama || '-',
      mapel_nama: n.mapel?.nama || '-',
    }));

    if (!tableInstance) {
      tableInstance = new DataTable({ container: tableCard, columns: COLUMNS, data: allData });
      tableInstance.render();
    } else {
      tableInstance.setData(allData);
    }
  }

  content.querySelector('#filter-btn').addEventListener('click', loadData);
  document.getElementById('export-csv-btn').addEventListener('click', () => {
    exportCSV(allData, [
      { label: 'Nama Siswa', key: 'siswa_nama' },
      { label: 'NISN', key: 'siswa_nisn' },
      { label: 'Kelas', key: 'kelas_nama' },
      { label: 'Mata Pelajaran', key: 'mapel_nama' },
      { label: 'Semester', key: 'semester' },
      { label: 'Nilai Harian', key: 'nilai_harian' },
      { label: 'Nilai Tugas', key: 'nilai_tugas' },
      { label: 'Nilai PTS', key: 'nilai_pts' },
      { label: 'Nilai PAS', key: 'nilai_pas' },
      { label: 'Nilai Akhir', key: 'nilai_akhir' },
    ], 'laporan-nilai.csv');
    toast.success('Export Berhasil', 'File CSV berhasil diunduh.');
  });
  document.getElementById('export-pdf-btn').addEventListener('click', () => {
    exportPDF(allData, [
      { label: 'Nama Siswa', key: 'siswa_nama' },
      { label: 'NISN', key: 'siswa_nisn' },
      { label: 'Kelas', key: 'kelas_nama' },
      { label: 'Mata Pelajaran', key: 'mapel_nama' },
      { label: 'Nilai Akhir', key: 'nilai_akhir' },
    ], 'laporan-nilai.pdf', 'Laporan Nilai Siswa');
    toast.success('Export Berhasil', 'File PDF berhasil diunduh.');
  });

  await loadData();
}

function nilaiToBadge(v) {
  if (v >= 90) return 'badge-green';
  if (v >= 75) return 'badge-blue';
  if (v >= 60) return 'badge-yellow';
  return 'badge-red';
}
