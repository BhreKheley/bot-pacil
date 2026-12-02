// /umumkan: buat pengumuman berdesain (editor embed).
import { PermissionFlagsBits } from 'discord.js';
import { buildComposite } from '../../utils/compositeCommand.js';
import embedbuilder from './embedbuilder.js';

export default buildComposite({
  name: 'umumkan',
  description: 'Buat pengumuman berdesain Pacil',
  category: 'Tools',
  defaultPermissions: PermissionFlagsBits.ManageMessages,
  entries: [
    { kind: 'sub', name: 'buat', description: 'Buka editor pengumuman', module: embedbuilder, category: 'Tools' },
  ],
});
