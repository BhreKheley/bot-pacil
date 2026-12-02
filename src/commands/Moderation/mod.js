import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  AttachmentBuilder,
} from 'discord.js';
import { buildPacilEmbed } from '../../ui/pacil.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { getModerationCases, logEvent } from '../../utils/moderation.js';
import { WarningService } from '../../services/moderation/warningService.js';
import { applyWarnEscalation } from '../../services/moderation/moderationPolicy.js';
import { getCachedGuideCard, renderModGuideCard } from '../../utils/imageGenerator.js';
import { logger } from '../../utils/logger.js';
import { ModerationService } from '../../services/moderation/moderationService.js';
import { handleModerationReasonAutocomplete } from '../../services/moderation/moderationTemplates.js';
import { lookupConfession } from '../Community/confession.js';

function checkHierarchy(interaction, targetMember, botMember) {
  if (targetMember.id === interaction.user.id) {
    return '❌ Kamu tidak dapat melakukan tindakan moderasi terhadap dirimu sendiri.';
  }
  if (targetMember.id === botMember?.id) {
    return '❌ Tindakan moderasi tidak dapat dilakukan terhadap bot ini.';
  }
  if (targetMember.id === interaction.guild.ownerId) {
    return '❌ Pemilik server (Owner) tidak dapat ditindak.';
  }
  if (interaction.guild.ownerId !== interaction.user.id && targetMember.roles?.highest?.position >= interaction.member?.roles?.highest?.position) {
    return '❌ Posisi role member target setara atau lebih tinggi dari posisi role kamu.';
  }
  if (botMember && targetMember.roles?.highest?.position >= botMember.roles?.highest?.position) {
    return '❌ Posisi role bot tidak cukup tinggi untuk menindak member ini.';
  }
  return null;
}

/**
 * Izin Discord minimum per subcommand. `/mod` terlihat oleh pemegang ModerateMembers,
 * jadi tindakan yang lebih berat (kick, ban) dicek ulang di sini agar moderator
 * tanpa izin Ban/Kick tidak bisa memakai `/mod` untuk melewati batas itu.
 */
export const MOD_SUBCOMMAND_PERMISSIONS = Object.freeze({
  timeout: PermissionFlagsBits.ModerateMembers,
  untimeout: PermissionFlagsBits.ModerateMembers,
  warn: PermissionFlagsBits.ModerateMembers,
  warnings: PermissionFlagsBits.ModerateMembers,
  cases: PermissionFlagsBits.ModerateMembers,
  kick: PermissionFlagsBits.KickMembers,
  ban: PermissionFlagsBits.BanMembers,
  unban: PermissionFlagsBits.BanMembers,
  purge: PermissionFlagsBits.ManageMessages,
  lock: PermissionFlagsBits.ManageChannels,
  menfess: PermissionFlagsBits.ManageGuild,
});

const PERMISSION_LABELS = Object.freeze({
  [String(PermissionFlagsBits.ModerateMembers)]: 'Timeout Members',
  [String(PermissionFlagsBits.KickMembers)]: 'Kick Members',
  [String(PermissionFlagsBits.BanMembers)]: 'Ban Members',
  [String(PermissionFlagsBits.ManageMessages)]: 'Manage Messages',
  [String(PermissionFlagsBits.ManageChannels)]: 'Manage Channels',
  [String(PermissionFlagsBits.ManageGuild)]: 'Manage Server',
});

/** Pesan galat bila member tidak punya izin untuk subcommand, atau null bila boleh. */
export function missingModPermission(sub, memberPermissions) {
  const required = MOD_SUBCOMMAND_PERMISSIONS[sub];
  if (!required) return null;
  if (memberPermissions?.has(required)) return null;
  return `❌ Kamu butuh izin **${PERMISSION_LABELS[String(required)] ?? 'tambahan'}** untuk \`/mod ${sub}\`.`;
}

