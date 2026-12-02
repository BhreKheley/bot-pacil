import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { buildPacilEmbed } from '../../ui/pacil.js';
import { getConfirmationButtons } from '../../utils/components.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

// Tidak didaftarkan sendiri: dipasang lewat command gabungan (src/config/commands/commandLayout.js).
export default {
    register: false,
    slashOnly: true,
    data: new SlashCommandBuilder()
        .setName('wipedata')
        .setDescription('Hapus seluruh data pribadi milikmu dari database bot (tidak dapat dibatalkan)'),

    async execute(interaction, guildConfig, client) {
        const warningMessage = 
            `**PERINGATAN: TINDAKAN INI PERMANEN DAN TIDAK DAPAT DIBATALKAN.**\n\n` +
            `Tindakan ini akan menghapus seluruh data yang tercatat atas akunmu di server ini:\n` +
            `• Level dan akumulasi XP\n` +
            `• Tanggal ulang tahun terdaftar\n` +
            `• Profil data personal lainnya\n\n` +
            `Apakah kamu yakin ingin melanjutkan penghapusan data?`;

        const embed = buildPacilEmbed({
            title: 'Konfirmasi Penghapusan Data Pribadi',
            icon: '⚠️',
            description: warningMessage,
            tone: 'error',
        });

        const confirmButtons = getConfirmationButtons('wipedata');

        await InteractionHelper.safeReply(interaction, {
            embeds: [embed],
            components: [confirmButtons],
            flags: MessageFlags.Ephemeral,
        });

        logger.info(`Wipedata command executed - confirmation prompt shown`, {
            userId: interaction.user.id,
            guildId: interaction.guildId,
        });
    },
};