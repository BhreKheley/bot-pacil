import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  StringSelectMenuBuilder,
} from 'discord.js';
import { buildPacilEmbed } from '../pacil.js';
import { getGuildConfig } from '../../services/config/guildConfig.js';
import { SETUP_BACK_ID } from './mainDashboard.js';

const TEXT_CHANNELS = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

export async function renderLevelingSubPanel(client, guild, { notice = null } = {}) {
  const guildConfig = await getGuildConfig(client, guild.id);
  const leveling = guildConfig.leveling || {};

  const isEnabled = Boolean(leveling.enabled);
  const announceChannelId = leveling.levelUpChannel || leveling.announceChannel;
  const channelObj = announceChannelId ? guild.channels.cache.get(announceChannelId) : null;
  const announceOn = leveling.announceLevelUp ?? true;
  const xpRate = Number(leveling.xpRate) || 1.0;
  const cooldown = Number(leveling.cooldown || leveling.xpCooldown) || 60;

  const embed = buildPacilEmbed({
    title: 'Leveling & Keaktifan — Sistem XP Mahasiswa',
    icon: '📊',
    description: [
      notice,
      'Sistem pemeringkatan keaktifan mahasiswa Fasilkom UI berbasis obrolan dan diskusi matkul.',
      'Warga Pacil yang aktif berdiskusi akan mendapatkan XP, kenaikan level, dan kartu rank profil.',
    ].filter(Boolean).join('\n\n'),
    tone: 'gold',
    fields: [
      {
        name: 'Status Leveling',
        value: isEnabled ? '🟢 **Aktif**' : '⚪ **Nonaktif**',
        inline: true,
      },
      {
        name: 'Pengumuman Naik Level',
        value: announceOn ? '🔔 **Aktif**' : '🔕 **Senyap (Tanpa Pesan)**',
        inline: true,
      },
      {
        name: 'Multiplier XP',
        value: `⚡ **${xpRate.toFixed(2)}x**`,
        inline: true,
      },
      {
        name: 'Channel Pengumuman',
        value: channelObj ? channelObj.toString() : '*Channel obrolan saat naik level*',
        inline: true,
      },
      {
        name: 'Cooldown Pesan',
        value: `⏱️ **${cooldown} detik**`,
        inline: true,
      },
      {
        name: 'Fitur Utama',
        value: '• Cek statistik & ranking: `/level rank` & `/level rank`\n• Papan peringkat 10 besar: `/level top` & `/level top`\n• Admin command: `/kelola level add`, `/kelola level set`, `/kelola level remove`',
        inline: false,
      },
    ],
  });

  const rows = [];

  // Row 1: Channel Select Menu
  const chMenu = new ChannelSelectMenuBuilder()
    .setCustomId('setup:leveling:channel')
    .setPlaceholder('Pilih channel khusus pengumuman naik level…')
    .setChannelTypes(TEXT_CHANNELS)
    .setMinValues(0)
    .setMaxValues(1);
  if (channelObj) chMenu.setDefaultChannels(channelObj.id);
  rows.push(new ActionRowBuilder().addComponents(chMenu));

  // Row 2: Multiplier Rate Menu
  const rateMenu = new StringSelectMenuBuilder()
    .setCustomId('setup:leveling:rate')
    .setPlaceholder('Atur multiplier rate XP…')
    .addOptions([
      { label: '1.0x — Normal (Keaktifan Standar)', value: '1.0', default: xpRate === 1.0, emoji: '⚡' },
      { label: '1.25x — Semester Aktif (+25% XP)', value: '1.25', default: xpRate === 1.25, emoji: '🔥' },
      { label: '1.50x — Event Matkul (+50% XP)', value: '1.5', default: xpRate === 1.5, emoji: '🚀' },
      { label: '2.00x — Minggu UAS / Libur Semester (Double XP)', value: '2.0', default: xpRate === 2.0, emoji: '🏆' },
    ]);
  rows.push(new ActionRowBuilder().addComponents(rateMenu));

  // Row 3: Action Buttons
  const toggleBtn = new ButtonBuilder()
    .setCustomId('setup:leveling:toggle')
    .setLabel(isEnabled ? 'Nonaktifkan Leveling' : 'Aktifkan Leveling')
    .setStyle(isEnabled ? ButtonStyle.Secondary : ButtonStyle.Success)
    .setEmoji(isEnabled ? '⚪' : '🟢');

  const announceBtn = new ButtonBuilder()
    .setCustomId('setup:leveling:toggle_announce')
    .setLabel(announceOn ? 'Matikan Notifikasi' : 'Hidupkan Notifikasi')
    .setStyle(ButtonStyle.Secondary)
    .setEmoji(announceOn ? '🔕' : '🔔');

  const guideBtn = new ButtonBuilder()
    .setCustomId('setup:leveling:send_card')
    .setLabel('Pasang Banner Panduan')
    .setStyle(ButtonStyle.Primary)
    .setEmoji('🖼️');

  rows.push(new ActionRowBuilder().addComponents(toggleBtn, announceBtn, guideBtn));

  // Row 4: Navigation Back
  const backBtn = new ButtonBuilder()
    .setCustomId(SETUP_BACK_ID)
    .setLabel('Kembali ke Menu Utama')
    .setStyle(ButtonStyle.Secondary)
    .setEmoji('◀️');

  rows.push(new ActionRowBuilder().addComponents(backBtn));

  return {
    embeds: [embed],
    components: rows,
  };
}
