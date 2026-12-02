// Peta nama command lama ke susunan command baru (docs/ARSITEKTUR.md, Fase 1 sampai 3).
// Dipakai untuk memindahkan pengaturan yang tersimpan dengan kunci lama, yaitu izin per
// command (commandPolicies) dan command yang dinonaktifkan per server (disabledCommands).

/** "<command> <subcommand>" lama yang pindah ke tempat khusus. Dicek lebih dulu. */
const SUBCOMMAND_MOVES = Object.freeze({
  'ticket setup': 'kelola tiket setup',
  'ticket deploy': 'kelola tiket deploy',
  'ticket dashboard': 'kelola tiket dashboard',
  'ticket claim': 'tiket claim',
  'ticket close': 'tiket close',
  'ticket priority': 'tiket priority',
  'confession send': 'menfess kirim',
  'confession lookup': 'mod menfess',
  'birthday setchannel': 'kelola ultah setchannel',
  'report setchannel': 'kelola lapor setchannel',
  'report file': 'pacil lapor',
  'circle panel': 'kelola circle panel',
  'staff panel': 'kelola staff panel',
  'staff view': 'pacil staff',
  'customrole panel': 'kelola customrole panel',
  'customrole info': 'booster role',
  'boosthall test': 'kelola boosthall test',
  'boosthall view': 'booster hall',
  // Fase 1: command moderasi lepas.
  'timeout set': 'mod timeout',
  'timeout remove': 'mod untimeout',
  'warn add': 'mod warn',
  'warn list': 'mod warnings',
});

/** Command lama (tanpa subcommand) dan awalan barunya. Subcommand ikut di belakangnya. */
const COMMAND_MOVES = Object.freeze({
  ticket: 'kelola tiket',
  verification: 'kelola verifikasi',
  logging: 'kelola logging',
  reactroles: 'kelola reaksi',
  serverstats: 'kelola statistik',
  jointocreate: 'kelola voice',
  sticky: 'kelola sticky',
  commands: 'kelola command',
  confession: 'kelola menfess',
  giveaway: 'kelola giveaway',
  birthday: 'ultah',
  report: 'pacil lapor',
  staff: 'pacil staff',
  customrole: 'booster role',
  boosthall: 'booster hall',
  apply: 'pacil daftar',
  help: 'pacil bantuan',
  status: 'pacil status',
  info: 'pacil info',
  welcome: 'pacil sambutan',
  guide: 'pacil panduan',
  wipedata: 'pacil hapus-data',
  rank: 'level rank',
  leaderboard: 'level top',
  music: 'musik',
  play: 'musik play',
  poll: 'acara polling',
  countdown: 'acara hitung-mundur',
  embedbuilder: 'umumkan buat',
  // Fase 1: command moderasi lepas.
  ban: 'mod ban',
  kick: 'mod kick',
  unban: 'mod unban',
  purge: 'mod purge',
  timeout: 'mod timeout',
  warn: 'mod warn',
});

/**
 * Command lama yang namanya sama dengan command baru tetapi isinya berbeda.
 * "level" dulu berisi pengaturan (sekarang /kelola level), sedangkan /level yang baru berisi
 * rank dan top. Hanya kunci subcommand lama yang dipindah; kunci "level" saja dibiarkan,
 * karena kunci itu juga dipakai oleh /level yang baru.
 */
const SAME_NAME_MOVES = Object.freeze({
  level: { moved: new Set(['setup', 'dashboard', 'add', 'set', 'remove']), prefix: 'kelola level' },
});

const normalize = (key) => String(key ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Terjemahkan kunci command lama ke kunci baru, atau kembalikan null bila kunci itu bukan kunci lama.
 * Contoh: "ticket setup" menjadi "kelola tiket setup", "rank" menjadi "level rank".
 */
export function translateLegacyCommandKey(key) {
  const normalized = normalize(key);
  if (!normalized) return null;
  const [first, second, ...rest] = normalized.split(' ');

  if (second && SUBCOMMAND_MOVES[`${first} ${second}`]) {
    return [SUBCOMMAND_MOVES[`${first} ${second}`], ...rest].join(' ');
  }

  const sameName = SAME_NAME_MOVES[first];
  if (sameName) {
    if (!second || !sameName.moved.has(second)) return null;
    return [sameName.prefix, second, ...rest].join(' ');
  }

  if (COMMAND_MOVES[first]) {
    return [COMMAND_MOVES[first], second, ...rest].filter(Boolean).join(' ');
  }
  return null;
}

/**
 * Salin objek berkunci command dengan kunci lama diganti kunci baru.
 * Nilai yang sudah ada di kunci baru tidak ditimpa. Mengembalikan objek yang sama bila tidak ada perubahan.
 * `isEmpty(value)` menentukan kapan nilai di kunci baru boleh diganti.
 */
export function migrateLegacyCommandKeys(record, isEmpty = (value) => value === undefined || value === null) {
  if (!record || typeof record !== 'object') return record ?? {};
  const legacy = Object.keys(record).filter((key) => translateLegacyCommandKey(key));
  if (!legacy.length) return record;
  const next = { ...record };
  for (const key of legacy) {
    const target = translateLegacyCommandKey(key);
    if (!(target in next) || isEmpty(next[target])) next[target] = next[key];
    delete next[key];
  }
  return next;
}
