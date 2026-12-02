// /level: kartu rank dan papan peringkat. Pengaturan leveling ada di /kelola level.
import { buildComposite } from '../../utils/compositeCommand.js';
import rank from './rank.js';
import leaderboard from './leaderboard.js';

export default buildComposite({
  name: 'level',
  description: 'Lihat level dan peringkat keaktifan',
  category: 'Leveling',
  entries: [
    { kind: 'sub', name: 'rank', description: 'Lihat kartu rank kamu atau member lain', module: rank, category: 'Leveling' },
    { kind: 'sub', name: 'top', description: 'Papan peringkat member paling aktif', module: leaderboard, category: 'Leveling' },
  ],
});
