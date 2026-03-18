import { login } from '../lib/auth.js';
import { navigate } from '../lib/router.js';
import { toast } from '../components/toast.js';

export function renderLogin(container) {
  container.innerHTML = `
    <div class="login-page">
      <div class="login-left">
        <div class="login-card">
          <div class="login-logo">
            <div class="logo-mark"><i class="ph ph-notebook"></i></div>
            <h1>RaportKu</h1>
            <p>Sistem Manajemen Nilai Digital Terpadu</p>
          </div>
          <form id="login-form">
            <div class="form-group">
              <label class="form-label" for="email">Email Pengguna</label>
              <input type="email" id="email" class="form-control" placeholder="nama@sekolah.sch.id" required autocomplete="email" />
            </div>
            <div class="form-group">
              <label class="form-label" for="password">Kata Sandi</label>
              <div style="position:relative">
                <input type="password" id="password" class="form-control" placeholder="••••••••" required autocomplete="current-password" />
                <button type="button" id="toggle-pw" style="position:absolute;right:12px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:var(--gray-400);font-size:16px;"><i class="ph ph-eye"></i></button>
              </div>
            </div>
            <div id="login-error" style="display:none;background:var(--danger-50);border:1px solid #fecaca;border-radius:var(--radius-sm);padding:10px 14px;font-size:13px;color:var(--danger-600);margin-bottom:14px;"></div>
            <button type="submit" id="login-btn" class="btn btn-primary btn-lg w-full" style="justify-content:center;margin-top:4px;width:100%;border-radius:var(--radius-md);">
              Masuk ke Dasbor
            </button>
          </form>
          <p style="text-align:center;font-size:12px;color:var(--gray-400);margin-top:32px;">
            RaportKu © ${new Date().getFullYear()} — <a href="https://wa.me/6285133449634?text=Assalamu%27alaikum%2C%20saya%20ingin%20meminta%20bantuan%20terkait%20aplikasi%20web%20rekap%20nilai%20smpnu" target="_blank" style="color:var(--primary-600);font-weight:500;">Bantuan</a>
          </p>
        </div>
      </div>
      <div class="login-right">
        <img src="/login-bg.png" alt="Ilustrasi RaportKu Edukasi" class="hero-img" />
      </div>
    </div>
  `;

  const form = container.querySelector('#login-form');
  const emailInput = container.querySelector('#email');
  const pwInput = container.querySelector('#password');
  const errorBox = container.querySelector('#login-error');
  const loginBtn = container.querySelector('#login-btn');
  const togglePw = container.querySelector('#toggle-pw');

  togglePw.addEventListener('click', () => {
    const isText = pwInput.type === 'text';
    pwInput.type = isText ? 'password' : 'text';
    togglePw.textContent = isText ? '<i class="ph ph-eye"></i>' : '<i class="ph ph-eye-slash"></i>';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.style.display = 'none';
    loginBtn.disabled = true;
    loginBtn.textContent = '⏳ Memproses...';

    try {
      const profile = await login(emailInput.value.trim(), pwInput.value);

      if (!profile) {
        throw new Error('Akun tidak ditemukan atau belum dikonfigurasi. Hubungi Admin.');
      }

      toast.success('Selamat Datang!', `Halo, ${profile.full_name}!`);

      const roleRoutes = {
        admin: '/admin/dashboard',
        kepala_sekolah: '/ks/dashboard',
        wali_kelas: '/wk/dashboard',
        guru: '/guru/dashboard',
      };

      setTimeout(() => navigate(roleRoutes[profile.role] || '/admin/dashboard'), 500);
    } catch (err) {
      const msg = err.message || 'Email atau password salah.';
      errorBox.textContent = '<i class="ph ph-warning"></i> ' + msg;
      errorBox.style.display = 'block';
      toast.error('Login Gagal', msg);
      loginBtn.disabled = false;
      loginBtn.textContent = 'Masuk';
    }
  });
}
