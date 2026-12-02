// /booster: fasilitas untuk Server Booster.
import { buildComposite } from '../../utils/compositeCommand.js';
import customrole from './customrole.js';
import boosthall from './boosthall.js';

export default buildComposite({
  name: 'booster',
  description: 'Fasilitas untuk Server Booster',
  category: 'Community',
  entries: [
    { kind: 'sub', name: 'role', description: 'Lihat custom role booster milikmu', module: customrole, category: 'Community', from: 'info' },
    { kind: 'sub', name: 'hall', description: 'Lihat Boost Hall server', module: boosthall, category: 'Community', from: 'view' },
  ],
});
