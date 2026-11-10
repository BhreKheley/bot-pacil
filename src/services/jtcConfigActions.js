import { AttachmentBuilder } from 'discord.js';
import { getJoinToCreateConfig, saveJoinToCreateConfig } from '../utils/database.js';
import { renderJtcSubPanel } from '../ui/panels/jtcSubPanel.js';
import { getCachedGuideCard, renderVoiceGuideCard } from '../utils/imageGenerator.js';
import { pacilEmbed, PACIL_COLORS } from '../ui/pacil.js';
import { logger } from '../utils/logger.js';

export async function handleJtcConfigAction(interaction, client) {
  const customId = interaction.customId;
  const guildId = interaction.guildId;
  let notice = null;

  try {
    const config = await getJoinToCreateConfig(client, guildId);

    if (customId === 'setup:jtc:trigger_channel') {
      const channelId = interaction.values?.[0] || null;
      config.triggerChannels = channelId ? [channelId] : [];
      config.creatorChannels = config.triggerChannels;
      if (channelId) config.enabled = true;
      await saveJoinToCreateConfig(client, guildId, config);
      notice = channelId
        ? `✅ Channel pemicu Master VC diatur ke <#${channelId}>.`
        : '⚪ Channel pemicu Master VC dikosongkan.';
    } else if (customId === 'setup:jtc:category') {
      const categoryId = interaction.values?.[0] || null;
      config.categoryId = categoryId;
      await saveJoinToCreateConfig(client, guildId, config);
      notice = categoryId
        ? `✅ Kategori tempat ruang sementara dibuat diatur ke <#${categoryId}>.`
        : '⚪ Kategori ruang sementara dikembalikan ke kategori induk.';
    } else if (customId === 'setup:jtc:limit') {
      const limit = parseInt(interaction.values?.[0] || '0', 10);
      config.userLimit = limit;
      config.defaultLimit = limit;
      await saveJoinToCreateConfig(client, guildId, config);
      notice = limit === 0
        ? '♾️ Batas default anggota diatur ke **Tak Terbatas**.'
        : `👥 Batas default anggota diatur ke **${limit} orang**.`;
    } else if (customId === 'setup:jtc:toggle') {
      const isEnabled = !Boolean(config.enabled);
      config.enabled = isEnabled;
      await saveJoinToCreateConfig(client, guildId, config);
      notice = isEnabled
        ? '🟢 Sistem Join to Create berhasil **diaktifkan**.'
        : '⚪ Sistem Join to Create telah **dinonaktifkan**.';
    } else if (customId === 'setup:jtc:send_card') {
      const cardBuffer = await getCachedGuideCard('voice-guide-card', renderVoiceGuideCard, {
        channelName: 'Ruang Nugas Warga',
        ownerName: interaction.member?.displayName || interaction.user.username,
      });
      const files = [new AttachmentBuilder(cardBuffer, { name: 'voice-guide.png' })];

      const embed = pacilEmbed()
        .setColor(PACIL_COLORS.gold)
        .setTitle('Panduan Ruang Suara Mandiri — Fasilkom UI')
        .setDescription(
          'Butuh ruang ngobrol, koordinasi tugas kelompok, atau warroom koding bersama teman?\n\n' +
          '• **Cara Menggunakan:** Masuk ke channel voice **[+] Buat Kamar**.\n' +
          '• **Ruang Privat:** Bot akan membuatkan channel voice baru dan memindahkanmu secara otomatis.\n' +
          '• **Kontrol Penuh:** Gunakan panel kontrol di chat ruang suaramu untuk mengunci kamar, mengatur kuota, atau mengubah nama ruang.\n' +
          '• **Pembersihan Otomatis:** Saat seluruh anggota keluar dari ruang, channel akan dihapus secara otomatis.'
        )
        .setImage('attachment://voice-guide.png');

      await interaction.channel.send({
        embeds: [embed],
        files,
      });

      notice = '🖼️ Banner panduan ruang suara mandiri berhasil dipasang di channel ini!';
    }

    const updated = await renderJtcSubPanel(client, interaction.guild, { notice });
    return await interaction.update(updated);
  } catch (err) {
    logger.error('Failed to handle JTC config action:', err);
    return await interaction.update(await renderJtcSubPanel(client, interaction.guild, {
      notice: `❌ Terjadi kendala: ${err?.message || 'Gagal menyimpan pengaturan JTC'}`
    }));
  }
}
