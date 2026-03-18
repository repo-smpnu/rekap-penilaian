import { supabase, supabaseAdmin } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { DataTable } from '../../components/table.js';
import { openModal, closeModal, confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';

export async function renderUsers(container) {
  const content = renderLayout(container, {
    title: 'Manajemen Pengguna',
    subtitle: 'Kelola akun guru, wali kelas, kepala sekolah, dan admin',
    actions: `<button class="btn btn-primary" id="add-user-btn">+ Tambah Pengguna</button>`,
  });

  content.innerHTML = `<div class="card" id="users-table-card"><div class="loading-overlay"><div class="spinner"></div></div></div>`;

  const tableCard = content.querySelector('#users-table-card');
  let tableInstance;

  async function loadUsers() {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('full_name');

    if (error) {
      toast.error('Gagal Memuat', error.message);
      return;
    }

    const columns = [
      { label: '#', render: (_, i) => i + 1 },
      { label: 'Nama Lengkap', key: 'full_name' },
      { label: 'Email', key: 'email' },
      { label: 'NIP', key: 'nip', render: r => r.nip || '-' },
      { label: 'Peran', render: r => `<span class="badge ${roleBadge(r.role)}">${roleLabel(r.role)}</span>` },
      {
        label: 'Aksi',
        render: r => `
          <div style="display:flex;gap:6px;">
            <button class="btn btn-secondary btn-sm edit-btn" data-id="${r.id}"><i class="ph ph-pencil-simple"></i> Edit</button>
            <button class="btn btn-danger btn-sm delete-btn" data-id="${r.id}" data-name="${r.full_name}"><i class="ph ph-trash"></i> Hapus</button>
          </div>
        `,
      },
    ];

    if (!tableInstance) {
      tableInstance = new DataTable({ container: tableCard, columns, data, perPage: 15 });
      tableInstance.render();
    } else {
      tableInstance.setData(data);
    }

    // Bind edit/delete after render
    tableCard.querySelectorAll('.edit-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const user = data.find(u => u.id === btn.dataset.id);
        if (user) openUserModal(user, loadUsers);
      });
    });
    tableCard.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        confirmDialog({
          title: 'Hapus Pengguna',
          message: `Yakin ingin menghapus pengguna <strong>${btn.dataset.name}</strong>? Aksi ini tidak dapat dibatalkan.`,
          onConfirm: async () => {
            const { error } = await supabase.from('profiles').delete().eq('id', btn.dataset.id);
            if (error) { toast.error('Gagal Hapus', error.message); return; }
            toast.success('Dihapus!', `Pengguna "${btn.dataset.name}" berhasil dihapus.`);
            loadUsers();
          },
        });
      });
    });
  }

  document.getElementById('add-user-btn').addEventListener('click', () => openUserModal(null, loadUsers));
  await loadUsers();
}

function openUserModal(user, onSaved) {
  const isEdit = !!user;
  const modal = openModal({
    title: isEdit ? '<i class="ph ph-pencil-simple"></i> Edit Pengguna' : '+ Tambah Pengguna',
    size: '',
    body: `
      <form id="user-form">
        <div class="form-group">
          <label class="form-label">Nama Lengkap *</label>
          <input type="text" class="form-control" id="full_name" value="${user?.full_name || ''}" placeholder="Nama lengkap" required />
        </div>
        <div class="form-group">
          <label class="form-label">Email *</label>
          <input type="email" class="form-control" id="email" value="${user?.email || ''}" placeholder="email@sekolah.sch.id" ${isEdit ? 'disabled' : 'required'} />
          ${isEdit ? '<p class="form-error" style="color:var(--gray-500)">Email tidak dapat diubah setelah dibuat.</p>' : ''}
        </div>
        ${!isEdit ? `
          <div class="form-group">
            <label class="form-label">Password *</label>
            <input type="password" class="form-control" id="password" placeholder="Min. 8 karakter" required minlength="8" />
          </div>
        ` : ''}
        <div class="form-group">
          <label class="form-label">NIP</label>
          <input type="text" class="form-control" id="nip" value="${user?.nip || ''}" placeholder="Nomor Induk Pegawai" />
        </div>
        <div class="form-group">
          <label class="form-label">Peran *</label>
          <select class="form-control" id="role" required>
            <option value="">-- Pilih Peran --</option>
            ${['admin','kepala_sekolah','wali_kelas','guru'].map(r => `<option value="${r}" ${user?.role === r ? 'selected' : ''}>${roleLabel(r)}</option>`).join('')}
          </select>
        </div>
        <div id="form-error" style="display:none;color:var(--danger-600);font-size:13px;padding:10px;background:var(--danger-50);border-radius:6px;margin-top:8px;"></div>
      </form>
    `,
    footer: `
      <button class="btn btn-secondary" id="modal-cancel">Batal</button>
      <button class="btn btn-primary" id="modal-save"><i class="ph ph-floppy-disk"></i> Simpan</button>
    `,
  });

  modal.querySelector('#modal-cancel').addEventListener('click', closeModal);
  modal.querySelector('#modal-save').addEventListener('click', async () => {
    const saveBtn = modal.querySelector('#modal-save');
    const errorEl = modal.querySelector('#form-error');
    errorEl.style.display = 'none';

    const full_name = modal.querySelector('#full_name').value.trim();
    const nip = modal.querySelector('#nip').value.trim();
    const role = modal.querySelector('#role').value;

    if (!full_name || !role) {
      errorEl.textContent = 'Nama dan Peran wajib diisi.';
      errorEl.style.display = 'block';
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = '⏳ Menyimpan...';

    try {
      if (isEdit) {
        const { error } = await supabase.from('profiles').update({ full_name, nip, role }).eq('id', user.id);
        if (error) throw error;
        toast.success('Berhasil!', `Data ${full_name} berhasil diperbarui.`);
      } else {
        const email = modal.querySelector('#email').value.trim();
        const password = modal.querySelector('#password').value;

        // Create auth user securely using the secondary client
        const { data: suData, error: suErr } = await supabaseAdmin.auth.signUp({
          email, 
          password,
          options: {
            data: { full_name, role, nip }
          }
        });
        if (suErr) throw suErr;

        // Insert into profile using the main admin client
        const { error: profileErr } = await supabase.from('profiles').insert({
          id: suData.user.id,
          full_name, email, nip, role,
        });
        if (profileErr) throw profileErr;
        
        toast.success('Berhasil!', `Pengguna ${full_name} berhasil ditambahkan.`);
      }

      closeModal();
      onSaved?.();
    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.style.display = 'block';
      toast.error('Gagal', err.message);
      saveBtn.disabled = false;
      saveBtn.textContent = '<i class="ph ph-floppy-disk"></i> Simpan';
    }
  });
}

function roleLabel(r) {
  return { admin: 'Admin', kepala_sekolah: 'Kepala Sekolah', wali_kelas: 'Wali Kelas', guru: 'Guru' }[r] || r;
}
function roleBadge(r) {
  return { admin: 'badge-red', kepala_sekolah: 'badge-blue', wali_kelas: 'badge-green', guru: 'badge-yellow' }[r] || 'badge-gray';
}
