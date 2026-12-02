import { SlashCommandBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { buildPacilEmbed } from '../../ui/pacil.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { PacilBotError, ErrorTypes } from '../../utils/errorHandler.js';
import { botHasPermission } from '../../utils/permissionGuard.js';

const EMOJIS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
const MAX_OPTIONS = 10;

// Tidak didaftarkan sendiri: dipasang lewat command gabungan (src/config/commands/commandLayout.js).
export default {
    register: false,
    data: new SlashCommandBuilder()
        .setName('poll')
        .setDescription('Buat polling atau voting cepat untuk warga Pacil')
        .addStringOption(option =>
            option.setName('question')
                .setDescription('Pertanyaan polling')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('option1')
                .setDescription('Pilihan pertama')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('option2')
                .setDescription('Pilihan kedua')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('option3')
                .setDescription('Pilihan ketiga (opsional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option4')
                .setDescription('Pilihan keempat (opsional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option5')
                .setDescription('Pilihan kelima (opsional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option6')
                .setDescription('Pilihan keenam (opsional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option7')
                .setDescription('Pilihan ketujuh (opsional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option8')
                .setDescription('Pilihan kedelapan (opsional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option9')
                .setDescription('Pilihan kesembilan (opsional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option10')
                .setDescription('Pilihan kesepuluh (opsional)')
                .setRequired(false))
        .addBooleanOption(option =>
            option.setName('anonymous')
                .setDescription('Polling anonim (default: false)')
                .setRequired(false)),

    async execute(interaction) {
        const deferSuccess = await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });
        if (!deferSuccess) {
            logger.warn(`Poll interaction defer failed`, {
                userId: interaction.user.id,
                guildId: interaction.guildId,
                commandName: 'poll'
            });
            return;
        }

        const question = interaction.options.getString('question');
        const isAnonymous = interaction.options.getBoolean('anonymous') || false;

        const options = [];
        for (let i = 1; i <= MAX_OPTIONS; i++) {
            const option = interaction.options.getString(`option${i}`);
            if (option) options.push(option);
        }

        if (options.length < 2) {
            throw new PacilBotError(
                'Insufficient options',
                ErrorTypes.USER_INPUT,
                'Polling memerlukan minimal 2 pilihan opsi.'
            );
        }

        if (!botHasPermission(interaction.channel, [PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AddReactions])) {
            throw new PacilBotError(
                'Missing permissions',
                ErrorTypes.PERMISSION,
                'Bot membutuhkan izin **Kirim Pesan**, **Sematkan Tautan**, dan **Beri Reaksi** di channel ini.'
            );
        }

        let description = `**${question}**\n\n`;
        options.forEach((option, index) => {
            description += `${EMOJIS[index]} ${option}\n`;
        });

        if (isAnonymous) {
            description += '\n*Polling ini bersifat anonim untuk menjaga privasi pendapat warga.*';
        } else {
            description += '\n*Klik reaksi emoji di bawah untuk memberikan suaramu!*';
        }

        const embed = buildPacilEmbed({
            title: isAnonymous ? 'Polling Anonim Mahasiswa' : 'Polling Mahasiswa Fasilkom UI',
            icon: '📊',
            tone: 'gold',
            description,
        });

        const message = await interaction.channel.send({ embeds: [embed] });

        for (let i = 0; i < options.length; i++) {
            await message.react(EMOJIS[i]).catch((err) => {
                logger.debug(`Failed to add reaction ${EMOJIS[i]} to poll:`, err?.message);
            });
            await new Promise(resolve => setTimeout(resolve, 300));
        }

        await InteractionHelper.safeEditReply(interaction, {
            content: `Polling berhasil dipublikasikan di ${interaction.channel.toString()}!`,
        });
    },
};