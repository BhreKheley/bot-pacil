import { buildPacilEmbed } from '../../ui/pacil.js';
import { SlashCommandBuilder, MessageFlags, AttachmentBuilder } from 'discord.js';
import { logger } from '../../utils/logger.js';
import { PacilBotError, ErrorTypes } from '../../utils/errorHandler.js';
import { getUserLevelData, getLevelingConfig, getXpForLevel } from '../../services/leveling/leveling.js';
import { renderRankCard } from '../../utils/imageGenerator.js';
import { getMemberAngkatanLabel } from '../../config/angkatan.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

// Tidak didaftarkan sendiri: dipasang lewat command gabungan (src/config/commands/commandLayout.js).
export default {
  register: false,
  data: new SlashCommandBuilder()
    .setName('rank')
    .setDescription('Lihat kartu profil rank dan progres level keaktifan mahasiswa')
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('Member yang ingin dicek rank-nya (default: dirimu)')
        .setRequired(false)
    )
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

    const targetUser = interaction.options.getUser('user') || interaction.user;
    const member = await interaction.guild.members
      .fetch(targetUser.id)
      .catch(() => null);

    if (!member) {
      throw new PacilBotError(
        `User ${targetUser.id} not found in guild`,
        ErrorTypes.USER_INPUT,
        'Member yang dimaksud tidak ditemukan di server ini.'
      );
    }

    const userData = await getUserLevelData(client, interaction.guildId, targetUser.id);

    const safeUserData = {
      level: userData?.level ?? 0,
      xp: userData?.xp ?? 0,
      totalXp: userData?.totalXp ?? 0
    };

    const xpNeeded = getXpForLevel(safeUserData.level + 1);
    const progress = xpNeeded > 0 ? Math.floor((safeUserData.xp / xpNeeded) * 100) : 0;
    const progressBar = createProgressBar(progress, 18);

    const embed = buildPacilEmbed({
      title: `Kartu Peringkat • ${member.displayName}`,
      icon: '🎖️',
      tone: 'gold',
      thumbnail: member.displayAvatarURL({ dynamic: true, size: 256 }),
      fields: [
        {
          name: 'Level',
          value: `**${safeUserData.level}**`,
          inline: true,
        },
        {
          name: 'XP Saat Ini',
          value: `\`${safeUserData.xp} / ${xpNeeded}\``,
          inline: true,
        },
        {
          name: 'Total XP',
          value: `\`${safeUserData.totalXp}\``,
          inline: true,
        },
        {
          name: `Progres Menuju Level ${safeUserData.level + 1}`,
          value: `\`${progressBar}\` **${progress}%**`,
          inline: false,
        },
      ],
    });

    let files = [];
    try {
      const cardBuffer = await renderRankCard({
        member,
        level: safeUserData.level,
        xp: safeUserData.xp,
        xpNeeded,
        totalXp: safeUserData.totalXp,
        rankPosition: userData?.rank || 1,
        angkatanLabel: getMemberAngkatanLabel(member, config?.verification?.angkatanNames),
      });
      if (cardBuffer) {
        files.push(new AttachmentBuilder(cardBuffer, { name: 'rank-card.png' }));
        embed.setImage('attachment://rank-card.png');
      }
    } catch (err) {
      logger.debug('Failed to render rank card:', err?.message);
    }

    await InteractionHelper.safeEditReply(interaction, { embeds: [embed], files });
    logger.debug(`Rank checked for user ${targetUser.id} in guild ${interaction.guildId}`);
  }
};

function createProgressBar(percentage, length = 10) {
  if (percentage < 0 || percentage > 100) {
    percentage = Math.max(0, Math.min(100, percentage));
  }
  const filled = Math.round((percentage / 100) * length);
  return '█'.repeat(filled) + '░'.repeat(length - filled);
}