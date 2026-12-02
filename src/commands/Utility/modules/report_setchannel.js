import { PermissionsBitField } from 'discord.js';
import { buildPacilEmbed } from '../../../ui/pacil.js';
import { setLogChannel } from '../../../services/loggingService.js';
import { InteractionHelper } from '../../../utils/interactionHelper.js';
import { logger } from '../../../utils/logger.js';
import { replyUserError, ErrorTypes } from '../../../utils/errorHandler.js';

export default {
    async execute(interaction, config, client) {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
            return await replyUserError(interaction, { type: ErrorTypes.PERMISSION, message: 'Kamu membutuhkan izin **Manage Server** untuk mengatur channel laporan.' });
        }

        const channel = interaction.options.getChannel('channel');
        const guildId = interaction.guildId;

        try {
            await setLogChannel(client, guildId, 'reports', channel.id);

            const embed = buildPacilEmbed({
                title: 'Channel Laporan Dikonfigurasi',
                icon: '📋',
                description: `Seluruh laporan baru dari warga Pacil kini akan dialirkan ke channel ${channel.toString()}.\n\nPengaturan logging lainnya dapat dikelola di modul **/pacilsetup** atau \`/kelola logging dashboard\`.`,
                tone: 'success',
            });

            return InteractionHelper.safeReply(interaction, {
                embeds: [embed],
                ephemeral: true,
            });
        } catch (error) {
            logger.error('report_setchannel error:', error);
            return await replyUserError(interaction, { type: ErrorTypes.UNKNOWN, message: 'Gagal menyimpan konfigurasi channel laporan.' });
        }
    },
};
