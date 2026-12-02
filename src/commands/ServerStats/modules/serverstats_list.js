import { AttachmentBuilder, PermissionFlagsBits } from 'discord.js';
import { buildPacilEmbed } from '../../../ui/pacil.js';
import { getServerCounters, saveServerCounters, getCounterEmoji as getCounterTypeEmoji, getCounterTypeLabel, getGuildCounterStats } from '../../../services/serverstatsService.js';
import { getCachedGuideCard, renderServerStatsGuideCard } from '../../../utils/imageGenerator.js';
import { logger } from '../../../utils/logger.js';
import { InteractionHelper } from '../../../utils/interactionHelper.js';
import { replyUserError, ErrorTypes } from '../../../utils/errorHandler.js';

export async function handleList(interaction, client) {
    const guild = interaction.guild;

    try {
        await InteractionHelper.safeDefer(interaction);
    } catch (error) {
        logger.error("Failed to defer reply:", error);
        return;
    }

    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageChannels)) {
        await replyUserError(interaction, { type: ErrorTypes.PERMISSION, message: 'Kamu memerlukan izin **Manage Channels** untuk melihat counter server.' }).catch(logger.error);
        return;
    }

    try {
        const counters = await getServerCounters(client, guild.id);
        const stats = await getGuildCounterStats(guild);

        const validCounters = [];
        const orphanedCounters = [];
        
        for (const counter of counters) {
            const channel = guild.channels.cache.get(counter.channelId);
            if (channel) {
                validCounters.push(counter);
            } else {
                orphanedCounters.push(counter);
                logger.info(`Removing orphaned counter ${counter.id} (type: ${counter.type}, deleted channel: ${counter.channelId}) from guild ${guild.id}`);
            }
        }

        if (orphanedCounters.length > 0) {
            await saveServerCounters(client, guild.id, validCounters);
            logger.info(`Cleaned up ${orphanedCounters.length} orphaned counter(s) from guild ${guild.id}`);
        }

        let files = [];
        try {
            const guideBuffer = await getCachedGuideCard('serverstats-guide-card', () =>
                renderServerStatsGuideCard({ guildName: guild.name })
            );
            if (guideBuffer) {
                files.push(new AttachmentBuilder(guideBuffer, { name: 'serverstats-guide.png' }));
            }
        } catch (err) {
            logger.debug('Failed to render serverstats guide card:', err?.message);
        }

        if (validCounters.length === 0) {
            const embed = buildPacilEmbed({
                title: 'Live Telemetri Server Belum Aktif',
                icon: '📊',
                description: 'Belum ada counter statistik aktif yang terpasang di server ini.\n\nGunakan menu `/pacilsetup` atau jalankan `/kelola statistik create` untuk mulai melacak populasi mahasiswa!',
                tone: 'gold',
                fields: [
                    {
                        name: 'Tipe Counter Tersedia',
                        value: '• **Members + Bots:** Total populasi akun di server\n• **Members Only:** Khusus mahasiswa manusia (tanpa bot)\n• **Bots Only:** Jumlah integrasi bot di server',
                        inline: false,
                    },
                    {
                        name: 'Konfigurasi Praktis',
                        value: 'Akses **/pacilsetup** lalu pilih modul **Server Statistics** untuk kontrol interaktif lengkap.',
                        inline: false,
                    },
                ],
            });
            if (files.length) embed.setImage('attachment://serverstats-guide.png');

            await InteractionHelper.safeEditReply(interaction, { embeds: [embed], files }).catch(logger.error);
            return;
        }

        const fields = validCounters.map((counter, i) => {
            const channel = guild.channels.cache.get(counter.channelId);
            const currentCount = getCurrentCount(stats, counter.type);
            const status = channel?.name.includes(':') ? '🟢 Aktif' : '🟡 Sinkronisasi';
            return {
                name: `${getCounterTypeEmoji(counter.type)} Counter #${i + 1} — ${channel?.name || counter.id}`,
                value: `• **Tipe:** ${getCounterTypeDisplay(counter.type)}\n• **Channel:** ${channel ? channel.toString() : 'Channel Dihapus'}\n• **Nilai Saat Ini:** **${currentCount}**\n• **Status:** ${status}`,
                inline: false,
            };
        });

        fields.push({
            name: 'Ringkasan Telemetri',
            value: `• Total Counter: **${validCounters.length}**\n• Pembaruan Otomatis: Setiap 15 menit\n• Sinkronisasi Instan: Tersedia di **/pacilsetup**`,
            inline: false,
        });

        const embed = buildPacilEmbed({
            title: `Statistik & Telemetri Server (${validCounters.length})`,
            icon: '📊',
            description: `Daftar channel pelacak statistik populasi aktif di server **${guild.name}**:`,
            tone: 'navy',
            fields,
        });
        if (files.length) embed.setImage('attachment://serverstats-guide.png');

        await InteractionHelper.safeEditReply(interaction, { embeds: [embed], files }).catch(logger.error);

    } catch (error) {
        logger.error("Error displaying counters:", error);
        await replyUserError(interaction, { type: ErrorTypes.UNKNOWN, message: 'Terjadi kendala saat memuat data statistik server.' }).catch(logger.error);
    }
}

function getCounterTypeDisplay(type) {
    return `${getCounterTypeEmoji(type)} ${getCounterTypeLabel(type)}`;
}

function getCounterEmoji(type) {
    return getCounterTypeEmoji(type);
}

function getCurrentCount(stats, type) {
    switch (type) {
        case "members":
            return stats.totalCount;
        case "bots":
            return stats.botCount;
        case "members_only":
            return stats.humanCount;
        default:
            return 0;
    }
}