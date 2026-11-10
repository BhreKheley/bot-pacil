import { pacilEmbed, PACIL_COLORS } from '../../../ui/pacil.js';
import { setBirthday } from '../../../services/birthdayService.js';
import { InteractionHelper } from '../../../utils/interactionHelper.js';

export default {
    async execute(interaction, config, client) {
        await InteractionHelper.safeDefer(interaction);

        const month = interaction.options.getInteger("month");
        const day = interaction.options.getInteger("day");
        const userId = interaction.user.id;
        const guildId = interaction.guildId;

        const result = await setBirthday(client, guildId, userId, month, day);

        const embed = pacilEmbed()
            .setColor(PACIL_COLORS.gold)
            .setTitle('Tanggal Ulang Tahun Tersimpan')
            .setDescription(`Tanggal ulang tahunmu berhasil disimpan ke tanggal **${result.data.day} ${result.data.monthName}**.\n\nBot akan otomatis memberikan ucapan dan role perayaan saat hari ulang tahunmu tiba!`);

        await InteractionHelper.safeEditReply(interaction, {
            embeds: [embed]
        });
    }
};