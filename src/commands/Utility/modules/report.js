import { buildPacilEmbed } from '../../../ui/pacil.js';
import { getGuildConfig } from '../../../services/config/guildConfig.js';
import { logEvent, EVENT_TYPES, resolveLogChannel } from '../../../services/loggingService.js';
import { formatLogLine, resolveUserAuthor } from '../../../utils/logging/logEmbeds.js';
import { InteractionHelper } from '../../../utils/interactionHelper.js';
import { replyUserError, ErrorTypes } from '../../../utils/errorHandler.js';
import { logger } from '../../../utils/logger.js';

export default {
    async execute(interaction, config, client) {
        const deferSuccess = await InteractionHelper.safeDefer(interaction, { ephemeral: true });
        if (!deferSuccess) {
            logger.warn('Report interaction defer failed', { userId: interaction.user.id, guildId: interaction.guildId });
            return;
        }

        const targetUser = interaction.options.getUser('user');
        const reason = interaction.options.getString('reason');
        const guildId = interaction.guildId;

        const guildConfig = await getGuildConfig(client, guildId);
        const reportChannelId = resolveLogChannel(guildConfig, 'reports');

        if (!reportChannelId) {
            return await replyUserError(interaction, { type: ErrorTypes.UNKNOWN, message: 'Channel laporan belum dikonfigurasi. Minta moderator/admin untuk mengatur channel laporan melalui `/logging dashboard` atau `/pacilsetup`.' });
        }

        const ownerMention = interaction.guild.ownerId
            ? `<@${interaction.guild.ownerId}> Laporan baru masuk!`
            : 'Laporan baru masuk!';

        await logEvent({
            client,
            guildId,
            eventType: EVENT_TYPES.REPORT_FILE,
            content: ownerMention,
            data: {
                title: 'Laporan Pengguna',
                lines: [
                    formatLogLine('Target Dilaporkan', `${targetUser.tag} (\`${targetUser.id}\`)`),
                    formatLogLine('Pelapor', `${interaction.user.tag} (\`${interaction.user.id}\`)`),
                    formatLogLine('Lokasi Channel', interaction.channel.toString()),
                ],
                blockFields: [{ name: 'Alasan Laporan', value: reason }],
                author: await resolveUserAuthor(client, targetUser.id),
                thumbnail: targetUser.displayAvatarURL(),
            },
        });

        const replyEmbed = buildPacilEmbed({
            title: 'Laporan Berhasil Diteruskan',
            icon: '📨',
            description: `Laporan terhadap member **${targetUser.tag}** telah berhasil dikirimkan ke tim moderator Fasilkom UI untuk ditinjau. Terima kasih atas partisipasimu menjaga ketertiban komunitas!`,
            tone: 'gold',
        });

        await InteractionHelper.safeEditReply(interaction, {
            embeds: [replyEmbed],
        });

        logger.info('Report submitted', {
            userId: interaction.user.id,
            reportedUserId: targetUser.id,
            guildId,
        });
    },
};
            reasonLength: reason.length,
        });
    },
};
