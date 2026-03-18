import { supabase } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { DataTable } from '../../components/table.js';

export async function renderKsMonitoring(container) {
  const content = renderLayout(container, {
    title: 'Monitoring Guru',
    subtitle: 'Pantau kinerja guru dalam menginput nilai siswa',
  });

  content.innerHTML = `
    <div class="card" id="monitoring-table-card">
      <div class="loading-overlay"><div class="spinner"></div></div>
    </div>
  `;

  const tableCard = content.querySelector('#monitoring-table-card');

  const [guruRes, nilaiRes, mapelKelasRes] = await Promise.all([
    supabase.from('profiles').select('id,full_name,nip').eq('role', 'guru').order('full_name'),
    supabase.from('nilai').select('guru_id'),
    supabase.from('guru_mapel_kelas').select('guru_id, kelas:kelas_id(nama), mapel:mapel_id(nama)'),
  ]);

  const nilaiCount = {};
  (nilaiRes.data || []).forEach(n => {
    nilaiCount[n.guru_id] = (nilaiCount[n.guru_id] || 0) + 1;
  });

  const mapelKelasMap = {};
  (mapelKelasRes.data || []).forEach(m => {
    if (!mapelKelasMap[m.guru_id]) mapelKelasMap[m.guru_id] = [];
    mapelKelasMap[m.guru_id].push(`${m.mapel?.nama || '-'} - ${m.kelas?.nama || '-'}`);
  });

  const data = (guruRes.data || []).map(g => ({
    ...g,
    jumlah_nilai: nilaiCount[g.id] || 0,
    penugasan: mapelKelasMap[g.id] || [],
  }));

  const columns = [
    { label: '#', render: (r, i, idx) => idx + 1 },
    { label: 'Nama Guru', key: 'full_name' },
    { label: 'NIP', render: r => r.nip || '-' },
    { label: 'Penugasan', render: r => r.penugasan.length ? r.penugasan.slice(0, 2).join('<br>') + (r.penugasan.length > 2 ? `<br><em style="color:var(--gray-500)">+${r.penugasan.length - 2} lainnya</em>` : '') : '<span class="badge badge-gray">Belum Ditugaskan</span>' },
    { label: 'Nilai Diinput', render: r => `<span class="badge ${r.jumlah_nilai > 0 ? 'badge-green' : 'badge-gray'}">${r.jumlah_nilai} nilai</span>` },
    { label: 'Status', render: r => `<span class="badge ${r.jumlah_nilai > 0 ? 'badge-green' : 'badge-yellow'}">${r.jumlah_nilai > 0 ? '✅ Aktif' : '⏳ Belum Input'}</span>` },
  ];

  const table = new DataTable({ container: tableCard, columns, data, perPage: 30 });
  table.render();
}
