import { pacilEmbed, PACIL_COLORS } from '../../../ui/pacil.js';
import { PermissionsBitField, MessageFlags } from 'discord.js';
import { getGuildConfig, setGuildConfig } from '../../../services/config/guildConfig.js';
import { InteractionHelper } from '../../../utils/interactionHelper.js';
import { logger } from '../../../utils/logger.js';

export default {
    async execute(interaction, config, client) {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
            const embed = pacilEmbed()
                .setColor(PACIL_COLORS.error)
                .setTitle('Akses Ditolak')
                .setDescription('Kamu memerlukan izin **Kelola Server (Manage Server)** untuk mengatur channel pengumuman ulang tahun.');
            return InteractionHelper.safeReply(interaction, {
                embeds: [embed],
                flags: MessageFlags.Ephemeral,
            });
        }

        try {
            const channel = interaction.options.getChannel('channel');
            const guildId = interaction.guildId;
            const guildConfig = await getGuildConfig(client, guildId);

            if (channel) {
                guildConfig.birthdayChannelId = channel.id;
                await setGuildConfig(client, guildId, guildConfig);
                const embed = pacilEmbed()
                    .setColor(PACIL_COLORS.gold)
                    .setTitle('Channel Ulang Tahun Diaktifkan')
                    .setDescription(`Pengumuman ulang tahun warga Pacil akan dikirimkan ke channel ${channel}.`);
                return InteractionHelper.safeReply(interaction, {
                    embeds: [embed],
                    flags: MessageFlags.Ephemeral,
                });
            } else {
                guildConfig.birthdayChannelId = null;
                await setGuildConfig(client, guildId, guildConfig);
                const embed = pacilEmbed()
                    .setColor(PACIL_COLORS.warning)
                    .setTitle('Channel Ulang Tahun Dinonaktifkan')
                    .setDescription('Channel pengumuman ulang tahun telah dinonaktifkan.');
                return InteractionHelper.safeReply(interaction, {
                    embeds: [embed],
                    flags: MessageFlags.Ephemeral,
                });
            }
        } catch (error) {
            logger.error('birthday_setchannel error:', error);
            const embed = pacilEmbed()
                .setColor(PACIL_COLORS.error)
                .setTitle('Gagal Menyimpan Pengaturan')
                .setDescription('Terjadi kendala saat menyimpan konfigurasi channel ulang tahun.');
            return InteractionHelper.safeReply(interaction, {
                embeds: [embed],
                flags: MessageFlags.Ephemeral,
            });
        }
    },
};