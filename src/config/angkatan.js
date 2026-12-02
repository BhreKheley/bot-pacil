// Nama angkatan mahasiswa Fasilkom UI per tahun masuk.
// Dipakai untuk menamai role angkatan saat verifikasi SSO UI (mis. "Cosmic 2024").
// Tahun yang belum ada di daftar tetap mendapat role cadangan "Angkatan <tahun>".
// Admin bisa menimpa atau menambah nama per server lewat konfigurasi verifikasi
// (`verification.angkatanNames`, objek { "2021": "Nama" }) tanpa mengubah file ini.

export const ANGKATAN_FASILKOM = Object.freeze({
  // Sumber: liputan CGT 2014 di bitmagz.cs.ui.ac.id (belum dikonfirmasi pengurus).
  2010: 'Turbo',
  2011: 'Kawung',
  // Sumber: pengurus server.
  2012: 'Astro',
  // Sumber: liputan CGT 2014 di bitmagz.cs.ui.ac.id (belum dikonfirmasi pengurus).
  2013: 'Angklung',
  // Sumber: pengurus server.
  2017: 'Tarung',
  2018: 'Quanta',
  2019: 'Maung',
  2020: 'Chronos',
  2022: 'Bakung',
  2023: 'Gaung',
  2024: 'Cosmic',
  2025: 'Arung',
  2026: 'Zenith',
});

/** Prefix role cadangan versi lama; role lama dengan nama ini tetap dipakai ulang. */
export const LEGACY_ANGKATAN_PREFIX = 'Angkatan';

function normalizeYear(year) {
  const parsed = Number.parseInt(String(year ?? '').trim(), 10);
  return Number.isInteger(parsed) && parsed >= 1986 && parsed <= 2100 ? parsed : null;
}

/**
 * Nama angkatan untuk tahun tertentu, atau null bila belum diketahui.
 * `overrides` (opsional) berasal dari konfigurasi server dan menang atas daftar bawaan.
 */
export function getAngkatanName(year, overrides = {}) {
  const normalized = normalizeYear(year);
  if (!normalized) return null;
  const custom = overrides?.[normalized] ?? overrides?.[String(normalized)];
  if (typeof custom === 'string' && custom.trim()) return custom.trim();
  return ANGKATAN_FASILKOM[normalized] ?? null;
}

/** Nama role angkatan: "Cosmic 2024" bila namanya diketahui, selain itu "Angkatan 2024". */
export function formatAngkatanRoleName(year, overrides = {}) {
  const normalized = normalizeYear(year);
  if (!normalized) return null;
  const name = getAngkatanName(normalized, overrides);
  return name ? `${name} ${normalized}` : `${LEGACY_ANGKATAN_PREFIX} ${normalized}`;
}

/** Nama role versi lama ("Angkatan 2024"), dipakai agar role yang sudah ada tidak diduplikasi. */
export function legacyAngkatanRoleName(year) {
  const normalized = normalizeYear(year);
  return normalized ? `${LEGACY_ANGKATAN_PREFIX} ${normalized}` : null;
}
