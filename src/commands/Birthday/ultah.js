// /ultah: fitur ulang tahun untuk member. Channel pengumuman diatur di /kelola ultah.
import { buildComposite } from '../../utils/compositeCommand.js';
import birthday from './birthday.js';

export default buildComposite({
  name: 'ultah',
  description: 'Simpan dan lihat ulang tahun warga Pacil',
  category: 'Birthday',
  entries: [
    { kind: 'flatten', module: birthday, category: 'Birthday', only: ['set', 'info', 'list', 'remove', 'next'] },
  ],
});
