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

/**
 * Label angkatan dari role member, mis. "Cosmic 2024" atau "Angkatan 2021".
 * Mengenali role bernama angkatan dan role lama "Angkatan <tahun>". Null bila tidak ada.
 * Bila member punya beberapa role angkatan, tahun paling awal yang dipakai (tahun masuk).
 */
export function getMemberAngkatanLabel(member, overrides = {}) {
  const roles = member?.roles?.cache;
  if (!roles) return null;
  const years = [];
  for (const role of roles.values()) {
    const match = /^(.+?)\s+(\d{4})$/.exec(String(role?.name ?? '').trim());
    if (!match) continue;
    const year = Number(match[2]);
    const label = formatAngkatanRoleName(year, overrides);
    if (!label) continue;
    const name = match[1].toLowerCase();
    const known = getAngkatanName(year, overrides)?.toLowerCase();
    if (name === LEGACY_ANGKATAN_PREFIX.toLowerCase() || (known && name === known)) years.push(year);
  }
  if (!years.length) return null;
  return formatAngkatanRoleName(Math.min(...years), overrides);
}

/** Batas isian nama angkatan dari panel /pacilsetup. */
export const ANGKATAN_NAME_MAX_LENGTH = 24;

/**
 * Baca isian admin "2021 = Nama" (satu tahun per baris) menjadi objek { "2021": "Nama" }.
 * Baris kosong diabaikan. Baris "2021 =" (nama kosong) menghapus nama tahun itu dari override.
 * @returns {{ names: Record<string, string>, errors: string[] }}
 */
export function parseAngkatanNamesInput(text) {
  const names = {};
  const errors = [];
  const lines = String(text ?? '').split(/\r?\n/);
  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line) return;
    const match = /^(\d{4})\s*[=:]\s*(.*)$/.exec(line);
    const year = match ? normalizeYear(match[1]) : null;
    if (!year) {
      errors.push(`Baris ${index + 1}: tulis dengan format "2021 = Nama".`);
      return;
    }
    const name = match[2].trim().replace(/\s+/g, ' ');
    if (!name) return;
    if (name.length > ANGKATAN_NAME_MAX_LENGTH || !/^[\p{L}\p{N} '-]+$/u.test(name)) {
      errors.push(`Baris ${index + 1}: nama hanya huruf, angka, spasi, tanda hubung, maksimal ${ANGKATAN_NAME_MAX_LENGTH} karakter.`);
      return;
    }
    names[String(year)] = name;
  });
  return { names, errors };
}

/** Kebalikan parseAngkatanNamesInput, untuk mengisi ulang formulir. */
export function formatAngkatanNamesInput(names = {}) {
  return Object.entries(names ?? {})
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([year, name]) => `${year} = ${name}`)
    .join('\n');
}
