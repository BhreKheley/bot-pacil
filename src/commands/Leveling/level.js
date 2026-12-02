import { buildPacilEmbed } from '../../ui/pacil.js';
import { SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags } from 'discord.js';
import { getLevelingConfig, saveLevelingConfig } from '../../services/leveling/leveling.js';
import { botHasPermission } from '../../utils/permissionGuard.js';
import { PacilBotError, ErrorTypes, replyUserError } from '../../utils/errorHandler.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';
import levelDashboard from './modules/level_dashboard.js';

// Tidak didaftarkan sendiri: dipasang lewat command gabungan (src/config/commands/commandLayout.js).
export default {
    register: false,
    data: new SlashCommandBuilder()
        .setName('level')
        .setDescription('Kelola sistem leveling dan reward keaktifan mahasiswa')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addSubcommand((subcommand) =>
            subcommand
                .setName('setup')
                .setDescription('Konfigurasi dan aktifkan sistem leveling')
                .addChannelOption((option) =>
                    option
                        .setName('channel')
                        .setDescription('Channel pengumuman kenaikan level')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true),
                )
                .addIntegerOption((option) =>
                    option
                        .setName('xp_min')
                        .setDescription('XP minimum per pesan (default: 15)')
                        .setMinValue(1)
                        .setMaxValue(500)
                        .setRequired(false),
                )
                .addIntegerOption((option) =>
                    option
                        .setName('xp_max')
                        .setDescription('XP maksimum per pesan (default: 25)')
                        .setMinValue(1)
                        .setMaxValue(500)
                        .setRequired(false),
                )
                .addStringOption((option) =>
                    option
                        .setName('message')
                        .setDescription(
                            'Pesan level up ({user} & {level} sebagai placeholder)',
                        )
                        .setMaxLength(500)
                        .setRequired(false),
                )
                .addIntegerOption((option) =>
                    option
                        .setName('xp_cooldown')
                        .setDescription('Cooldown perolehan XP dalam detik (default: 60)')
                        .setMinValue(0)
                        .setMaxValue(3600)
                        .setRequired(false),
                ),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName('dashboard')
                .setDescription('Buka panel interaktif pengaturan leveling'),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName('add')
                .setDescription('Tambahkan level ke seorang member')
                .addUserOption((opt) => opt.setName('user').setDescription('Target member').setRequired(true))
                .addIntegerOption((opt) => opt.setName('levels').setDescription('Jumlah level yang ditambahkan').setRequired(true).setMinValue(1)),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName('set')
                .setDescription('Tetapkan level seorang member')
                .addUserOption((opt) => opt.setName('user').setDescription('Target member').setRequired(true))
                .addIntegerOption((opt) => opt.setName('level').setDescription('Level target baru').setRequired(true).setMinValue(0)),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName('remove')
                .setDescription('Kurangi level seorang member')
                .addUserOption((opt) => opt.setName('user').setDescription('Target member').setRequired(true))
                .addIntegerOption((opt) => opt.setName('levels').setDescription('Jumlah level yang dikurangi').setRequired(true).setMinValue(1)),
        ),
    category: 'Leveling',

    async execute(interaction, config, client) {
        const deferred = await InteractionHelper.safeDefer(interaction, {
            flags: MessageFlags.Ephemeral,
        });
        if (!deferred) return;

        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
            return await replyUserError(interaction, { type: ErrorTypes.PERMISSION, message: 'Kamu membutuhkan izin **Manage Server** untuk mengelola command ini.' });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'dashboard') {
            return levelDashboard.execute(interaction, config, client);
        }

        if (subcommand === 'add') {
            const { default: addModule } = await import('./modules/leveladd.js');
            return addModule.execute(interaction, config, client);
        }

        if (subcommand === 'set') {
            const { default: setModule } = await import('./modules/levelset.js');
            return setModule.execute(interaction, config, client);
        }

        if (subcommand === 'remove') {
            const { default: removeModule } = await import('./modules/levelremove.js');
            return removeModule.execute(interaction, config, client);
        }

        if (subcommand === 'setup') {
            const channel = interaction.options.getChannel('channel');
            const xpMin = interaction.options.getInteger('xp_min') ?? 15;
            const xpMax = interaction.options.getInteger('xp_max') ?? 25;
            const message =
                interaction.options.getString('message') ??
                'Selamat {user}! Kamu telah naik ke level **{level}**.';
            const xpCooldown = interaction.options.getInteger('xp_cooldown') ?? 60;

            if (xpMin > xpMax) {
                return await replyUserError(interaction, { type: ErrorTypes.VALIDATION, message: `XP minimum (**${xpMin}**) tidak boleh lebih besar dari XP maksimum (**${xpMax}**).` });
            }

            if (!botHasPermission(channel, ['SendMessages', 'EmbedLinks'])) {
                throw new PacilBotError(
                    'Bot missing permissions in the specified channel',
                    ErrorTypes.PERMISSION,
                    `Bot membutuhkan izin **SendMessages** dan **EmbedLinks** di ${channel} untuk mengirim notifikasi level up.`,
                );
            }

            const existingConfig = await getLevelingConfig(client, interaction.guildId);

            if (existingConfig.configured) {
                return await replyUserError(interaction, { type: ErrorTypes.UNKNOWN, message: `Sistem leveling sudah terpasang di server ini (notifikasi dialirkan ke <#${existingConfig.levelUpChannel}>).\n\nGunakan \`/pacilsetup\` atau \`/level dashboard\` untuk menyesuaikan pengaturan.` });
            }

            const newConfig = {
                ...existingConfig,
                configured: true,
                enabled: true,
                levelUpChannel: channel.id,
                xpRange: { min: xpMin, max: xpMax },
                xpCooldown: xpCooldown,
                levelUpMessage: message,
                announceLevelUp: true,
            };

            await saveLevelingConfig(client, interaction.guildId, newConfig);

            logger.info(`Leveling system set up in guild ${interaction.guildId}`, {
                channelId: channel.id,
                xpMin,
                xpMax,
                xpCooldown,
                userId: interaction.user.id,
            });

            const embed = buildPacilEmbed({
                title: 'Sistem Leveling Berhasil Diaktifkan',
                icon: '📈',
                tone: 'success',
                description: 'Sistem perolehan XP dan level keaktifan mahasiswa kini telah siap digunakan.',
                fields: [
                    { name: 'Channel Notifikasi', value: channel.toString(), inline: true },
                    { name: 'Rentang XP per Pesan', value: `${xpMin} – ${xpMax} XP`, inline: true },
                    { name: 'Cooldown Pesan', value: `${xpCooldown} detik`, inline: true },
                    { name: 'Format Pesan Level Up', value: `\`${message}\``, inline: false },
                ],
            });

            return await InteractionHelper.safeEditReply(interaction, {
                embeds: [embed],
            });
        }
    },
};