// /circle: ruang privat kelompok. Panel Circle dipasang lewat /kelola circle.
import { buildComposite } from '../../utils/compositeCommand.js';
import circle from './circle.js';

export default buildComposite({
  name: 'circle',
  description: 'Kelola Circle (ruang privat kelompok tugas atau tongkrongan)',
  category: 'Community',
  entries: [
    { kind: 'flatten', module: circle, category: 'Community', only: ['request', 'add', 'remove', 'leave', 'delete', 'info'] },
  ],
});
