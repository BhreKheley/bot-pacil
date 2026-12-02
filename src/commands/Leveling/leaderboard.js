import { buildPacilEmbed } from '../../ui/pacil.js';
import { SlashCommandBuilder, MessageFlags, AttachmentBuilder } from 'discord.js';
import { logger } from '../../utils/logger.js';
import { PacilBotError, ErrorTypes } from '../../utils/errorHandler.js';
import { getLeaderboard, getLevelingConfig, getXpForLevel } from '../../services/leveling/leveling.js';
import { getCachedGuideCard, renderLevelGuideCard } from '../../utils/imageGenerator.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

// Tidak didaftarkan sendiri: dipasang lewat command gabungan (src/config/commands/commandLayout.js).
export default {
  register: false,
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('Lihat papan peringkat keaktifan mahasiswa di server Fasilkom UI')
    .setDMPermission(false),
  category: 'Leveling',

  async execute(interaction, config, client) {
    await InteractionHelper.safeDefer(interaction);

    const levelingConfig = await getLevelingConfig(client, interaction.guildId);

    if (!levelingConfig?.enabled) {
      const disabledEmbed = buildPacilEmbed({
        title: 'Sistem Leveling Nonaktif',
        icon: '📊',
        description: 'Sistem leveling saat ini sedang dinonaktifkan di server ini.',
        tone: 'warning',
      });
      return InteractionHelper.safeEditReply(interaction, {
        embeds: [disabledEmbed],
        flags: MessageFlags.Ephemeral,
      });
    }

    const leaderboard = await getLeaderboard(client, interaction.guildId, 10);

    if (leaderboard.length === 0) {
      throw new PacilBotError(
        'No leaderboard data found',
        ErrorTypes.DATABASE,
        'Belum ada data aktivitas obrolan yang tercatat. Kirim pesan di channel untuk mulai mengumpulkan XP!'
      );
    }

    const leaderboardText = await Promise.all(
      leaderboard.map(async (user, index) => {
        try {
          const member = await interaction.guild.members.fetch(user.userId).catch(() => null);
          const userMention = member?.user.toString() || `<@${user.userId}>`;
          const xpForNextLevel = getXpForLevel(user.level + 1);

          let rankPrefix = `\`#${(index + 1).toString().padStart(2, '0')}\``;
          if (index === 0) rankPrefix = '🥇';
          else if (index === 1) rankPrefix = '🥈';
          else if (index === 2) rankPrefix = '🥉';

          return `${rankPrefix} ${userMention} — **Level ${user.level}** (\`${user.xp}/${xpForNextLevel} XP\`)`;
        } catch {
          return `\`#${(index + 1).toString().padStart(2, '0')}\` <@${user.userId}> — Level ${user.level}`;
        }
      })
    );

    const embed = buildPacilEmbed({
      title: 'Papan Peringkat Aktivitas Mahasiswa',
      icon: '🏆',
      description: `Berikut adalah 10 mahasiswa teraktif berdasarkan perolehan XP di **${interaction.guild.name}**:\n\n${leaderboardText.join('\n')}`,
      tone: 'gold',
    });

    let files = [];
    try {
      const guideBuffer = await getCachedGuideCard('level-guide-card', renderLevelGuideCard);
      if (guideBuffer) {
        files.push(new AttachmentBuilder(guideBuffer, { name: 'level-guide.png' }));
        embed.setImage('attachment://level-guide.png');
      }
    } catch {}

    await InteractionHelper.safeEditReply(interaction, { embeds: [embed], files });
    logger.debug(`Leaderboard displayed for guild ${interaction.guildId}`);
  }
};