import { ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, MessageFlags } from 'discord.js';
import { buildPacilEmbed } from '../ui/pacil.js';
import { logger } from '../utils/logger.js';
import { replyUserError, ErrorTypes } from '../utils/errorHandler.js';
function createControlButtons(countdownId, isPaused = false) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`countdown:pause:${countdownId}`)
            .setLabel(isPaused ? "Lanjutkan" : "Jeda")
            .setEmoji(isPaused ? "▶️" : "⏸️")
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`countdown:cancel:${countdownId}`)
            .setLabel("Batalkan")
            .setEmoji("❌")
            .setStyle(ButtonStyle.Danger),
    );
}

function formatTime(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;

    return [
        h > 0 ? h.toString().padStart(2, "0") : null,
        m.toString().padStart(2, "0"),
        s.toString().padStart(2, "0"),
    ]
        .filter(Boolean)
        .join(":");
}

function startCountdown(countdownId, countdownData, activeCountdowns) {
    if (countdownData.interval) {
        clearInterval(countdownData.interval);
        countdownData.interval = null;
    }

    logger.info(`Countdown started: ${countdownData.title} (${countdownData.remainingTime / 1000}s remaining)`);

    countdownData.interval = setInterval(async () => {
        try {
            if (countdownData.isPaused) return;

            const now = Date.now();
            const remaining = Math.max(0, countdownData.endTime - now);
            countdownData.remainingTime = remaining;

            const minInterval = remaining <= 10000 ? 2000 : 5000;
            if (now - countdownData.lastUpdate >= minInterval) {
                countdownData.lastUpdate = now;

                const embed = buildPacilEmbed({
                    title: `Hitung Mundur • ${countdownData.title}`,
                    icon: '⏱️',
                    tone: 'gold',
                    description: `Waktu tersisa: **${formatTime(Math.ceil(remaining / 1000))}**`,
                });

                try {
                    await countdownData.message.edit({
                        embeds: [embed],
                        components: [
                            createControlButtons(
                                countdownId,
                                countdownData.isPaused,
                            ),
                        ],
                    });
                } catch (error) {
                    logger.debug("Error updating countdown message:", error?.message);
                }
            }

            if (remaining <= 0) {
                clearInterval(countdownData.interval);

                const finishedEmbed = buildPacilEmbed({
                    title: `Hitung Mundur Selesai • ${countdownData.title}`,
                    icon: '🔔',
                    tone: 'success',
                    description: 'Waktu hitung mundur telah berakhir!',
                });

                await countdownData.message.edit({
                    embeds: [finishedEmbed],
                    components: [],
                }).catch(() => null);

                cleanupCountdown(countdownId, activeCountdowns);
            }
        } catch (error) {
            logger.debug("Countdown update error:", error?.message);
            cleanupCountdown(countdownId, activeCountdowns);
        }
    }, 1000);
}

function cleanupCountdown(countdownId, activeCountdowns) {
    const countdownData = activeCountdowns.get(countdownId);
    if (countdownData) {
        clearInterval(countdownData.interval);
        activeCountdowns.delete(countdownId);
    }
}

async function countdownButtonHandler(interaction, client, args = []) {
    try {
        const { activeCountdowns } = await import('../commands/Tools/countdown.js');
        let action = args[0];
        let countdownId = args[1];

        if (!countdownId && action && action.includes('-')) {
            countdownId = action;
            action = interaction.customId.includes('pause') ? 'pause' : 'cancel';
        }

        const countdownData = activeCountdowns.get(countdownId);
        if (!countdownData) {
            return await interaction.reply({
                content: "Hitung mundur ini sudah berakhir atau telah dibatalkan.",
                flags: [MessageFlags.Ephemeral],
            });
        }

        if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages) && interaction.user.id !== countdownData.ownerId) {
            return await interaction.reply({
                content: 'Kamu membutuhkan izin "Kelola Pesan" untuk mengontrol hitung mundur ini.',
                flags: [MessageFlags.Ephemeral],
            });
        }

        switch (action) {
            case "pause":
                if (countdownData.isPaused) {
                    countdownData.isPaused = false;
                    countdownData.endTime = Date.now() + countdownData.remainingTime;
                    startCountdown(countdownId, countdownData, activeCountdowns);

                    const currentEmbed = countdownData.message.embeds[0];
                    await countdownData.message.edit({
                        embeds: [currentEmbed],
                        components: [createControlButtons(countdownId, false)],
                    });

                    await interaction.reply({
                        content: "Hitung mundur dilanjutkan kembali.",
                        flags: [MessageFlags.Ephemeral],
                    });
                } else {
                    clearInterval(countdownData.interval);
                    countdownData.isPaused = true;
                    countdownData.remainingTime = countdownData.endTime - Date.now();

                    const currentEmbed = countdownData.message.embeds[0];
                    await countdownData.message.edit({
                        embeds: [currentEmbed],
                        components: [createControlButtons(countdownId, true)],
                    });

                    await interaction.reply({
                        content: "Hitung mundur dijeda.",
                        flags: [MessageFlags.Ephemeral],
                    });
                }
                break;

            case "cancel":
                clearInterval(countdownData.interval);

                const embed = buildPacilEmbed({
                    title: `Hitung Mundur Dibatalkan • ${countdownData.title}`,
                    icon: '🛑',
                    tone: 'error',
                    description: 'Hitung mundur telah dibatalkan oleh pengguna.',
                });

                await countdownData.message.edit({
                    embeds: [embed],
                    components: [],
                }).catch(() => null);

                cleanupCountdown(countdownId, activeCountdowns);

                await interaction.reply({
                    content: "Hitung mundur berhasil dibatalkan.",
                    flags: [MessageFlags.Ephemeral],
                });
                break;
        }
    } catch (error) {
        logger.error('Countdown button handler error:', error);
        try {
            if (!interaction.replied && !interaction.deferred) {
                await replyUserError(interaction, { type: ErrorTypes.UNKNOWN, message: 'An error occurred controlling the countdown.' });
            }
        } catch (err) {
            logger.error('Failed to send error message:', err);
        }
    }
}

export { createControlButtons, formatTime, startCountdown, cleanupCountdown, countdownButtonHandler };
export default countdownButtonHandler;