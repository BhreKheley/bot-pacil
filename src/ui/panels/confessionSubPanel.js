import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  RoleSelectMenuBuilder,
} from 'discord.js';
import { buildPacilEmbed } from '../pacil.js';
import { getConfessionConfig } from '../../services/confessionService.js';
import { getGuildConfig } from '../../services/config/guildConfig.js';
import { SETUP_BACK_ID } from './mainDashboard.js';

const TEXT_CHANNELS = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

export async function renderConfessionSubPanel(client, guild, { notice = null } = {}) {
  const config = getConfessionConfig(await getGuildConfig(client, guild.id));

  const isEnabled = Boolean(config.enabled);
  const requiresApproval = Boolean(config.requireApproval);
  const repliesOn = config.repliesEnabled !== false;

  const publicChannelObj = config.channelId ? guild.channels.cache.get(config.channelId) : null;
  const reviewChannelObj = config.reviewChannelId ? guild.channels.cache.get(config.reviewChannelId) : null;
  const modRoleObj = config.moderatorRoleId ? guild.roles.cache.get(config.moderatorRoleId) : null;

  const embed = buildPacilEmbed({
    title: 'Confession & Menfess — Saluran Anonim Warga Pacil',
    icon: '💌',
    description: [
      notice,
      'Fasilitas pengiriman menfess dan keluh kesah perkuliahan secara anonim untuk mahasiswa Fasilkom UI.',
      'Dukungan sistem antrean verifikasi moderator untuk mencegah penyalahgunaan kata kasar atau doxxing.',
    ].filter(Boolean).join('\n\n'),
    tone: 'gold',
    fields: [
      {
        name: 'Status Fitur',
        value: isEnabled ? '🟢 **Aktif**' : '⚪ **Nonaktif**',
        inline: true,
      },
      {
        name: 'Mode Publikasi',
        value: requiresApproval ? '🛡️ **Perlu Review Moderator**' : '⚡ **Langsung Publikasi**',
        inline: true,
      },
      {
        name: 'Thread Diskusi',
        value: repliesOn ? '💬 **Aktif (Bisa Balas Anonim)**' : '⚪ **Nonaktif**',
        inline: true,
      },
      {
        name: 'Channel Publik Menfess',
        value: publicChannelObj ? publicChannelObj.toString() : '*Belum diatur*',
        inline: true,
      },
      {
        name: 'Channel Antrean Review',
        value: reviewChannelObj ? reviewChannelObj.toString() : '*Belum diatur (Tanpa review)*',
        inline: true,
      },
      {
        name: 'Role Reviewer / Staff',
        value: modRoleObj ? modRoleObj.toString() : '*Semua Moderator Server*',
        inline: true,
      },
    ],
  });

  const rows = [];

  // Row 1: Channel publik tujuan menfess
  const publicMenu = new ChannelSelectMenuBuilder()
    .setCustomId('setup:confess:public_channel')
    .setPlaceholder('Pilih channel publik tempat menfess ditayangkan…')
    .setChannelTypes(TEXT_CHANNELS)
    .setMinValues(0)
    .setMaxValues(1);
  if (publicChannelObj) publicMenu.setDefaultChannels(publicChannelObj.id);
  rows.push(new ActionRowBuilder().addComponents(publicMenu));

  // Row 2: Channel antrean review moderator
  const reviewMenu = new ChannelSelectMenuBuilder()
    .setCustomId('setup:confess:review_channel')
    .setPlaceholder('Pilih channel privat antrean review moderator…')
    .setChannelTypes(TEXT_CHANNELS)
    .setMinValues(0)
    .setMaxValues(1);
  if (reviewChannelObj) reviewMenu.setDefaultChannels(reviewChannelObj.id);
  rows.push(new ActionRowBuilder().addComponents(reviewMenu));

  // Row 3: Role moderator reviewer
  const roleMenu = new RoleSelectMenuBuilder()
    .setCustomId('setup:confess:mod_role')
    .setPlaceholder('Pilih role yang berhak mereview menfess…')
    .setMinValues(0)
    .setMaxValues(1);
  if (modRoleObj) roleMenu.setDefaultRoles(modRoleObj.id);
  rows.push(new ActionRowBuilder().addComponents(roleMenu));

  // Row 4: Action Buttons
  const toggleBtn = new ButtonBuilder()
    .setCustomId('setup:confess:toggle')
    .setLabel(isEnabled ? 'Nonaktifkan Menfess' : 'Aktifkan Menfess')
    .setStyle(isEnabled ? ButtonStyle.Secondary : ButtonStyle.Success)
    .setEmoji(isEnabled ? '⚪' : '🟢');

  const approvalBtn = new ButtonBuilder()
    .setCustomId('setup:confess:toggle_approval')
    .setLabel(requiresApproval ? 'Matikan Review (Instan)' : 'Aktifkan Review Mod')
    .setStyle(ButtonStyle.Secondary)
    .setEmoji(requiresApproval ? '⚡' : '🛡️');

  const deployBtn = new ButtonBuilder()
    .setCustomId('setup:confess:deploy_panel')
    .setLabel('Pasang Panel Menfess')
    .setStyle(ButtonStyle.Primary)
    .setEmoji('💌');

  rows.push(new ActionRowBuilder().addComponents(toggleBtn, approvalBtn, deployBtn));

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
