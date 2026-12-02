// Tampilan modul hub dashboard /pacilsetup. Semua fungsi menerima data biasa (tanpa akses database)
// dan mengembalikan payload pesan { content, embeds, components } yang siap dikirim/diedit.

import {
  ActionRowBuilder, ChannelSelectMenuBuilder, ChannelType, RoleSelectMenuBuilder, StringSelectMenuBuilder,
} from 'discord.js';
import { pacilButtons, pacilId, pacilPanel } from './pacil.js';
import { POLICY_LIMITS, formatCooldown, normalizePolicy } from '../services/commandPolicyLogic.js';

export const CFG = 'pacilcfg';
export const cid = (...parts) => pacilId(CFG, ...parts);

export const POST_CHANNEL_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement];
const POLICY_CHANNEL_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice, ChannelType.GuildForum, ChannelType.GuildCategory];
const PAGE_SIZE = 25;

const channelText = (id) => (id ? `<#${id}>` : '—');
const onOff = (value) => (value ? '🟢 Aktif' : '🔴 Nonaktif');
const yesNo = (value) => (value ? 'Ya' : 'Tidak');
const mentionIds = (ids, format, cap = 8) => {
  if (!ids?.length) return '—';
  const shown = ids.slice(0, cap).map(format).join(' ');
  return ids.length > cap ? `${shown} +${ids.length - cap}` : shown;
};

const payload = (notice, embed, components) => ({ content: notice ?? '', embeds: [embed], components });
const row = (...components) => new ActionRowBuilder().addComponents(...components);
const backButton = (to = 'home') => ({ id: cid('go', to), label: 'Kembali', emoji: '↩️', style: 'secondary' });

export function menfessView({ config, notice, guild }) {
  const embed = pacilPanel({
    title: 'Pengaturan Menfess',
    icon: '💌',
    tone: config.enabled ? 'success' : 'warning',
    description: 'Menfess anonim dengan antrean moderator dan balasan lewat thread. Identitas pengirim hanya terlihat di channel review.',
    fields: [
      { name: 'Status', value: onOff(config.enabled), inline: true },
      { name: 'Channel publik', value: channelText(config.channelId), inline: true },
      { name: 'Channel review', value: channelText(config.reviewChannelId), inline: true },
      { name: 'Role moderator', value: config.moderatorRoleId ? `<@&${config.moderatorRoleId}>` : '—', inline: true },
      { name: 'Persetujuan moderator', value: yesNo(config.requireApproval), inline: true },
      { name: 'Jeda kirim', value: `${config.cooldownMinutes} menit`, inline: true },
      { name: 'Balasan di thread', value: `${onOff(config.repliesEnabled)}\nJeda: ${config.replyCooldownSeconds} detik`, inline: true },
    ],
  });

  const toggles = pacilButtons([
    { id: cid('mf', 'enabled'), label: config.enabled ? 'Matikan' : 'Aktifkan', emoji: config.enabled ? '⏸️' : '▶️', style: config.enabled ? 'secondary' : 'success' },
    { id: cid('mf', 'approval'), label: config.requireApproval ? 'Tanpa Persetujuan' : 'Wajib Persetujuan', emoji: '🛂', style: 'secondary' },
    { id: cid('mf', 'replies'), label: config.repliesEnabled ? 'Matikan Balasan' : 'Aktifkan Balasan', emoji: '💬', style: 'secondary' },
    { id: cid('mf', 'cooldown'), label: 'Atur Jeda', emoji: '⏱️', style: 'primary' },
    backButton(),
  ]);

  const publicSelect = new ChannelSelectMenuBuilder()
    .setCustomId(cid('mfch', 'channelId'))
    .setPlaceholder('Channel publik tempat menfess diposting')
    .setChannelTypes(POST_CHANNEL_TYPES)
    .setMinValues(0).setMaxValues(1);
  const reviewSelect = new ChannelSelectMenuBuilder()
    .setCustomId(cid('mfch', 'reviewChannelId'))
    .setPlaceholder('Channel review khusus moderator')
    .setChannelTypes(POST_CHANNEL_TYPES)
    .setMinValues(0).setMaxValues(1);
  const roleSelect = new RoleSelectMenuBuilder()
    .setCustomId(cid('mfrole'))
    .setPlaceholder('Role moderator yang boleh meninjau')
    .setMinValues(0).setMaxValues(1);
  if (config.channelId && (!guild || guild.channels?.cache?.has(config.channelId))) publicSelect.setDefaultChannels(config.channelId);
  if (config.reviewChannelId && (!guild || guild.channels?.cache?.has(config.reviewChannelId))) reviewSelect.setDefaultChannels(config.reviewChannelId);
  if (config.moderatorRoleId && (!guild || guild.roles?.cache?.has(config.moderatorRoleId))) roleSelect.setDefaultRoles(config.moderatorRoleId);

  const deploy = pacilButtons([
    { id: 'setup:act:deploy_confess_panel', label: 'Pasang Panel Publik', emoji: '📌', style: 'success' },
  ]);

  return payload(notice, embed, [...toggles, row(publicSelect), row(reviewSelect), row(roleSelect), ...deploy]);
}

