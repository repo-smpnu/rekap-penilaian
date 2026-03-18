import { getProfile, getRole, logout } from '../lib/auth.js';
import { navigate } from '../lib/router.js';
import { toast } from './toast.js';

const NAV_CONFIG = {
  admin: [
    { label: 'Dashboard', icon: '<i class="ph ph-house"></i>', path: '/admin/dashboard' },
    { label: 'Manajemen Pengguna', icon: '<i class="ph ph-users"></i>', path: '/admin/users' },
    { label: 'Data Guru', icon: '<i class="ph ph-chalkboard-teacher"></i>', path: '/admin/guru' },
    { label: 'Data Siswa', icon: '<i class="ph ph-student"></i>', path: '/admin/siswa' },
    { label: 'Data Kelas', icon: '<i class="ph ph-buildings"></i>', path: '/admin/kelas' },
    { label: 'Mata Pelajaran', icon: '<i class="ph ph-books"></i>', path: '/admin/mapel' },
    { label: 'Bobot Nilai', icon: '<i class="ph ph-scales"></i>', path: '/admin/bobot' },
    { label: '─ Import Data ─', type: 'section' },
    { label: 'Import Siswa', icon: '<i class="ph ph-download-simple"></i>', path: '/admin/import-siswa' },
    { label: 'Import Guru', icon: '<i class="ph ph-download-simple"></i>', path: '/admin/import-guru' },
    { label: 'Import Mapel', icon: '<i class="ph ph-download-simple"></i>', path: '/admin/import-mapel' },
    { label: 'Import Nilai', icon: '<i class="ph ph-download-simple"></i>', path: '/admin/import-nilai' },
  ],
  kepala_sekolah: [
    { label: 'Dashboard', icon: '<i class="ph ph-house"></i>', path: '/ks/dashboard' },
    { label: 'Laporan Nilai', icon: '<i class="ph ph-chart-bar"></i>', path: '/ks/laporan' },
    { label: 'Monitoring Guru', icon: '<i class="ph ph-eye"></i>', path: '/ks/monitoring' },
  ],
  wali_kelas: [
    { label: 'Dashboard', icon: '<i class="ph ph-house"></i>', path: '/wk/dashboard' },
    { label: 'Nilai Kelas', icon: '<i class="ph ph-clipboard-text"></i>', path: '/wk/nilai-kelas' },
    { label: 'Catatan Siswa', icon: '<i class="ph ph-pencil-simple"></i>', path: '/wk/catatan' },
  ],
  guru: [
    { label: 'Dashboard', icon: '<i class="ph ph-house"></i>', path: '/guru/dashboard' },
    { label: 'Input Nilai', icon: '<i class="ph ph-pen"></i>', path: '/guru/input-nilai' },
    { label: 'Rapor Siswa', icon: '<i class="ph ph-file-text"></i>', path: '/guru/rapor' },
  ],
};

const ROLE_LABELS = {
  admin: 'Administrator',
  kepala_sekolah: 'Kepala Sekolah',
  wali_kelas: 'Wali Kelas',
  guru: 'Guru',
};

