// /pacil: semua fitur informasi dan layanan untuk member dalam satu command.
import { buildComposite } from '../../utils/compositeCommand.js';
import help from './help.js';
import status from './status.js';
import info from '../Utility/info.js';
import report from '../Utility/report.js';
import apply from '../Community/apply.js';
import staff from '../Community/staff.js';
import welcome from '../Community/welcome.js';
import guide from '../Community/guide.js';
import wipedata from '../Utility/wipedata.js';

export default buildComposite({
  name: 'pacil',
  description: 'Bantuan, info, dan layanan Pacil Bot untuk warga Fasilkom UI',
  category: 'Core',
  entries: [
    { kind: 'sub', name: 'bantuan', description: 'Panduan memakai Pacil Bot', module: help, category: 'Core' },
    { kind: 'sub', name: 'status', description: 'Status bot dan command', module: status, category: 'Core' },
    { kind: 'group', name: 'info', description: 'Info member, server, dan avatar', module: info, category: 'Utility' },
    { kind: 'sub', name: 'lapor', description: 'Laporkan member ke moderator', module: report, category: 'Utility', from: 'file' },
    { kind: 'group', name: 'daftar', description: 'Pendaftaran kepanitiaan atau posisi', module: apply, category: 'Community' },
    { kind: 'sub', name: 'staff', description: 'Lihat daftar staff server', module: staff, category: 'Community', from: 'view' },
    { kind: 'sub', name: 'sambutan', description: 'Lihat pesan sambutan server', module: welcome, category: 'Community' },
    { kind: 'sub', name: 'panduan', description: 'Buka panduan interaktif server', module: guide, category: 'Community' },
    { kind: 'sub', name: 'hapus-data', description: 'Hapus data pribadimu dari bot (permanen)', module: wipedata, category: 'Utility' },
  ],
});
