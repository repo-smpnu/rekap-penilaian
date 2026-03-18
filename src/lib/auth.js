import { supabase } from './supabase.js';

let currentUser = null;
let currentProfile = null;

export async function initAuth() {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) {
    currentUser = session.user;
    currentProfile = await fetchProfile(session.user.id);
  }
  return { user: currentUser, profile: currentProfile };
}

export async function login(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  currentUser = data.user;
  currentProfile = await fetchProfile(data.user.id);
  return currentProfile;
}

export async function logout() {
  await supabase.auth.signOut();
  currentUser = null;
  currentProfile = null;
}

export function getUser() { return currentUser; }
export function getProfile() { return currentProfile; }
export function getRole() { return currentProfile?.role || null; }

async function fetchProfile(userId) {
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  return data;
}

export async function refreshProfile() {
  if (!currentUser) return null;
  currentProfile = await fetchProfile(currentUser.id);
  return currentProfile;
}

// Role check helpers
export const isAdmin = () => getRole() === 'admin';
export const isKepalaSekolah = () => getRole() === 'kepala_sekolah';
export const isWaliKelas = () => getRole() === 'wali_kelas';
export const isGuru = () => getRole() === 'guru';
