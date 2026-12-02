// /acara: polling dan hitung mundur. Giveaway dikelola pengurus lewat /kelola giveaway.
import { buildComposite } from '../../utils/compositeCommand.js';
import poll from './poll.js';
import countdown from './countdown.js';

export default buildComposite({
  name: 'acara',
  description: 'Polling dan hitung mundur acara',
  category: 'Tools',
  entries: [
    { kind: 'sub', name: 'polling', description: 'Buat polling', module: poll, category: 'Tools' },
    { kind: 'sub', name: 'hitung-mundur', description: 'Pasang hitung mundur', module: countdown, category: 'Tools' },
  ],
});
