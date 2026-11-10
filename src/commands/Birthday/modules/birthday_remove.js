import { pacilEmbed, PACIL_COLORS } from '../../../ui/pacil.js';
import { deleteBirthday } from '../../../services/birthdayService.js';
import { InteractionHelper } from '../../../utils/interactionHelper.js';

export default {
    async execute(interaction, config, client) {
        await InteractionHelper.safeDefer(interaction);

        const userId = interaction.user.id;
        const guildId = interaction.guildId;

        const result = await deleteBirthday(client, guildId, userId);

        if (result.status === 'not_found') {
            const embed = pacilEmbed()
                .setColor(PACIL_COLORS.error)
                .setTitle('Data Ulang Tahun Tidak Ditemukan')
                .setDescription('Kamu belum pernah mengatur tanggal ulang tahun di server ini.');
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [embed]
            });
            return;
        }

        const embed = pacilEmbed()
            .setColor(PACIL_COLORS.success)
            .setTitle('Ulang Tahun Berhasil Dihapus')
            .setDescription('Data tanggal ulang tahunmu telah berhasil dihapus dari sistem bot.');
        await InteractionHelper.safeEditReply(interaction, {
            embeds: [embed]
        });
    }
};