export function stickyView({ stickies, limit, notice }) {
  const lines = stickies.slice(0, 15).map((s) => `• <#${s.channelId}> — **${String(s.title || 'Tanpa judul').slice(0, 60)}**`);
  const embed = pacilPanel({
    title: 'Sticky Message',
    icon: '📌',
    tone: 'panel',
    description: stickies.length
      ? lines.join('\n') + (stickies.length > 15 ? `\n…dan ${stickies.length - 15} lainnya` : '')
      : 'Belum ada sticky message di server ini.',
    fields: [
      { name: 'Terpakai', value: `${stickies.length} dari ${limit}`, inline: true },
      { name: 'Cara mengatur', value: '`/kelola sticky set` untuk membuat atau mengubah\n`/kelola sticky remove` untuk menghapus\n`/kelola sticky list` untuk melihat isinya', inline: false },
    ],
  });
  return payload(notice, embed, pacilButtons([backButton()]));
}

export function jtcView({ triggers, activeRooms, notice }) {
  const embed = pacilPanel({
    title: 'Join to Create',
    icon: '🎙️',
    tone: 'panel',
    description: triggers.length
      ? 'Masuk ke channel pemicu, lalu bot membuatkan ruang voice sementara lengkap dengan panel kontrol untuk pemiliknya.'
      : 'Belum ada channel pemicu. Jalankan `/kelola voice setup` untuk membuatnya.',
    fields: [
      { name: 'Channel pemicu', value: mentionIds(triggers, channelText), inline: true },
      { name: 'Ruang aktif', value: String(activeRooms), inline: true },
      { name: 'Pengaturan lanjutan', value: '`/kelola voice dashboard` untuk nama, batas, bitrate, region, dan mode video bawaan.', inline: false },
    ],
  });
  return payload(notice, embed, pacilButtons([backButton()]));
}

export function accessView({ disabledCommands, disabledCategories, notice }) {
  const embed = pacilPanel({
    title: 'Aktif / Nonaktif Command',
    icon: '🚦',
    tone: 'panel',
    description: 'Matikan command atau satu kategori penuh untuk server ini. Command `/pacilsetup` dan `/kelola command` selalu aktif supaya kamu tidak terkunci.',
    fields: [
      { name: 'Command nonaktif', value: String(disabledCommands), inline: true },
      { name: 'Kategori nonaktif', value: String(disabledCategories), inline: true },
      { name: 'Buka dashboard', value: 'Jalankan `/kelola command` untuk mengatur per kategori atau per command.', inline: false },
    ],
  });
  return payload(notice, embed, pacilButtons([backButton()]));
}

export const OTHER_DASHBOARDS = [
  ['🎫 Tiket Bantuan', '/kelola tiket dashboard'],
  ['📝 Audit Logging', '/kelola logging dashboard'],
  ['✅ Verifikasi Mahasiswa', '/kelola verifikasi dashboard'],
  ['📊 Leveling & XP', '/kelola level dashboard'],
  ['🎭 Reaction Role', '/kelola reaksi dashboard'],
];

export function otherView({ notice } = {}) {
  const embed = pacilPanel({
    title: 'Pusat Kontrol Fitur Tambahan',
    icon: '🧰',
    tone: 'panel',
    description: [
      'Setiap modul berikut memiliki panel pengaturan dan dashboard khusus.',
      'Gunakan tombol di bawah untuk memasang panel publik langsung ke channel ini, atau jalankan command terkait.',
    ].join('\n'),
    fields: OTHER_DASHBOARDS.map(([name, command]) => ({ name, value: `Command: \`${command}\``, inline: true })),
  });

  const row1 = pacilButtons([
    { id: 'setup:act:deploy_ticket_cat_bantuan', label: 'Tiket Bantuan', emoji: '💬', style: 'primary' },
    { id: 'setup:act:deploy_ticket_cat_report', label: 'Tiket Report', emoji: '🚨', style: 'danger' },
    { id: 'setup:act:deploy_ticket_cat_suggestion', label: 'Tiket Suggestion', emoji: '💡', style: 'primary' },
  ]);

  const row2 = pacilButtons([
    { id: 'setup:act:deploy_staff_panel', label: 'Panel Staff', emoji: '🏛️', style: 'success' },
    { id: 'setup:act:deploy_verify_panel', label: 'Verifikasi', emoji: '✅', style: 'success' },
    backButton(),
  ]);

  return {
    content: notice ?? '',
    embeds: [embed],
    components: [row1, row2],
  };
}

