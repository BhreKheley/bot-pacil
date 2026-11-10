import { ChannelType, PermissionFlagsBits, AttachmentBuilder } from 'discord.js';
import {
  getServerCounters,
  saveServerCounters,
  formatCounterChannelName,
  updateCounter,
  getCounterTypeLabel,
} from './serverstatsService.js';
import { renderServerStatsSubPanel } from '../ui/panels/serverStatsSubPanel.js';
import { getCachedGuideCard, renderServerStatsGuideCard } from '../utils/imageGenerator.js';
import { pacilEmbed, PACIL_COLORS } from '../ui/pacil.js';
import { logger } from '../utils/logger.js';

export async function handleServerStatsConfigAction(interaction, client) {
  const customId = interaction.customId;
  const guild = interaction.guild;
  let notice = null;

  try {
    const counters = await getServerCounters(client, guild.id);

    if (customId === 'setup:stats:add_counter') {
      const type = interaction.values?.[0];
      if (type) {
        let count = 0;
        await guild.members.fetch().catch(() => null);
        const memberCount = guild.memberCount || 0;
        const membersCache = guild.members?.cache;
        const botCount = typeof membersCache?.filter === 'function'
          ? membersCache.filter((m) => m.user?.bot).size
          : ([...(membersCache?.values?.() || [])].filter((m) => m.user?.bot).length);

        if (type === 'members') count = memberCount;
        else if (type === 'members_only') count = Math.max(0, memberCount - botCount);
        else if (type === 'bots') count = botCount;

        const channelName = formatCounterChannelName(type, count);

        const channel = await guild.channels.create({
          name: channelName,
          type: ChannelType.GuildVoice,
          permissionOverwrites: [
            {
              id: guild.roles.everyone.id,
              deny: [PermissionFlagsBits.Connect],
              allow: [PermissionFlagsBits.ViewChannel],
            },
          ],
        });

        const newCounter = {
          id: `counter-${Date.now()}`,
          channelId: channel.id,
          type,
          guildId: guild.id,
          createdAt: Date.now(),
        };

        counters.push(newCounter);
        await saveServerCounters(client, guild.id, counters);
        notice = `✅ Channel counter **${getCounterTypeLabel(type)}** berhasil dibuat di ${channel.toString()}!`;
      }
    } else if (customId === 'setup:stats:sync') {
      let updatedCount = 0;
      for (const counter of counters) {
        const success = await updateCounter(client, guild, counter);
        if (success) updatedCount++;
      }
      notice = `🔄 Berhasil memperbarui **${updatedCount}/${counters.length}** counter statistik server!`;
    } else if (customId === 'setup:stats:send_card') {
      const cardBuffer = await getCachedGuideCard('stats-guide-card', renderServerStatsGuideCard, {
        guildName: guild.name,
      });
      const files = [new AttachmentBuilder(cardBuffer, { name: 'stats-guide.png' })];

      const embed = pacilEmbed()
        .setColor(PACIL_COLORS.gold)
        .setTitle('Statistik Populasi Komunitas Mahasiswa Fasilkom UI')
        .setDescription(
          'Channel statistik server diperbarui secara berkala oleh bot untuk memantau pertumbuhan dan keaktifan mahasiswa di server.\n\n' +
          '• **Akurat & Terkunci:** Channel berbentuk voice channel yang terkunci (hanya dapat dilihat).\n' +
          '• **Real-Time Update:** Jumlah diperbarui secara otomatis setiap kali ada mahasiswa bergabung, keluar, atau verifikasi SSO UI.'
        )
        .setImage('attachment://stats-guide.png');

      await interaction.channel.send({
        embeds: [embed],
        files,
      });

      notice = '🖼️ Banner panduan statistik berhasil dipasang di channel ini!';
    }

    const updated = await renderServerStatsSubPanel(client, guild, { notice });
    return await interaction.update(updated);
  } catch (err) {
    logger.error('Failed to handle server stats config action:', err);
    return await interaction.update(await renderServerStatsSubPanel(client, guild, {
      notice: `❌ Terjadi kendala: ${err?.message || 'Gagal menyimpan konfigurasi statistik'}`
    }));
  }
}
