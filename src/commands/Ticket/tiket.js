// /tiket: tindakan staff di dalam channel tiket. Pengaturan tiket ada di /kelola tiket.
import { PermissionFlagsBits } from 'discord.js';
import { buildComposite } from '../../utils/compositeCommand.js';
import ticket from './ticket.js';

export default buildComposite({
  name: 'tiket',
  description: 'Tindakan staff di channel tiket',
  category: 'Ticket',
  defaultPermissions: PermissionFlagsBits.ManageChannels,
  entries: [
    { kind: 'flatten', module: ticket, category: 'Ticket', only: ['claim', 'close', 'priority'] },
  ],
});
