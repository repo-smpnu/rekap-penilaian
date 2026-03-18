import { supabase } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { exportPDF } from '../../components/export.js';
import { toast } from '../../components/toast.js';

export async function renderRapor(container) {
  const content = renderLayout(container, {
    title: 'Rapor Siswa',
    subtitle: 'Lihat daftar rapor per siswa berdasarkan kelas yang Anda ampu',
  });

  content.innerHTML = `
    <div class="card" style="margin-bottom:20px">
      <div class="card-body" style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-end;">
         <div class="form-group" style="margin:0;flex:1;min-width:200px">
          <label class="form-label">Cari Siswa</label>
          <div class="search-bar">
            <span><i class="ph ph-magnifying-glass"></i></span>
            <input type="text" id="search-siswa" placeholder="Ketik nama atau NISN..." />
          </div>
        </div>
        <button class="btn btn-primary" id="btn-cari" style="padding:10px 16px;">Cari Rapor</button>
      </div>
    </div>
    
    <div id="rapor-result-container">
      <div class="empty-state">
        <div class="empty-icon"><i class="ph ph-chart-bar"></i></div>
        <h3>Cari Rapor Siswa</h3>
        <p>Gunakan form pencarian di atas untuk melihat detail rapor.</p>
      </div>
    </div>
  `;

  const btnCari = content.querySelector('#btn-cari');
  const searchInput = content.querySelector('#search-siswa');
  const resultContainer = content.querySelector('#rapor-result-container');

  btnCari.addEventListener('click', () => searchRapor(searchInput.value.trim()));
  searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') searchRapor(searchInput.value.trim());
  });

  async function searchRapor(query) {
    if (!query) return;

    resultContainer.innerHTML = `<div class="loading-overlay"><div class="spinner"></div></div>`;

    // 1. Cari siswa
    const { data: siswaData, error: siswaErr } = await supabase
      .from('siswa')
      .select('*, kelas:kelas_id(nama, tahun_ajaran)')
      .or(`nama.ilike.%${query}%,nisn.eq.${query}`)
      .limit(1);

    if (siswaErr || !siswaData?.length) {
      resultContainer.innerHTML = `<div class="empty-state"><div class="empty-icon">❌</div><h3>Siswa tidak ditemukan</h3><p>Coba gunakan nama lengkap atau NISN yang tepat.</p></div>`;
      return;
    }

    const siswa = siswaData[0];

    // 2. Ambil nilai
    const { data: nilaiData } = await supabase
      .from('nilai')
      .select('semester, nilai_akhir, mapel:mapel_id(nama)')
      .eq('siswa_id', siswa.id)
      .order('semester');

    // 3. Ambil catatan wali kelas
    const { data: catatanData } = await supabase
      .from('catatan_siswa')
      .select('semester, catatan')
      .eq('siswa_id', siswa.id);

    renderRaporCard(siswa, nilaiData || [], catatanData || []);
  }

  function renderRaporCard(siswa, nilaiData, catatanData) {
    const sem1 = nilaiData.filter(n => n.semester === 1);
    const sem2 = nilaiData.filter(n => n.semester === 2);
    
    const cat1 = catatanData.find(c => c.semester === 1)?.catatan;
    const cat2 = catatanData.find(c => c.semester === 2)?.catatan;

    const avg1 = sem1.length ? (sem1.reduce((a, b) => a + (b.nilai_akhir || 0), 0) / sem1.length).toFixed(1) : '-';
    const avg2 = sem2.length ? (sem2.reduce((a, b) => a + (b.nilai_akhir || 0), 0) / sem2.length).toFixed(1) : '-';

    const getRow = (title, val1, val2, isBold = false) => `
      <tr>
        <td ${isBold ? 'style="font-weight:700"' : ''}>${title}</td>
        <td align="center" ${isBold ? 'style="font-weight:700"' : ''}>${val1}</td>
        <td align="center" ${isBold ? 'style="font-weight:700"' : ''}>${val2}</td>
      </tr>
    `;

    // Merge mapels
    const mapels = new Set([...sem1.map(n=>n.mapel.nama), ...sem2.map(n=>n.mapel.nama)]);
    const subjectRows = Array.from(mapels).sort().map(m => {
      const n1 = sem1.find(n => n.mapel.nama === m)?.nilai_akhir ?? '-';
      const n2 = sem2.find(n => n.mapel.nama === m)?.nilai_akhir ?? '-';
      return getRow(m, n1, n2);
    }).join('');

    resultContainer.innerHTML = `
      <div class="card" id="print-area">
        <div class="card-header" style="background:var(--primary-600);color:white;border-radius:var(--radius-md) var(--radius-md) 0 0;padding:24px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;">
            <div>
              <h2 style="font-size:20px;font-weight:700;margin-bottom:4px;">RAPOR SISWA</h2>
              <p style="font-size:14px;opacity:0.9;">Tahun Ajaran: ${siswa.kelas?.tahun_ajaran || '-'}</p>
            </div>
            <button class="btn btn-secondary btn-sm" id="btn-download" style="background:white;color:var(--primary-700);border:none;">📑 Download PDF</button>
          </div>
        </div>
        <div class="card-body" style="padding:28px;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:30px;background:var(--gray-50);padding:16px;border-radius:var(--radius-sm);border:1px solid var(--gray-200);">
            <div><span style="color:var(--gray-500);font-size:12px;display:block;">Nama Siswa</span><strong style="font-size:15px;color:var(--gray-900);">${siswa.nama}</strong></div>
            <div><span style="color:var(--gray-500);font-size:12px;display:block;">NISN</span><strong style="font-size:15px;color:var(--gray-900);">${siswa.nisn}</strong></div>
            <div><span style="color:var(--gray-500);font-size:12px;display:block;">Kelas</span><strong style="font-size:15px;color:var(--gray-900);">${siswa.kelas?.nama || '-'}</strong></div>
            <div><span style="color:var(--gray-500);font-size:12px;display:block;">L/P</span><strong style="font-size:15px;color:var(--gray-900);">${siswa.jenis_kelamin || '-'}</strong></div>
          </div>

          <h3 style="font-size:15px;margin-bottom:12px;color:var(--gray-800);border-bottom:2px solid var(--gray-200);padding-bottom:8px;">A. Nilai Akademik</h3>
          <div class="table-wrapper" style="margin-bottom:30px;">
            <table class="table" style="border:1px solid var(--gray-200)">
              <thead style="background:var(--gray-100)">
                <tr>
                  <th style="width:60%">Mata Pelajaran</th>
                  <th style="text-align:center">Nilai Semester 1</th>
                  <th style="text-align:center">Nilai Semester 2</th>
                </tr>
              </thead>
              <tbody>
                ${subjectRows || '<tr><td colspan="3" align="center" style="color:var(--gray-500)">Belum ada nilai yang diinput.</td></tr>'}
              </tbody>
              <tfoot style="background:var(--gray-50);border-top:2px solid var(--gray-200)">
                ${getRow('Rata-rata Nilai', avg1, avg2, true)}
              </tfoot>
            </table>
          </div>

          <h3 style="font-size:15px;margin-bottom:12px;color:var(--gray-800);border-bottom:2px solid var(--gray-200);padding-bottom:8px;">B. Catatan Wali Kelas</h3>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
            <div style="border:1px solid var(--gray-200);border-radius:var(--radius-sm);padding:16px;">
              <strong style="display:block;margin-bottom:8px;font-size:13px;color:var(--gray-700);">Semester 1</strong>
              <p style="font-size:13.5px;color:${cat1 ? 'var(--gray-800)' : 'var(--gray-400)'};white-space:pre-wrap;">${cat1 || 'Tidak ada catatan.'}</p>
            </div>
            <div style="border:1px solid var(--gray-200);border-radius:var(--radius-sm);padding:16px;">
              <strong style="display:block;margin-bottom:8px;font-size:13px;color:var(--gray-700);">Semester 2</strong>
              <p style="font-size:13.5px;color:${cat2 ? 'var(--gray-800)' : 'var(--gray-400)'};white-space:pre-wrap;">${cat2 || 'Tidak ada catatan.'}</p>
            </div>
          </div>
        </div>
      </div>
    `;

    resultContainer.querySelector('#btn-download').addEventListener('click', () => {
      exportPDF(
        Array.from(mapels).sort().map(m => ({
          mapel: m,
          sem1: sem1.find(n => n.mapel.nama === m)?.nilai_akhir ?? '-',
          sem2: sem2.find(n => n.mapel.nama === m)?.nilai_akhir ?? '-'
        })),
        [
          { label: 'Mata Pelajaran', key: 'mapel' },
          { label: 'Semester 1', key: 'sem1' },
          { label: 'Semester 2', key: 'sem2' }
        ],
        `Rapor_${siswa.nama.replace(/\s+/g, '_')}_${siswa.nisn}.pdf`,
        `Rapor Siswa — ${siswa.nama} (${siswa.nisn}) — Kelas ${siswa.kelas?.nama}`
      );
      toast.success('Downloaded!', 'Rapor berhasil diunduh dalam format PDF.');
    });
  }
}
