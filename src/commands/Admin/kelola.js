// /kelola: semua pengaturan fitur dan tindakan pengurus dalam satu command.
// Panel interaktif tetap ada di /pacilsetup; /kelola untuk pengurus yang lebih suka mengetik.
import { PermissionFlagsBits } from 'discord.js';
import { buildComposite } from '../../utils/compositeCommand.js';
import ticket from '../Ticket/ticket.js';
import verification from '../Verification/verification.js';
import level from '../Leveling/level.js';
import logging from '../Logging/logging.js';
import reactroles from '../Reaction_roles/reactroles.js';
import serverstats from '../ServerStats/serverstats.js';
import jointocreate from '../JoinToCreate/jointocreate.js';
import sticky from '../Community/sticky.js';
import commands from '../Core/commands.js';
import confession from '../Community/confession.js';
import giveaway from '../Giveaway/giveaway.js';
import birthday from '../Birthday/birthday.js';
import report from '../Utility/report.js';
import circle from '../Community/circle.js';
import staff from '../Community/staff.js';
import customrole from '../Community/customrole.js';
import boosthall from '../Community/boosthall.js';

export default buildComposite({
  name: 'kelola',
  description: 'Pengaturan fitur dan tindakan pengurus server',
  category: 'Admin',
  defaultPermissions: PermissionFlagsBits.ManageGuild,
  entries: [
    { kind: 'group', name: 'tiket', description: 'Atur sistem tiket', module: ticket, category: 'Ticket', only: ['setup', 'deploy', 'dashboard'] },
    { kind: 'group', name: 'verifikasi', description: 'Atur verifikasi SSO UI', module: verification, category: 'Verification' },
    { kind: 'group', name: 'level', description: 'Atur leveling dan XP member', module: level, category: 'Leveling' },
    { kind: 'group', name: 'logging', description: 'Atur log aktivitas server', module: logging, category: 'Logging' },
    { kind: 'group', name: 'reaksi', description: 'Atur reaction role', module: reactroles, category: 'Reaction_roles' },
    { kind: 'group', name: 'statistik', description: 'Atur channel statistik server', module: serverstats, category: 'ServerStats' },
    { kind: 'group', name: 'voice', description: 'Atur Join to Create', module: jointocreate, category: 'JoinToCreate' },
    { kind: 'group', name: 'sticky', description: 'Atur sticky message', module: sticky, category: 'Community' },
    { kind: 'group', name: 'command', description: 'Aktifkan atau nonaktifkan command', module: commands, category: 'Core' },
    { kind: 'group', name: 'menfess', description: 'Atur menfess', module: confession, category: 'Community', only: ['panel', 'configure', 'status', 'disable'] },
    { kind: 'group', name: 'giveaway', description: 'Kelola giveaway', module: giveaway, category: 'Giveaway' },
    { kind: 'group', name: 'ultah', description: 'Atur pengumuman ulang tahun', module: birthday, category: 'Birthday', only: ['setchannel'] },
    { kind: 'group', name: 'lapor', description: 'Atur channel laporan member', module: report, category: 'Utility', only: ['setchannel'] },
    { kind: 'group', name: 'circle', description: 'Pasang panel Circle', module: circle, category: 'Community', only: ['panel'] },
    { kind: 'group', name: 'staff', description: 'Pasang panel daftar staff', module: staff, category: 'Community', only: ['panel'] },
    { kind: 'group', name: 'customrole', description: 'Pasang panel custom role booster', module: customrole, category: 'Community', only: ['panel'] },
    { kind: 'group', name: 'boosthall', description: 'Uji pengumuman Boost Hall', module: boosthall, category: 'Community', only: ['test'] },
  ],
});
