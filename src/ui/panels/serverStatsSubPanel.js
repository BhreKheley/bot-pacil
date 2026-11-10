import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
} from 'discord.js';
import { buildPacilEmbed } from '../pacil.js';
import { getServerCounters, getCounterEmoji, getCounterTypeLabel } from '../../services/serverstatsService.js';
import { SETUP_BACK_ID } from './mainDashboard.js';

export async function renderServerStatsSubPanel(client, guild, { notice = null } = {}) {
  const counters = await getServerCounters(client, guild.id);

  const lines = counters.map((c, i) => {
    const ch = guild.channels.cache.get(c.channelId);
    return `\`#0${i + 1}\` ${getCounterEmoji(c.type)} **${getCounterTypeLabel(c.type)}**: ${ch ? ch.toString() : '*(Channel terhapus)*'} (\`ID: ${c.id}\`)`;
  });

  const memberCount = guild.memberCount || 0;
  const membersCache = guild.members?.cache;
  const botCount = typeof membersCache?.filter === 'function'
    ? membersCache.filter((m) => m.user?.bot).size
    : ([...(membersCache?.values?.() || [])].filter((m) => m.user?.bot).length);
  const humanCount = Math.max(0, memberCount - botCount);

  const embed = buildPacilEmbed({
    title: 'Server Stats — Telemetri & Populasi Komunitas',
    icon: '📊',
    description: [
      notice,
      'Pantau pertumbuhan mahasiswa dan aktivitas server Fasilkom UI secara real-time.',
      'Bot akan membuat channel voice khusus terkunci yang menampilkan jumlah warga secara akurat.',
    ].filter(Boolean).join('\n\n'),
    tone: 'gold',
    fields: [
      {
        name: 'Populasi Saat Ini',
        value: `• **Total Warga:** ${memberCount} pengguna\n• **Mahasiswa:** ${humanCount} akun\n• **Bot Layanan:** ${botCount} bot`,
        inline: false,
      },
      {
        name: `Counter Terpasang (${counters.length}/3)`,
        value: lines.length > 0 ? lines.join('\n') : '*Belum ada counter voice channel yang dipasang.*',
        inline: false,
      },
    ],
  });

  const rows = [];

  // Row 1: Select menu to create counter
  const availableTypes = ['members', 'members_only', 'bots'].filter(
    (type) => !counters.some((c) => c.type === type)
  );

  if (availableTypes.length > 0) {
    const addMenu = new StringSelectMenuBuilder()
      .setCustomId('setup:stats:add_counter')
      .setPlaceholder('Pilih tipe statistik untuk dibuatkan channel…')
      .addOptions(
        availableTypes.map((type) => ({
          label: getCounterTypeLabel(type),
          value: type,
          emoji: getCounterEmoji(type),
          description: `Buat channel voice statistik untuk ${getCounterTypeLabel(type)}`,
        }))
      );
    rows.push(new ActionRowBuilder().addComponents(addMenu));
  }

  // Row 2: Action Buttons
  const syncBtn = new ButtonBuilder()
    .setCustomId('setup:stats:sync')
    .setLabel('Sinkronkan Angka Sekarang')
    .setStyle(ButtonStyle.Success)
    .setEmoji('🔄');

  const cardBtn = new ButtonBuilder()
    .setCustomId('setup:stats:send_card')
    .setLabel('Pasang Banner Telemetri')
    .setStyle(ButtonStyle.Primary)
    .setEmoji('🖼️');

  rows.push(new ActionRowBuilder().addComponents(syncBtn, cardBtn));

  // Row 3: Navigation Back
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