export function renderNavbar(container) {
  const profile = getProfile();
  const role = getRole();
  let navItems = [];
  if (role === 'admin') navItems = NAV_CONFIG.admin;
  else if (role === 'kepala_sekolah') navItems = [...NAV_CONFIG.kepala_sekolah, { label: '─ Menu Guru ─', type: 'section' }, ...NAV_CONFIG.guru];
  else if (role === 'wali_kelas') navItems = [...NAV_CONFIG.wali_kelas, { label: '─ Menu Guru ─', type: 'section' }, ...NAV_CONFIG.guru];
  else if (role === 'guru') navItems = NAV_CONFIG.guru;
  const currentHash = window.location.hash.replace('#', '');
  const initials = (profile?.full_name || 'U').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  const sidebarHTML = `
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-logo">
        <div class="logo-icon"><i class="ph ph-notebook"></i></div>
        <div class="logo-text">Rapor<span>Ku</span></div>
        <button id="sidebar-close-btn" class="sidebar-close-btn"><i class="ph ph-x"></i></button>
      </div>
      <div class="sidebar-user">
        <div class="avatar">${initials}</div>
        <div class="user-info">
          <div class="user-name">${profile?.full_name || 'Pengguna'}</div>
          <div class="user-role">${ROLE_LABELS[role] || role}</div>
        </div>
      </div>
      <nav class="sidebar-nav">
        ${navItems.map(item => {
          if (item.type === 'section') {
            return `<div class="nav-section-label" style="margin-top:8px;">${item.label}</div>`;
          }
          const isActive = currentHash === item.path;
          return `
            <div class="nav-item ${isActive ? 'active' : ''}" data-path="${item.path}">
              <span class="nav-icon">${item.icon}</span>
              <span>${item.label}</span>
            </div>
          `;
        }).join('')}
      </nav>
      <div class="sidebar-footer">
        <button class="btn-logout" id="logout-btn">
          <span><i class="ph ph-sign-out"></i></span> Keluar
        </button>
      </div>
    </aside>
  `;

  // Prepend sidebar to container
  const sidebarWrapper = document.createElement('div');
  sidebarWrapper.innerHTML = sidebarHTML;
  const sidebar = sidebarWrapper.firstElementChild;

  // Bind nav items
  sidebar.querySelectorAll('.nav-item[data-path]').forEach(el => {
    el.addEventListener('click', () => {
      navigate(el.dataset.path);
      // Update active state
      sidebar.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
      el.classList.add('active');
      
      // Close sidebar if on mobile
      sidebar.classList.remove('open');
      const overlay = document.querySelector('.sidebar-overlay');
      if (overlay) overlay.classList.remove('active');
    });
  });

  // Logout
  sidebar.querySelector('#logout-btn').addEventListener('click', async () => {
    try {
      await logout();
      toast.success('Berhasil Keluar', 'Sampai jumpa!');
      setTimeout(() => navigate('/login'), 500);
    } catch (e) {
      toast.error('Gagal Keluar', e.message);
    }
  });

  return sidebar;
}

export function renderLayout(appContainer, { title, subtitle, actions = '', content = '' } = {}) {
  const sidebar = renderNavbar(appContainer);

  appContainer.innerHTML = '';
  appContainer.appendChild(sidebar);

  const overlay = document.createElement('div');
  overlay.className = 'sidebar-overlay';
  appContainer.appendChild(overlay);

  const main = document.createElement('div');
  main.className = 'main-content';
  main.innerHTML = `
    <div class="topbar">
      <div class="topbar-header" id="topbar-header">
        <div class="topbar-title">
          <h1>${title || ''}</h1>
          ${subtitle ? `<p>${subtitle}</p>` : ''}
        </div>
      </div>
      <div class="topbar-actions">${actions}</div>
    </div>
    <div class="page-content" id="page-content">
      ${content}
    </div>
  `;

  // Mobile sidebar toggle
  const hamburger = document.createElement('button');
  hamburger.style.cssText = 'display:none;background:none;border:none;font-size:24px;cursor:pointer;margin-right:8px;';
  hamburger.innerHTML = '<i class="ph ph-list"></i>';
  hamburger.addEventListener('click', () => {
    sidebar.classList.add('open');
    overlay.classList.add('active');
  });

  const closeSidebar = () => {
    sidebar.classList.remove('open');
    overlay.classList.remove('active');
  };

  overlay.addEventListener('click', closeSidebar);
  const sidebarCloseBtn = sidebar.querySelector('#sidebar-close-btn');
  if (sidebarCloseBtn) sidebarCloseBtn.addEventListener('click', closeSidebar);

  const topbarHeader = main.querySelector('#topbar-header');
  topbarHeader.insertBefore(hamburger, topbarHeader.firstChild);

  if (window.innerWidth < 768) {
    hamburger.style.display = 'flex';
  }
  window.addEventListener('resize', () => {
    hamburger.style.display = window.innerWidth < 768 ? 'flex' : 'none';
  });

  appContainer.appendChild(main);
  return main.querySelector('#page-content');
}
