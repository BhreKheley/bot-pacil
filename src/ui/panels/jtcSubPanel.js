import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  StringSelectMenuBuilder,
} from 'discord.js';
import { buildPacilEmbed } from '../pacil.js';
import { getJoinToCreateConfig } from '../../utils/database.js';
import { SETUP_BACK_ID } from './mainDashboard.js';

export async function renderJtcSubPanel(client, guild, { notice = null } = {}) {
  const config = await getJoinToCreateConfig(client, guild.id);

  const isEnabled = Boolean(config.enabled);
  const triggerId = config.triggerChannels?.[0] || config.creatorChannels?.[0] || null;
  const triggerChannelObj = triggerId ? guild.channels.cache.get(triggerId) : null;
  const categoryObj = config.categoryId ? guild.channels.cache.get(config.categoryId) : null;
  const defaultLimit = Number(config.userLimit || config.defaultLimit) || 0;
  const template = config.channelNameTemplate || "{username}'s Room";

  const embed = buildPacilEmbed({
    title: 'Join to Create — Ruang Suara Mandiri Mahasiswa',
    icon: '🎙️',
    description: [
      notice,
      'Sistem pembuatan voice channel otomatis untuk belajar kelompok, diskusi tugas lab, dan ngobrol santai.',
      'Saat mahasiswa masuk ke channel pemicu, bot akan membuatkan voice room privat baru dan memindahkan mahasiswa ke dalamnya secara instan.',
    ].filter(Boolean).join('\n\n'),
    tone: 'gold',
    fields: [
      {
        name: 'Status Fitur',
        value: isEnabled ? '🟢 **Aktif**' : '⚪ **Nonaktif**',
        inline: true,
      },
      {
        name: 'Channel Pemicu (Master VC)',
        value: triggerChannelObj ? triggerChannelObj.toString() : '*Belum diatur (Gunakan menu di bawah)*',
        inline: true,
      },
      {
        name: 'Kategori Ruang',
        value: categoryObj ? `📁 **${categoryObj.name}**` : '*Kategori Channel Induk*',
        inline: true,
      },
      {
        name: 'Batas Pengguna Default',
        value: defaultLimit === 0 ? '♾️ **Tak Terbatas**' : `👥 **${defaultLimit} Orang**`,
        inline: true,
      },
      {
        name: 'Template Nama Kamar',
        value: `🏷️ \`${template}\``,
        inline: true,
      },
      {
        name: 'Kontrol Ruang Otomatis',
        value: '• Pemilik kamar dapat mengunci/membuka akses ruang\n• Mengatur batas member, bitrate, dan nama kamar\n• Kamar otomatis terhapus saat semua orang telah keluar',
        inline: false,
      },
    ],
  });

  const rows = [];

  // Row 1: Channel Select Menu for Voice Channel Trigger
  const triggerMenu = new ChannelSelectMenuBuilder()
    .setCustomId('setup:jtc:trigger_channel')
    .setPlaceholder('Pilih channel voice utama sebagai pemicu (Master VC)…')
    .setChannelTypes([ChannelType.GuildVoice])
    .setMinValues(0)
    .setMaxValues(1);
  if (triggerChannelObj) triggerMenu.setDefaultChannels(triggerChannelObj.id);
  rows.push(new ActionRowBuilder().addComponents(triggerMenu));

  // Row 2: Category Select Menu
  const catMenu = new ChannelSelectMenuBuilder()
    .setCustomId('setup:jtc:category')
    .setPlaceholder('Pilih kategori Discord tempat kamar sementara dibuat…')
    .setChannelTypes([ChannelType.GuildCategory])
    .setMinValues(0)
    .setMaxValues(1);
  if (categoryObj) catMenu.setDefaultChannels(categoryObj.id);
  rows.push(new ActionRowBuilder().addComponents(catMenu));

  // Row 3: Limit Member Select Menu
  const limitMenu = new StringSelectMenuBuilder()
    .setCustomId('setup:jtc:limit')
    .setPlaceholder('Pilih batas default jumlah anggota ruang suara…')
    .addOptions([
      { label: 'Tak Terbatas (Bebas Masuk)', value: '0', default: defaultLimit === 0, emoji: '♾️' },
      { label: '2 Orang (Duo / Mentoring / Konsul)', value: '2', default: defaultLimit === 2, emoji: '👥' },
      { label: '4 Orang (Squad Nugas / Kelompok Lab)', value: '4', default: defaultLimit === 4, emoji: '👥' },
      { label: '6 Orang (Diskusi Kelas)', value: '6', default: defaultLimit === 6, emoji: '👥' },
      { label: '8 Orang (Warroom Matkul)', value: '8', default: defaultLimit === 8, emoji: '👥' },
    ]);
  rows.push(new ActionRowBuilder().addComponents(limitMenu));

  // Row 4: Action Buttons
  const toggleBtn = new ButtonBuilder()
    .setCustomId('setup:jtc:toggle')
    .setLabel(isEnabled ? 'Nonaktifkan JTC' : 'Aktifkan JTC')
    .setStyle(isEnabled ? ButtonStyle.Secondary : ButtonStyle.Success)
    .setEmoji(isEnabled ? '⚪' : '🟢');

  const cardBtn = new ButtonBuilder()
    .setCustomId('setup:jtc:send_card')
    .setLabel('Pasang Banner Panduan VC')
    .setStyle(ButtonStyle.Primary)
    .setEmoji('🖼️');

  rows.push(new ActionRowBuilder().addComponents(toggleBtn, cardBtn));

  // Row 5: Navigation Back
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