export function permCategoryView({ categories, notice }) {
  const embed = pacilPanel({
    title: 'Izin Command',
    icon: '🛡️',
    tone: 'panel',
    description: [
      'Batasi siapa, di mana, dan seberapa sering sebuah command bisa dipakai.',
      '',
      '• **Role**: hanya role terpilih yang boleh.',
      '• **Channel**: hanya di channel atau kategori terpilih.',
      '• **Cooldown**: jeda antar pemakaian per orang.',
      '',
      'Pengurus dengan izin Manage Server tidak pernah terkena batas ini. Pilih kategori dulu.',
    ].join('\n'),
  });
  const menu = new StringSelectMenuBuilder()
    .setCustomId(cid('permcat'))
    .setPlaceholder('Pilih kategori command…')
    .addOptions(categories.slice(0, 25).map((c) => ({
      label: c.displayName.slice(0, 100), value: c.key, emoji: c.icon, description: `${c.count} command${c.restricted ? ` • ${c.restricted} dibatasi` : ''}`,
    })));
  return payload(notice, embed, [row(menu), ...pacilButtons([backButton()])]);
}

export function permCommandsView({ category, page = 0, restrictedKeys = [], notice }) {
  const pages = Math.max(1, Math.ceil(category.commands.length / PAGE_SIZE));
  const current = Math.min(Math.max(page, 0), pages - 1);
  const slice = category.commands.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  const restricted = new Set(restrictedKeys);
  const embed = pacilPanel({
    title: `Izin Command • ${category.displayName}`,
    icon: category.icon,
    tone: 'panel',
    description: `Pilih command yang mau diatur. Tanda 🔒 berarti sudah punya batasan.${pages > 1 ? `\nHalaman ${current + 1} dari ${pages}.` : ''}`,
  });
  const menu = new StringSelectMenuBuilder()
    .setCustomId(cid('permcmd', category.key, String(current)))
    .setPlaceholder('Pilih command…')
    .addOptions(slice.map((c) => ({
      label: `${restricted.has(c.name.toLowerCase()) ? '🔒 ' : ''}/${c.name}`.slice(0, 100),
      value: c.name.slice(0, 100),
      description: String(c.description || '').slice(0, 100) || undefined,
    })));
  const nav = [backButton('perm')];
  if (pages > 1) {
    nav.push(
      { id: cid('permpg', category.key, String(current - 1)), label: 'Sebelumnya', emoji: '◀️', style: 'secondary', disabled: current === 0 },
      { id: cid('permpg', category.key, String(current + 1)), label: 'Berikutnya', emoji: '▶️', style: 'secondary', disabled: current >= pages - 1 },
    );
  }
  return payload(notice, embed, [row(menu), ...pacilButtons(nav)]);
}

export function policyView({ commandKey, description, categoryKey, policy, isProtected, notice }) {
  const p = normalizePolicy(policy);
  const embed = pacilPanel({
    title: `/${commandKey}`,
    icon: '🛡️',
    tone: isProtected ? 'warning' : 'accent',
    description: isProtected
      ? 'Command ini dilindungi supaya admin tidak terkunci, jadi tidak bisa dibatasi.'
      : (description || 'Atur siapa yang boleh memakai command ini.'),
    fields: [
      { name: 'Role yang boleh', value: p.allowedRoles.length ? mentionIds(p.allowedRoles, (id) => `<@&${id}>`) : 'Semua role', inline: false },
      { name: 'Channel yang diizinkan', value: p.allowedChannels.length ? mentionIds(p.allowedChannels, channelText) : 'Semua channel', inline: false },
      { name: 'Cooldown', value: formatCooldown(p.cooldownSeconds), inline: true },
    ],
  });
  const back = { id: cid('permback', categoryKey ?? ''), label: 'Kembali', emoji: '↩️', style: 'secondary' };
  if (isProtected) return payload(notice, embed, pacilButtons([back]));

  const roleSelect = new RoleSelectMenuBuilder()
    .setCustomId(cid('prole', commandKey))
    .setPlaceholder('Role yang boleh (kosong = semua)')
    .setMinValues(0).setMaxValues(POLICY_LIMITS.maxRoles);
  const channelSelect = new ChannelSelectMenuBuilder()
    .setCustomId(cid('pchan', commandKey))
    .setPlaceholder('Channel atau kategori yang diizinkan (kosong = semua)')
    .setChannelTypes(POLICY_CHANNEL_TYPES)
    .setMinValues(0).setMaxValues(POLICY_LIMITS.maxChannels);
  if (p.allowedRoles.length) roleSelect.setDefaultRoles(...p.allowedRoles);
  if (p.allowedChannels.length) channelSelect.setDefaultChannels(...p.allowedChannels);

  const buttons = pacilButtons([
    { id: cid('pcd', commandKey), label: 'Atur Cooldown', emoji: '⏱️', style: 'primary' },
    { id: cid('preset', commandKey), label: 'Hapus Batasan', emoji: '🧹', style: 'danger' },
    back,
  ]);
  return payload(notice, embed, [row(roleSelect), row(channelSelect), ...buttons]);
}