function moderationErrorMessage(error) {
  return `❌ ${error?.userMessage || error?.message || 'Tindakan moderasi gagal.'}`;
}

function reasonOption(opt, description = 'Alasan tindakan (pilih template atau ketik sendiri)') {
  return opt.setName('reason').setDescription(description).setAutocomplete(true);
}

export default {
  data: new SlashCommandBuilder()
    .setName('mod')
    .setDescription('Pusat tindakan dan audit ketertiban server (Staff Moderasi)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addSubcommand((sub) =>
      sub
        .setName('timeout')
        .setDescription('Bungkam sementara member yang melanggar aturan')
        .addUserOption((opt) => opt.setName('user').setDescription('Target member').setRequired(true))
        .addIntegerOption((opt) => opt.setName('duration').setDescription('Durasi bungkam dalam menit (default: 10, maks 40320)').setMinValue(1).setMaxValue(40320).setRequired(false))
        .addStringOption((opt) => reasonOption(opt).setRequired(false))
    )
    .addSubcommand((sub) =>
      sub
        .setName('untimeout')
        .setDescription('Cabut timeout member sebelum waktunya habis')
        .addUserOption((opt) => opt.setName('user').setDescription('Target member').setRequired(true))
        .addStringOption((opt) => reasonOption(opt, 'Alasan pencabutan').setRequired(false))
    )
    .addSubcommand((sub) =>
      sub
        .setName('kick')
        .setDescription('Keluarkan member dari server')
        .addUserOption((opt) => opt.setName('user').setDescription('Target member').setRequired(true))
        .addStringOption((opt) => reasonOption(opt).setRequired(false))
    )
    .addSubcommand((sub) =>
      sub
        .setName('ban')
        .setDescription('Banned member dari server secara permanen')
        .addUserOption((opt) => opt.setName('user').setDescription('Target member').setRequired(true))
        .addStringOption((opt) => reasonOption(opt).setRequired(false))
    )
    .addSubcommand((sub) =>
      sub
        .setName('unban')
        .setDescription('Buka ban member berdasarkan User ID')
        .addStringOption((opt) => opt.setName('userid').setDescription('User ID atau mention member').setRequired(true))
        .addStringOption((opt) => reasonOption(opt, 'Alasan unban').setRequired(false))
    )
    .addSubcommand((sub) =>
      sub
        .setName('warn')
        .setDescription('Beri peringatan resmi atas pelanggaran aturan server')
        .addUserOption((opt) => opt.setName('user').setDescription('Target member').setRequired(true))
        .addStringOption((opt) => reasonOption(opt, 'Alasan peringatan').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('warnings')
        .setDescription('Lihat seluruh riwayat peringatan seorang member')
        .addUserOption((opt) => opt.setName('user').setDescription('Target member').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('purge')
        .setDescription('Hapus sejumlah pesan di channel saat ini (1-100)')
        .addIntegerOption((opt) => opt.setName('count').setDescription('Jumlah pesan').setMinValue(1).setMaxValue(100).setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('cases')
        .setDescription('Lihat riwayat log penindakan moderasi di server')
        .addUserOption((opt) => opt.setName('user').setDescription('Filter berdasarkan target user (opsional)'))
        .addIntegerOption((opt) => opt.setName('limit').setDescription('Jumlah case (default: 5)').setMinValue(1).setMaxValue(20))
    )
    .addSubcommand((sub) =>
      sub
        .setName('lock')
        .setDescription('Kunci atau buka kembali izin kirim pesan channel ini')
        .addBooleanOption((opt) => opt.setName('locked').setDescription('True untuk mengunci, False untuk membuka').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('menfess')
        .setDescription('Telusuri pengirim menfess atau balasan (khusus pengurus)')
        .addStringOption((opt) => opt.setName('id').setDescription('ID menfess atau balasan (ada di footer)').setRequired(true))
    ),

  async autocomplete(interaction) {
    return handleModerationReasonAutocomplete(interaction);
  },

  async execute(interaction, config, client) {
    const sub = interaction.options.getSubcommand();
    const guild = interaction.guild;
    const botMember = guild.members.me;

    const permissionError = missingModPermission(sub, interaction.memberPermissions);
    if (permissionError) {
      return interaction.reply({ content: permissionError, flags: MessageFlags.Ephemeral });
    }

    if (sub === 'menfess') {
      return lookupConfession(interaction, client);
    }

    if (sub === 'cases') {
      await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });
      const targetUser = interaction.options.getUser('user');
      const limit = interaction.options.getInteger('limit') || 5;

      const cases = await getModerationCases(client, guild.id, {
        userId: targetUser?.id,
        limit,
      });

      let files = [];
      try {
        const guideBuffer = await getCachedGuideCard('mod-guide-card', () =>
          renderModGuideCard({ guildName: guild.name })
        );
        if (guideBuffer) {
          files.push(new AttachmentBuilder(guideBuffer, { name: 'mod-guide.png' }));
        }
      } catch (err) {
        logger.debug('Failed to render mod guide card:', err?.message);
      }

      if (!cases || cases.length === 0) {
        const emptyEmbed = buildPacilEmbed({
          title: 'Riwayat Moderasi Bersih',
          icon: '🛡️',
          description: targetUser
            ? `Tidak ada catatan pelanggaran untuk ${targetUser.toString()}.`
            : 'Belum ada riwayat kasus moderasi yang tercatat di server ini.',
          tone: 'navy',
        });
        if (files.length) emptyEmbed.setImage('attachment://mod-guide.png');
        return InteractionHelper.safeEditReply(interaction, { embeds: [emptyEmbed], files });
      }

      const caseLines = cases.map((c) => {
        const timeStr = c.created_at ? `<t:${Math.floor(new Date(c.created_at).getTime() / 1000)}:R>` : '';
        return `• **Case #${c.id || c.caseId || '-'}** | **${c.action || c.type || 'Action'}** ke <@${c.userId}>\n  *Alasan:* ${c.reason || 'Tidak ada keterangan'} ${timeStr}`;
      });

      const embed = buildPacilEmbed({
        title: `Riwayat Kasus Moderasi (${cases.length})`,
        icon: '📋',
        description: caseLines.join('\n\n'),
        tone: 'gold',
      });
      if (files.length) embed.setImage('attachment://mod-guide.png');

      return InteractionHelper.safeEditReply(interaction, { embeds: [embed], files });
    }

    if (sub === 'warn') {
      await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });
      const targetUser = interaction.options.getUser('user');
      const reason = interaction.options.getString('reason') || 'Melanggar peraturan server Fasilkom UI';

      const member = guild.members.cache.get(targetUser.id);
      if (member) {
        const hierarchyErr = checkHierarchy(interaction, member, botMember);
        if (hierarchyErr) {
          return InteractionHelper.safeEditReply(interaction, { content: hierarchyErr });
        }
      }

      const added = await WarningService.addWarning({
        guildId: guild.id,
        userId: targetUser.id,
        moderatorId: interaction.user.id,
        reason,
      });

      const allWarnings = await WarningService.getWarnings(guild.id, targetUser.id);
      const totalWarns = allWarnings.length;

      let escalationInfo = '';
      if (member) {
        try {
          const escResult = await applyWarnEscalation({
            client,
            guild,
            member,
            warnCount: totalWarns,
            reason,
          });
          if (escResult?.actionTaken) {
            escalationInfo = `\n\n⚠️ **Eskalasi Kebijakan:** Member otomatis dikenai tindakan **${escResult.actionTaken}**.`;
          }
        } catch (escErr) {
          logger.debug('Warn escalation check skipped or failed:', escErr?.message);
        }
      }

      await logEvent({
        client,
        guild,
        guildId: guild.id,
        event: {
          action: 'User Warned',
          executor: `${interaction.user.tag} (${interaction.user.id})`,
          target: `${targetUser.tag} (${targetUser.id})`,
          reason,
          metadata: { userId: targetUser.id, moderatorId: interaction.user.id, totalWarns },
        },
      });

      const embed = buildPacilEmbed({
        title: 'Peringatan Resmi Diterbitkan',
        icon: '⚠️',
        description: `Member ${targetUser.toString()} telah diberikan peringatan resmi.\n\n• **Alasan:** ${reason}\n• **Total Peringatan Aktif:** **${totalWarns}**${escalationInfo}`,
        tone: 'warning',
      });

      return InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
    }

    if (sub === 'warnings') {
      await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });
      const targetUser = interaction.options.getUser('user');

      const warnings = await WarningService.getWarnings(guild.id, targetUser.id);

      if (!warnings || warnings.length === 0) {
        const cleanEmbed = buildPacilEmbed({
          title: 'Tidak Ada Peringatan',
          icon: '🛡️',
          description: `Member ${targetUser.toString()} tidak memiliki catatan peringatan aktif di server ini.`,
          tone: 'navy',
        });
        return InteractionHelper.safeEditReply(interaction, { embeds: [cleanEmbed] });
      }

      const warnLines = warnings.map((w, idx) => {
        const timeStr = w.timestamp ? `<t:${Math.floor(w.timestamp / 1000)}:R>` : '';
        return `\`#${idx + 1}\` **Alasan:** ${w.reason}\n  *Moderator:* <@${w.moderatorId}> ${timeStr}`;
      });

      const embed = buildPacilEmbed({
        title: `Riwayat Peringatan • ${targetUser.username} (${warnings.length})`,
        icon: '⚠️',
        description: warnLines.join('\n\n'),
        tone: 'warning',
      });

      return InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
    }

    if (sub === 'purge') {
      await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) {
        return InteractionHelper.safeEditReply(interaction, {
          content: '❌ Kamu tidak memiliki izin Manage Messages untuk menghapus pesan.',
        });
      }

      const count = interaction.options.getInteger('count');
      const deleted = await interaction.channel.bulkDelete(count, true).catch((e) => {
        logger.error('Error in bulkDelete:', e);
        return null;
      });

      const deletedCount = deleted?.size || 0;
      const embed = buildPacilEmbed({
        title: 'Pembersihan Pesan Selesai',
        icon: '🧹',
        description: `Berhasil menghapus **${deletedCount}** pesan di channel ${interaction.channel.toString()}.`,
        tone: 'success',
      });

      return InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
    }

    if (sub === 'lock') {
      await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) {
        return InteractionHelper.safeEditReply(interaction, {
          content: '❌ Kamu tidak memiliki izin Manage Channels.',
        });
      }

      const locked = interaction.options.getBoolean('locked');
      const everyoneRole = guild.roles.everyone;

      await interaction.channel.permissionOverwrites.edit(everyoneRole, {
        SendMessages: !locked,
      });

      const embed = buildPacilEmbed({
        title: locked ? 'Channel Dikunci' : 'Channel Dibuka Kembali',
        icon: locked ? '🔒' : '🔓',
        description: locked
          ? `Channel ${interaction.channel.toString()} telah dikunci untuk @everyone.`
          : `Channel ${interaction.channel.toString()} telah dibuka kembali. Member dapat mengirim pesan.`,
        tone: locked ? 'warning' : 'success',
      });

      return InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
    }

    if (sub === 'timeout' || sub === 'untimeout' || sub === 'kick' || sub === 'ban' || sub === 'unban') {
      await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });
      try {
        const embed = await runMemberAction(sub, interaction, client);
        return InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
      } catch (error) {
        logger.debug(`/mod ${sub} failed:`, error?.message);
        return InteractionHelper.safeEditReply(interaction, { content: moderationErrorMessage(error) });
      }
    }
  },
};


