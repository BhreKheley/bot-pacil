// /menfess: kirim menfess anonim. Pengaturan ada di /kelola menfess, penelusuran di /mod menfess.
import { buildComposite } from '../../utils/compositeCommand.js';
import confession from './confession.js';

export default buildComposite({
  name: 'menfess',
  description: 'Kirim menfess anonim ke warga Pacil',
  category: 'Community',
  entries: [
    { kind: 'sub', name: 'kirim', description: 'Tulis dan kirim menfess anonim', module: confession, category: 'Community', from: 'send' },
  ],
});
