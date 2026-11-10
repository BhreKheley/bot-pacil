import { ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } from 'discord.js';
import { patchGuildConfig } from './config/guildConfig.js';
import { getConfessionConfig } from './confessionService.js';
import { renderConfessionSubPanel } from '../ui/panels/confessionSubPanel.js';
import { getCachedGuideCard, renderConfessionGuideCard } from '../utils/imageGenerator.js';
import { pacilEmbed, PACIL_COLORS } from '../ui/pacil.js';
import { logger } from '../utils/logger.js';

export async function handleConfessionConfigAction(interaction, client) {
  const customId = interaction.customId;
  const guildId = interaction.guildId;
  let notice = null;

  try {
    const currentConfig = await getConfessionConfig(client, guildId);

    if (customId === 'setup:confess:public_channel') {
      const channelId = interaction.values?.[0] || null;
      await patchGuildConfig(client, guildId, {
        confession: { ...currentConfig, channelId },
      });
      notice = channelId
        ? `✅ Channel publik menfess diatur ke <#${channelId}>.`
        : '⚪ Channel publik menfess dikosongkan.';
    } else if (customId === 'setup:confess:review_channel') {
      const reviewChannelId = interaction.values?.[0] || null;
      await patchGuildConfig(client, guildId, {
        confession: { ...currentConfig, reviewChannelId },
      });
      notice = reviewChannelId
        ? `✅ Channel antrean review moderator diatur ke <#${reviewChannelId}>.`
        : '⚪ Channel antrean review dikosongkan.';
    } else if (customId === 'setup:confess:mod_role') {
      const moderatorRoleId = interaction.values?.[0] || null;
      await patchGuildConfig(client, guildId, {
        confession: { ...currentConfig, moderatorRoleId },
      });
      notice = moderatorRoleId
        ? `✅ Role reviewer menfess diatur ke <@&${moderatorRoleId}>.`
        : '⚪ Role reviewer dikembalikan ke default seluruh moderator.';
    } else if (customId === 'setup:confess:toggle') {
      const isEnabled = !Boolean(currentConfig.enabled);
      await patchGuildConfig(client, guildId, {
        confession: { ...currentConfig, enabled: isEnabled },
      });
      notice = isEnabled
        ? '🟢 Fitur Menfess Warga Pacil berhasil **diaktifkan**.'
        : '⚪ Fitur Menfess Warga Pacil telah **dinonaktifkan**.';
    } else if (customId === 'setup:confess:toggle_approval') {
      const req = !Boolean(currentConfig.requireApproval);
      await patchGuildConfig(client, guildId, {
        confession: { ...currentConfig, requireApproval: req },
      });
      notice = req
        ? '🛡️ Mode publikasi diubah ke **Perlu Persetujuan Moderator**.'
        : '⚡ Mode publikasi diubah ke **Langsung Tayang (Instan)**.';
    } else if (customId === 'setup:confess:deploy_panel') {
      const targetChannel = currentConfig.channelId
        ? interaction.guild.channels.cache.get(currentConfig.channelId) || interaction.channel
        : interaction.channel;

      const cardBuffer = await getCachedGuideCard('confession-guide-card', renderConfessionGuideCard);
      const files = [new AttachmentBuilder(cardBuffer, { name: 'confession-guide.png' })];

      const embed = pacilEmbed()
        .setColor(PACIL_COLORS.gold)
        .setTitle('Portal Menfess & Curhat Anonim Warga Pacil')
        .setDescription(
          'Punya cerita seru seputar kuliah, pesan untuk gebetan seangkatan, atau keluh kesah tugas lab?\n' +
          'Kirimkan suaramu secara anonim tanpa ragu! Identitasmu 100% terjaga dan aman.\n\n' +
          '• **Klik tombol di bawah** untuk membuka formulir menfess terstruktur.\n' +
          '• Tetap patuhi tata tertib & kode etik mahasiswa Fasilkom UI.'
        )
        .setImage('attachment://confession-guide.png');

      const sendBtn = new ButtonBuilder()
        .setCustomId('confession:open')
        .setLabel('Kirim Menfess Anonim')
        .setStyle(ButtonStyle.Primary)
        .setEmoji('💌');

      const row = new ActionRowBuilder().addComponents(sendBtn);

      await targetChannel.send({
        embeds: [embed],
        components: [row],
        files,
      });

      notice = `💌 Panel kirim menfess berhasil dipasang di channel ${targetChannel.toString()}!`;
    }

    const updated = await renderConfessionSubPanel(client, interaction.guild, { notice });
    return await interaction.update(updated);
  } catch (err) {
    logger.error('Failed to handle confession config action:', err);
    return await interaction.update(await renderConfessionSubPanel(client, interaction.guild, {
      notice: `❌ Terjadi kendala: ${err?.message || 'Gagal menyimpan konfigurasi'}`
    }));
  }
}
