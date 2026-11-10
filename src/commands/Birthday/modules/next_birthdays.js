import { AttachmentBuilder } from 'discord.js';
import { pacilEmbed, PACIL_COLORS } from '../../../ui/pacil.js';
import { getUpcomingBirthdays } from '../../../services/birthdayService.js';
import { deleteBirthday } from '../../../utils/database.js';
import { getCachedGuideCard, renderBirthdayGuideCard } from '../../../utils/imageGenerator.js';
import { logger } from '../../../utils/logger.js';
import { InteractionHelper } from '../../../utils/interactionHelper.js';

export default {
    async execute(interaction, config, client) {
        await InteractionHelper.safeDefer(interaction);

        const next5 = await getUpcomingBirthdays(client, interaction.guildId, 5);

        if (next5.length === 0) {
            const embed = pacilEmbed()
                .setColor(PACIL_COLORS.gold)
                .setTitle('Ulang Tahun Warga Terdekat')
                .setDescription('Belum ada tanggal ulang tahun yang tercatat di server ini.\nGunakan `/birthday set` untuk mencatat tanggal ulang tahunmu!');
            return await InteractionHelper.safeEditReply(interaction, {
                embeds: [embed]
            });
        }

        let birthdayEntries = [];
        for (const birthday of next5) {
            const member = await interaction.guild.members.fetch(birthday.userId).catch(() => null);
            if (!member) {
                deleteBirthday(client, interaction.guildId, birthday.userId).catch(() => null);
                continue;
            }

            let timeUntil = '';
            if (birthday.daysUntil === 0) {
                timeUntil = '🎉 **Hari Ini!**';
            } else if (birthday.daysUntil === 1) {
                timeUntil = '📅 **Besok!**';
            } else {
                timeUntil = `⏳ ${birthday.daysUntil} hari lagi`;
            }

            birthdayEntries.push({
                member,
                birthday,
                timeUntil,
            });
        }

        if (birthdayEntries.length === 0) {
            const embed = pacilEmbed()
                .setColor(PACIL_COLORS.gold)
                .setTitle('Ulang Tahun Warga Terdekat')
                .setDescription('Tidak ada ulang tahun terdekat dari warga yang aktif saat ini.');
            return await InteractionHelper.safeEditReply(interaction, {
                embeds: [embed]
            });
        }

        let listText = birthdayEntries.map((entry, index) => {
            return `\`#0${index + 1}\` ${entry.member.toString()} • **${entry.birthday.day} ${entry.birthday.monthName}** (${entry.timeUntil})`;
        }).join('\n\n');

        listText += '\n\n*Gunakan `/birthday set` untuk mendaftarkan tanggal ulang tahunmu.*';

        const embed = pacilEmbed()
            .setColor(PACIL_COLORS.gold)
            .setTitle('Ulang Tahun Warga Terdekat')
            .setDescription(`Berikut adalah jadwal ulang tahun terdekat di **${interaction.guild.name}**:\n\n${listText}`);

        let files = [];
        try {
            const guideBuffer = await getCachedGuideCard('birthday-guide-card', () =>
                renderBirthdayGuideCard({ guildName: interaction.guild.name })
            );
            if (guideBuffer) {
                files.push(new AttachmentBuilder(guideBuffer, { name: 'birthday-guide.png' }));
                embed.setImage('attachment://birthday-guide.png');
            }
        } catch (err) {
            logger.debug('Failed to render birthday guide card:', err?.message);
        }

        await InteractionHelper.safeEditReply(interaction, {
            embeds: [embed],
            files,
        });

        logger.info('Next birthdays retrieved successfully', {
            userId: interaction.user.id,
            guildId: interaction.guildId,
            upcomingCount: birthdayEntries.length,
            commandName: 'next_birthdays'
        });
    }
};