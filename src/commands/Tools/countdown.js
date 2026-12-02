import { SlashCommandBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { buildPacilEmbed } from '../../ui/pacil.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { PacilBotError, ErrorTypes } from '../../utils/errorHandler.js';
import { botHasPermission } from '../../utils/permissionGuard.js';
import { createControlButtons, formatTime, startCountdown } from '../../handlers/countdownButtons.js';

const activeCountdowns = new Map();

export { activeCountdowns };

// Tidak didaftarkan sendiri: dipasang lewat command gabungan (src/config/commands/commandLayout.js).
export default {
    register: false,
    data: new SlashCommandBuilder()
        .setName("countdown")
        .setDescription("Mulai timer hitung mundur interaktif")
        .addIntegerOption((option) =>
            option
                .setName("minutes")
                .setDescription("Jumlah menit (0-1440)")
                .setMinValue(0)
                .setMaxValue(1440)
                .setRequired(false),
        )
        .addIntegerOption((option) =>
            option
                .setName("seconds")
                .setDescription("Jumlah detik (0-59)")
                .setMinValue(0)
                .setMaxValue(59)
                .setRequired(false),
        )
        .addStringOption((option) =>
            option
                .setName("title")
                .setDescription("Judul timer hitung mundur (opsional)")
                .setRequired(false),
        ),

    async execute(interaction) {
        const deferSuccess = await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });
        if (!deferSuccess) {
            logger.warn(`Countdown interaction defer failed`, {
                userId: interaction.user.id,
                guildId: interaction.guildId,
                commandName: 'countdown'
            });
            return;
        }

        const minutes = interaction.options.getInteger("minutes") || 0;
        const seconds = interaction.options.getInteger("seconds") || 0;
        const title = interaction.options.getString("title") || "Timer Warga Pacil";

        const totalSeconds = minutes * 60 + seconds;

        if (totalSeconds <= 0) {
            throw new PacilBotError(
                'Invalid duration',
                ErrorTypes.USER_INPUT,
                'Durasi hitung mundur minimal 1 detik ya!'
            );
        }

        if (totalSeconds > 86400) {
            throw new PacilBotError(
                'Duration too long',
                ErrorTypes.USER_INPUT,
                'Durasi hitung mundur maksimal 24 jam.'
            );
        }

        if (!botHasPermission(interaction.channel, [PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
            throw new PacilBotError(
                'Missing permissions',
                ErrorTypes.PERMISSION,
                'Bot membutuhkan izin **Kirim Pesan (Send Messages)** dan **Sematkan Tautan (Embed Links)** di channel ini.'
            );
        }

        const endTime = Date.now() + totalSeconds * 1000;
        const countdownId = `${interaction.channelId}-${Date.now()}`;

        const row = createControlButtons(countdownId);

        const initialEmbed = buildPacilEmbed({
            title: `Hitung Mundur • ${title}`,
            icon: '⏱️',
            tone: 'gold',
            description: `Waktu tersisa: **${formatTime(totalSeconds)}**\nDimulai oleh: ${interaction.user.toString()}`,
        });

        const message = await interaction.channel.send({
            embeds: [initialEmbed],
            components: [row],
        });

        const countdownData = {
            message,
            ownerId: interaction.user.id,
            endTime,
            remainingTime: totalSeconds * 1000,
            isPaused: false,
            title,
            lastUpdate: Date.now(),
            interval: null,
        };

        activeCountdowns.set(countdownId, countdownData);
        startCountdown(countdownId, countdownData, activeCountdowns);

        await InteractionHelper.safeEditReply(interaction, {
            content: `Timer hitung mundur berhasil dibuat di ${interaction.channel.toString()}!`,
        });
    },
};