/**
 * Tindakan terhadap member lewat ModerationService: cek hierarki role, kirim DM ke target,
 * lalu catat kasus moderasi (case ID) agar muncul di `/mod cases`.
 */
async function runMemberAction(sub, interaction, client) {
  const guild = interaction.guild;
  const moderator = interaction.member;

  if (sub === 'unban') {
    const rawTarget = interaction.options.getString('userid');
    const targetId = String(rawTarget).replace(/[<@!>]/g, '').trim();
    if (!/^\d{17,20}$/.test(targetId)) {
      throw new Error('Masukkan User ID atau mention yang valid.');
    }
    const user = await client.users.fetch(targetId).catch(() => null);
    if (!user) throw new Error(`User dengan ID \`${targetId}\` tidak ditemukan.`);
    const reason = interaction.options.getString('reason') || 'Unban oleh moderator';
    const result = await ModerationService.unbanUser({ guild, user, moderator, reason });
    return buildPacilEmbed({
      title: 'Unban Berhasil',
      icon: '🔓',
      description: `**${user.tag}** (\`${user.id}\`) sudah bisa masuk lagi.\n*Alasan:* ${reason}\n*Case:* #${result.caseId}`,
      tone: 'success',
    });
  }

  const targetUser = interaction.options.getUser('user');
  if (targetUser.id === interaction.user.id) throw new Error('Kamu tidak dapat menindak dirimu sendiri.');
  if (targetUser.id === client.user.id) throw new Error('Tindakan moderasi tidak dapat dilakukan terhadap bot ini.');

  if (sub === 'ban') {
    const reason = interaction.options.getString('reason') || 'Banned oleh moderator';
    const result = await ModerationService.banUser({ guild, user: targetUser, moderator, reason });
    return buildPacilEmbed({
      title: 'Member Dibanned (Ban)',
      icon: '🔨',
      description: `**${targetUser.tag}** (\`${targetUser.id}\`) telah dibanned dari server.\n*Alasan:* ${reason}\n*Case:* #${result.caseId}`,
      tone: 'error',
    });
  }

  const member = await guild.members.fetch(targetUser.id).catch(() => null);
  if (!member) throw new Error('Member tidak ditemukan di server.');

  if (sub === 'kick') {
    const reason = interaction.options.getString('reason') || 'Dikeluarkan oleh moderator';
    const result = await ModerationService.kickUser({ guild, member, moderator, reason });
    return buildPacilEmbed({
      title: 'Member Dikeluarkan (Kick)',
      icon: '👢',
      description: `**${targetUser.tag}** telah dikeluarkan dari server.\n*Alasan:* ${reason}\n*Case:* #${result.caseId}`,
      tone: 'error',
    });
  }

  if (sub === 'untimeout') {
    const reason = interaction.options.getString('reason') || 'Timeout dicabut oleh moderator';
    const result = await ModerationService.removeTimeoutUser({ guild, member, moderator, reason });
    return buildPacilEmbed({
      title: 'Timeout Dicabut',
      icon: '🔊',
      description: `${member.toString()} sudah bisa mengirim pesan lagi.\n*Alasan:* ${reason}${result?.caseId ? `\n*Case:* #${result.caseId}` : ''}`,
      tone: 'success',
    });
  }

  // timeout
  const durationMin = interaction.options.getInteger('duration') || 10;
  const reason = interaction.options.getString('reason') || 'Melanggar tata tertib server Fasilkom UI';
  const result = await ModerationService.timeoutUser({
    guild,
    member,
    moderator,
    durationMs: durationMin * 60 * 1000,
    reason,
  });
  return buildPacilEmbed({
    title: 'Member Dibungkam (Timeout)',
    icon: '⏳',
    description: `${member.toString()} dibungkam selama **${durationMin} menit**.\n*Alasan:* ${reason}\n*Case:* #${result.caseId}`,
    tone: 'warning',
  });
}
