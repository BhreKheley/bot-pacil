import { getColor } from '../../config/bot.js';
import { SlashCommandBuilder, PermissionFlagsBits, PermissionsBitField, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } from 'discord.js';
import { createEmbed, successEmbed, infoEmbed, warningEmbed } from '../../utils/embeds.js';
import { getGuildConfig, setGuildConfig } from '../../services/config/guildConfig.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';
import { handleInteractionError, replyUserError, ErrorTypes } from '../../utils/errorHandler.js';

import ticketConfig from './modules/ticket_dashboard.js';

// Tidak didaftarkan sendiri: dipasang lewat command gabungan (src/config/commands/commandLayout.js).
export default {
    register: false,
    data: new SlashCommandBuilder()
        .setName("ticket")
        .setDescription("Manages the server's ticket system.")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .addSubcommand((subcommand) =>
            subcommand
                .setName("setup")
                .setDescription(
                    "Sets up the ticket creation panel in a specified channel.",
                )
                .addChannelOption((option) =>
                    option
.setName("panel_channel")
                        .setDescription(
                            "The channel where the ticket panel will be sent.",
                        )
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true),
                )

                .addStringOption((option) =>
                    option
                        .setName("panel_message")
                        .setDescription(
                            "The main message/description for the ticket panel.",
                        )
                        .setRequired(true),
                )
                .addStringOption((option) =>
                    option
                        .setName("button_label")
                        .setDescription(
                            "The label for the ticket creation button (default: Create Ticket)",
                        )
                        .setRequired(false),
                )
                .addChannelOption((option) =>
                    option
                        .setName("category")
                        .setDescription(
                            "The category where new tickets will be created (optional).",
                        )
                        .addChannelTypes(ChannelType.GuildCategory)
                        .setRequired(false),
                )
                .addChannelOption((option) =>
                    option
                        .setName("closed_category")
                        .setDescription(
                            "The category where closed tickets will be moved (optional).",
                        )
                        .addChannelTypes(ChannelType.GuildCategory)
                        .setRequired(false),
                )
                .addRoleOption((option) =>
                    option
                        .setName("staff_role")
                        .setDescription(
                            "The role that can access tickets (optional).",
                        )
                        .setRequired(false),
                )
                .addIntegerOption((option) =>
                    option
                        .setName("max_tickets_per_user")
                        .setDescription("Maximum number of tickets a user can create (default: 3)")
                        .setMinValue(1)
                        .setMaxValue(10)
                        .setRequired(false),
                )
                .addBooleanOption((option) =>
                    option
                        .setName("dm_on_close")
                        .setDescription("Send DM to user when their ticket is closed (default: true)")
                        .setRequired(false),
                ),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName("deploy")
                .setDescription("Pasang panel tiket kategori (Bantuan, Report, Suggestion)")
                .addStringOption((opt) =>
                    opt
                        .setName("category")
                        .setDescription("Pilih kategori tiket")
                        .setRequired(true)
                        .addChoices(
                            { name: "Bantuan (#bantuan)", value: "bantuan" },
                            { name: "Report (#report)", value: "report" },
                            { name: "Suggestion (#suggestion)", value: "suggestion" },
                        )
                )
                .addChannelOption((opt) =>
                    opt
                        .setName("channel")
                        .setDescription("Channel tujuan (opsional)")
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(false)
                ),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName("dashboard")
                .setDescription("Open the interactive ticket system dashboard"),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName("claim")
                .setDescription("Klaim tiket bantuan yang sedang dibuka untuk kamu tangani."),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName("close")
                .setDescription("Tutup tiket bantuan yang sedang aktif.")
                .addStringOption((option) =>
                    option
                        .setName("reason")
                        .setDescription("Alasan penutupan tiket (opsional).")
                        .setRequired(false),
                ),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName("priority")
                .setDescription("Atur tingkat prioritas tiket bantuan saat ini.")
                .addStringOption((option) =>
                    option
                        .setName("level")
                        .setDescription("Tingkat prioritas tiket")
                        .setRequired(true)
                        .addChoices(
                            { name: "Urgent", value: "urgent" },
                            { name: "High", value: "high" },
                            { name: "Medium", value: "medium" },
                            { name: "Low", value: "low" },
                            { name: "None", value: "none" },
                        ),
                ),
        ),
    category: "ticket",

    async execute(interaction, config, client) {
        const deferred = await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });
        if (!deferred) {
            return;
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === "deploy") {
            const { buildCategoryTicketPanel } = await import('../../services/ticket/ticketCategoryPanels.js');
            const category = interaction.options.getString("category");
            const targetChannel = interaction.options.getChannel("channel") || interaction.channel;
            const panel = buildCategoryTicketPanel(category);

            await targetChannel.send(panel);
            return await InteractionHelper.safeEditReply(interaction, {
                embeds: [successEmbed('Panel Berhasil Dipasang', `Panel tiket **${category.toUpperCase()}** berhasil dipasang di ${targetChannel.toString()}!`)],
            });
        }

        if (subcommand === "claim") {
            const { getTicketPermissionContext } = await import('../../utils/ticket/ticketPermissions.js');
            const { claimTicket } = await import('../../services/ticket.js');
            const permissionContext = await getTicketPermissionContext({ client, interaction });
            if (!permissionContext.ticketData) {
                return await replyUserError(interaction, { type: ErrorTypes.VALIDATION, message: 'Command ini hanya dapat digunakan di channel tiket yang valid.' });
            }
            if (!permissionContext.canManageTicket) {
                return await replyUserError(interaction, { type: ErrorTypes.PERMISSION, message: 'Kamu membutuhkan izin `Manage Channels` atau role Ticket Staff untuk mengklaim tiket.' });
            }
            await claimTicket(interaction.channel, interaction.user);
            return await InteractionHelper.safeEditReply(interaction, {
                embeds: [successEmbed('Tiket Diklaim', 'Kamu telah berhasil mengklaim tiket ini.')],
            });
        }

        if (subcommand === "close") {
            const { getTicketPermissionContext } = await import('../../utils/ticket/ticketPermissions.js');
            const { closeTicket } = await import('../../services/ticket.js');
            const permissionContext = await getTicketPermissionContext({ client, interaction });
            if (!permissionContext.ticketData) {
                return await replyUserError(interaction, { type: ErrorTypes.VALIDATION, message: 'Command ini hanya dapat digunakan di channel tiket yang valid.' });
            }
            if (!permissionContext.canCloseTicket) {
                return await replyUserError(interaction, { type: ErrorTypes.PERMISSION, message: 'Kamu membutuhkan izin `Manage Channels`, role Ticket Staff, atau menjadi pembuat tiket untuk menutupnya.' });
            }
            const reason = interaction.options?.getString("reason") || 'Ditutup via command tanpa alasan spesifik.';
            await closeTicket(interaction.channel, interaction.user, reason);
            return await InteractionHelper.safeEditReply(interaction, {
                embeds: [successEmbed('Tiket Ditutup', 'Tiket ini telah berhasil ditutup.')],
            });
        }

        if (subcommand === "priority") {
            const { getTicketPermissionContext } = await import('../../utils/ticket/ticketPermissions.js');
            const { updateTicketPriority } = await import('../../services/ticket.js');
            const permissionContext = await getTicketPermissionContext({ client, interaction });
            if (!permissionContext.ticketData) {
                return await replyUserError(interaction, { type: ErrorTypes.VALIDATION, message: 'Command ini hanya dapat digunakan di channel tiket yang valid.' });
            }
            if (!permissionContext.canManageTicket) {
                return await replyUserError(interaction, { type: ErrorTypes.PERMISSION, message: 'Kamu membutuhkan izin `Manage Channels` atau role Ticket Staff untuk mengubah prioritas tiket.' });
            }
            const priorityLevel = interaction.options.getString("level");
            await updateTicketPriority(interaction.channel, priorityLevel, interaction.user);
            return await InteractionHelper.safeEditReply(interaction, {
                embeds: [successEmbed('Prioritas Diperbarui', `Prioritas tiket berhasil diubah menjadi **${priorityLevel.toUpperCase()}**.`)],
            });
        }

        if (
            !interaction.member.permissions.has(
                PermissionFlagsBits.ManageChannels,
            )
        ) {
            logger.warn('Ticket command permission denied', {
                userId: interaction.user.id,
                guildId: interaction.guildId,
                commandName: 'ticket'
            });
            return await replyUserError(interaction, { type: ErrorTypes.PERMISSION, message: 'You need the `Manage Channels` permission for this action.' });
        }

        if (subcommand === "dashboard") {
            return ticketConfig.execute(interaction, config, client);
        }

        if (subcommand === "setup") {
            const existingConfig = await getGuildConfig(client, interaction.guildId);
            if (existingConfig?.ticketPanelChannelId) {
                return await replyUserError(interaction, { type: ErrorTypes.UNKNOWN, message: `This server already has a ticket system set up (panel in <#${existingConfig.ticketPanelChannelId}>).\n\nOnly one ticket system is supported per server. Use \`/kelola tiket dashboard\` to edit or update the existing setup, or select **Delete System** from the dashboard to remove it and start fresh.` });
            }

            const panelChannel =
                interaction.options.getChannel("panel_channel");
            const categoryChannel = interaction.options.getChannel("category");
            const closedCategoryChannel = interaction.options.getChannel("closed_category");
            const staffRole = interaction.options.getRole("staff_role");
const panelMessage = interaction.options.getString("panel_message") || "Click the button below to create a support ticket.";
            const buttonLabel =
                interaction.options.getString("button_label") ||
"Create Ticket";
            const maxTicketsPerUser = interaction.options.getInteger("max_tickets_per_user") || 3;
const dmOnClose = interaction.options.getBoolean("dm_on_close") !== false;

            const setupEmbed = createEmbed({ 
                title: "Support Tickets", 
description: panelMessage,
                color: getColor('info')
            });

            const ticketButton = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId("create_ticket")
.setLabel(buttonLabel)
                    .setStyle(ButtonStyle.Primary)
                    .setEmoji("📩"),
            );

            try {
                const sentPanel = await panelChannel.send({
                    embeds: [setupEmbed],
                    components: [ticketButton],
                });

                if (client.db && interaction.guildId) {
                    const currentConfig = existingConfig;
                    currentConfig.ticketCategoryId = categoryChannel ? categoryChannel.id : null;
                    currentConfig.ticketClosedCategoryId = closedCategoryChannel ? closedCategoryChannel.id : null;
                    currentConfig.ticketStaffRoleId = staffRole ? staffRole.id : null;
                    currentConfig.ticketPanelChannelId = panelChannel.id;
                    currentConfig.ticketPanelMessageId = sentPanel?.id || null;
                    currentConfig.ticketPanelMessage = panelMessage;
                    currentConfig.ticketButtonLabel = buttonLabel;
                    currentConfig.maxTicketsPerUser = maxTicketsPerUser;
                    currentConfig.dmOnClose = dmOnClose;

                    await setGuildConfig(client, interaction.guildId, currentConfig);
                    logger.info('Ticket configuration saved', {
                        guildId: interaction.guildId,
                        categoryId: categoryChannel?.id,
                        closedCategoryId: closedCategoryChannel?.id,
                        staffRoleId: staffRole?.id,
                        maxTickets: maxTicketsPerUser,
                        dmOnClose: dmOnClose,
                    });
                } else {
                    logger.error('Ticket setup: database unavailable, panel sent but configuration was NOT saved', {
                        guildId: interaction.guildId,
                    });
                }

                let successMessage = `The ticket creation panel has been sent to ${panelChannel}.`;
                
                if (categoryChannel) {
                    successMessage += `New tickets will be created in the **${categoryChannel.name}** category.`;
                } else {
                    successMessage += 'New tickets will be created in a new "Tickets" category.';
                }
                
                if (closedCategoryChannel) {
                    successMessage += `Closed tickets will be moved to **${closedCategoryChannel.name}**.`;
                }
                
                if (staffRole) {
                    successMessage += `**${staffRole.name}** role will have access to tickets.`;
                }
                
                successMessage += `\n\n**Max Tickets Per User:** ${maxTicketsPerUser}\n**DM on Close:** ${dmOnClose ? 'Enabled' : 'Disabled'}`;

                await InteractionHelper.safeEditReply(interaction, {
                    embeds: [
                        successEmbed(
                            "Ticket Panel Set Up",
                            successMessage,
                        ),
                    ],
                });

                logger.info('Ticket panel setup completed', {
                    userId: interaction.user.id,
                    userTag: interaction.user.tag,
                    guildId: interaction.guildId,
                    panelChannelId: panelChannel.id,
                    categoryId: categoryChannel?.id,
                    closedCategoryId: closedCategoryChannel?.id,
                    staffRoleId: staffRole?.id,
                    maxTickets: maxTicketsPerUser,
                    dmOnClose: dmOnClose,
                    commandName: 'ticket_setup'
                });

                const logEmbed = createEmbed({
                    title: "Ticket System Setup (Configuration Log)",
                    description: `The ticket panel was set up in ${panelChannel} by ${interaction.user}.`,
                    color: getColor('warning')
                })
                    .addFields(
                        {
                            name: "Panel Channel",
                            value: panelChannel.toString(),
                            inline: true,
                        },
                        {
                            name: "Ticket Category",
                            value: categoryChannel
                                ? categoryChannel.toString()
                                : "None specified.",
                            inline: true,
                        },
                        {
                            name: "Closed Category",
                            value: closedCategoryChannel
                                ? closedCategoryChannel.toString()
                                : "None specified.",
                            inline: true,
                        },
                        {
                            name: "Staff Role",
                            value: staffRole
                                ? staffRole.toString()
                                : "None specified.",
                            inline: true,
                        },
                        {
                            name: "Max Tickets Per User",
                            value: maxTicketsPerUser.toString(),
                            inline: true,
                        },
                        {
                            name: "DM on Close",
                            value: dmOnClose ? 'Enabled' : 'Disabled',
                            inline: true,
                        },
                        {
                            name: "Moderator",
                            value: `${interaction.user.tag} (${interaction.user.id})`,
                            inline: false,
                        },
                    );

            } catch (error) {
                logger.error('Ticket setup error', {
                    error: error.message,
                    stack: error.stack,
                    userId: interaction.user.id,
                    guildId: interaction.guildId,
                    commandName: 'ticket_setup'
                });
                if (interaction.deferred || interaction.replied) {
                    await replyUserError(interaction, { type: ErrorTypes.UNKNOWN, message: 'Could not send the ticket panel or save configuration. Check the bot\'s permissions (especially the ability to send messages in the target channel) and database connection.' }).catch(err => {
                        logger.error('Failed to send error reply', {
                            error: err.message,
                            guildId: interaction.guildId
                        });
                    });
                } else {
                    await handleInteractionError(interaction, error, {
                        commandName: 'ticket_setup',
                        source: 'ticket_setup_command'
                    });
                }
            }
        }
    }
};