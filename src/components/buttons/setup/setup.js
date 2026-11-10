// Router tombol dashboard /pacilsetup. customId: setup:back | setup:act:<aksi>
// Nama lama (setupBackMain, setupAction) tetap terdaftar agar panel yang sudah terpasang di server tetap jalan.

import { renderMainDashboard } from '../../../ui/panels/mainDashboard.js';
import { denyIfNoSetupAccess } from '../../../utils/setupGuard.js';
import { handleSetupAction } from '../../../services/setupActions.js';
import { handleModerationButton } from '../../../services/moderationConfigActions.js';
import { handleBoosterButton } from '../../../services/boosterConfigActions.js';
import { handleWelcomeButton } from '../../../services/welcomeConfigActions.js';
import { handleBirthdayButton } from '../../../services/birthdayConfigActions.js';
import { handleVerificationConfigAction } from '../../../services/verificationConfigActions.js';
import { handleTicketConfigAction } from '../../../services/ticketConfigActions.js';
import { handleLevelingConfigAction } from '../../../services/levelingConfigActions.js';
import { handleConfessionConfigAction } from '../../../services/confessionConfigActions.js';
import { handleJtcConfigAction } from '../../../services/jtcConfigActions.js';
import { handleServerStatsConfigAction } from '../../../services/serverStatsConfigActions.js';

async function route(interaction, client, [kind, action, arg]) {
  if (await denyIfNoSetupAccess(interaction)) return;
  if (kind === 'back') return interaction.update(renderMainDashboard(interaction.guild));
  if (kind === 'verif') return handleVerificationConfigAction(interaction, client);
  if (kind === 'ticket') return handleTicketConfigAction(interaction, client);
  if (kind === 'birthday') return handleBirthdayButton(interaction, client, [action]);
  if (kind === 'leveling') return handleLevelingConfigAction(interaction, client);
  if (kind === 'confess') return handleConfessionConfigAction(interaction, client);
  if (kind === 'jtc') return handleJtcConfigAction(interaction, client);
  if (kind === 'stats') return handleServerStatsConfigAction(interaction, client);
  if (kind === 'moderation') return handleModerationButton(interaction, client, [action]);
  if (kind === 'booster') return handleBoosterButton(interaction, client, [action]);
  if (kind === 'welcome') return handleWelcomeButton(interaction, client, [action, arg]);
  if (kind === 'act') return handleSetupAction(interaction, client, action);
}

export default [
  { name: 'setup', execute: route },
  { name: 'setupBackMain', execute: (interaction, client) => route(interaction, client, ['back']) },
  { name: 'setupAction', execute: (interaction, client, [action]) => route(interaction, client, ['act', action]) },
];
