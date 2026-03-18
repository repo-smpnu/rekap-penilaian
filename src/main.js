import './style.css';
import { initAuth, getRole } from './lib/auth.js';
import { startRouter, registerRoute, navigate } from './lib/router.js';

// Pages
import { renderLogin } from './pages/login.js';
import { renderAdminDashboard } from './pages/admin/dashboard.js';
import { renderUsers } from './pages/admin/users.js';
import { renderSiswa } from './pages/admin/siswa.js';
import { renderGuru } from './pages/admin/guru.js';
import { renderKelas } from './pages/admin/kelas.js';
import { renderMapel } from './pages/admin/mapel.js';
import { renderBobot } from './pages/admin/bobot.js';
import { renderImportSiswa } from './pages/admin/import-siswa.js';
import { renderImportGuru } from './pages/admin/import-guru.js';
import { renderImportMapel } from './pages/admin/import-mapel.js';
import { renderImportNilai } from './pages/admin/import-nilai.js';
import { renderKsDashboard } from './pages/kepala-sekolah/dashboard.js';
import { renderKsLaporan } from './pages/kepala-sekolah/laporan.js';
import { renderKsMonitoring } from './pages/kepala-sekolah/monitoring.js';
import { renderWkDashboard } from './pages/wali-kelas/dashboard.js';
import { renderWkNilaiKelas } from './pages/wali-kelas/nilai-kelas.js';
import { renderWkCatatan } from './pages/wali-kelas/catatan.js';
import { renderGuruDashboard } from './pages/guru/dashboard.js';
import { renderInputNilai } from './pages/guru/input-nilai.js';
import { renderRapor } from './pages/guru/rapor.js';

const app = document.getElementById('app');

// Role → default route mapping
const DEFAULT_ROUTES = {
  admin: '/admin/dashboard',
  kepala_sekolah: '/ks/dashboard',
  wali_kelas: '/wk/dashboard',
  guru: '/guru/dashboard',
};

// Auth guard
async function authGuard(hash) {
  const role = getRole();
  const isLoginPage = hash === '#/login' || hash === '#/';

  if (!role && !isLoginPage) {
    navigate('/login');
    return false;
  }
  if (role && isLoginPage) {
    navigate(DEFAULT_ROUTES[role] || '/admin/dashboard');
    return false;
  }

  // Role-based route protection
  const adminRoutes = hash.startsWith('#/admin');
  const ksRoutes    = hash.startsWith('#/ks');
  const wkRoutes    = hash.startsWith('#/wk');
  const guruRoutes  = hash.startsWith('#/guru');

  if (adminRoutes && role !== 'admin') { navigate(DEFAULT_ROUTES[role]); return false; }
  if (ksRoutes    && role !== 'kepala_sekolah') { navigate(DEFAULT_ROUTES[role]); return false; }
  if (wkRoutes    && role !== 'wali_kelas') { navigate(DEFAULT_ROUTES[role]); return false; }
  if (guruRoutes  && !['guru', 'wali_kelas', 'kepala_sekolah'].includes(role)) { navigate(DEFAULT_ROUTES[role]); return false; }

  return true;
}

// Register routes
registerRoute('/',                  (c) => renderLogin(c));
registerRoute('/login',             (c) => renderLogin(c));
registerRoute('/admin/dashboard',   (c) => renderAdminDashboard(c));
registerRoute('/admin/users',       (c) => renderUsers(c));
registerRoute('/admin/siswa',       (c) => renderSiswa(c));
registerRoute('/admin/guru',        (c) => renderGuru(c));
registerRoute('/admin/kelas',       (c) => renderKelas(c));
registerRoute('/admin/mapel',       (c) => renderMapel(c));
registerRoute('/admin/bobot',       (c) => renderBobot(c));
registerRoute('/admin/import-siswa',(c) => renderImportSiswa(c));
registerRoute('/admin/import-guru', (c) => renderImportGuru(c));
registerRoute('/admin/import-mapel',(c) => renderImportMapel(c));
registerRoute('/admin/import-nilai',(c) => renderImportNilai(c));
registerRoute('/ks/dashboard',      (c) => renderKsDashboard(c));
registerRoute('/ks/laporan',        (c) => renderKsLaporan(c));
registerRoute('/ks/monitoring',     (c) => renderKsMonitoring(c));
registerRoute('/wk/dashboard',      (c) => renderWkDashboard(c));
registerRoute('/wk/nilai-kelas',    (c) => renderWkNilaiKelas(c));
registerRoute('/wk/catatan',        (c) => renderWkCatatan(c));
registerRoute('/guru/dashboard',    (c) => renderGuruDashboard(c));
registerRoute('/guru/input-nilai',  (c) => renderInputNilai(c));
registerRoute('/guru/rapor',        (c) => renderRapor(c));

// 404
registerRoute('/404', (c) => {
  c.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:center;min-height:100vh;background:var(--gray-50)">
      <div class="empty-state">
        <div class="empty-icon"><i class="ph ph-magnifying-glass"></i></div>
        <h3 style="font-size:24px">Halaman Tidak Ditemukan</h3>
        <p>Halaman yang Anda cari tidak ada.</p>
        <button class="btn btn-primary" style="margin-top:16px" onclick="history.back()">← Kembali</button>
      </div>
    </div>
  `;
});

// Boot
async function main() {
  await initAuth();
  startRouter(app, authGuard);
}

main();
