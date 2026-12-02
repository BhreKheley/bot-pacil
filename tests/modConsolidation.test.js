import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { PermissionFlagsBits } from 'discord.js';
import modCommand, { MOD_SUBCOMMAND_PERMISSIONS, missingModPermission } from '../src/commands/Moderation/mod.js';
import confessionCommand from '../src/commands/Community/confession.js';
import { resolveCommandAlias } from '../src/config/commands/commandAliases.js';
import { SLASH_ONLY_COMMANDS } from '../src/config/commands/prefixRestrictions.js';
import { migrateLegacyPolicyKeys, findPolicy } from '../src/services/commandPolicyLogic.js';
import { getPolicies } from '../src/services/commandPolicyService.js';

const subNames = (command) => command.data.toJSON().options.filter((o) => o.type === 1).map((o) => o.name);

test('/mod memuat semua tindakan moderasi, termasuk untimeout dan menfess', () => {
  assert.deepEqual(
    subNames(modCommand).sort(),
    ['ban', 'cases', 'kick', 'lock', 'menfess', 'purge', 'timeout', 'unban', 'untimeout', 'warn', 'warnings'],
  );
  assert.equal(typeof modCommand.autocomplete, 'function');
});

test('setiap subcommand /mod punya izin minimum', () => {
  for (const name of subNames(modCommand)) {
    assert.ok(MOD_SUBCOMMAND_PERMISSIONS[name], `izin untuk ${name}`);
  }
});

test('moderator tanpa Ban Members tidak bisa ban lewat /mod', () => {
  const onlyModerate = { has: (flag) => flag === PermissionFlagsBits.ModerateMembers };
  assert.match(missingModPermission('ban', onlyModerate), /Ban Members/);
  assert.match(missingModPermission('unban', onlyModerate), /Ban Members/);
  assert.match(missingModPermission('kick', onlyModerate), /Kick Members/);
  assert.match(missingModPermission('menfess', onlyModerate), /Manage Server/);
  assert.equal(missingModPermission('timeout', onlyModerate), null);
  assert.equal(missingModPermission('warn', onlyModerate), null);
});

test('admin lolos semua subcommand', () => {
  const admin = { has: () => true };
  for (const name of subNames(modCommand)) assert.equal(missingModPermission(name, admin), null);
});

test('command moderasi lepas sudah dihapus', () => {
  for (const name of ['ban', 'kick', 'purge', 'timeout', 'unban', 'warn']) {
    assert.equal(existsSync(new URL(`../src/commands/Moderation/${name}.js`, import.meta.url)), false, name);
  }
});

test('/confession tidak lagi punya lookup', () => {
  assert.ok(!subNames(confessionCommand).includes('lookup'));
});

test('alias prefix moderasi dihapus dan /mod hanya slash', () => {
  for (const alias of ['ban', 'kick', 'mute', 'warn', 'clear', 'purge']) {
    assert.equal(resolveCommandAlias(alias), alias, `alias ${alias} tidak lagi dipetakan`);
  }
  assert.ok(SLASH_ONLY_COMMANDS.has('mod'));
});

test('kebijakan berkunci lama pindah ke /mod', () => {
  const policy = { allowedRoles: ['r1'], allowedChannels: [], cooldownSeconds: 0 };
  const migrated = migrateLegacyPolicyKeys({ ban: policy, 'confession lookup': policy, 'timeout remove': policy });
  assert.deepEqual(Object.keys(migrated).sort(), ['mod ban', 'mod menfess', 'mod untimeout']);
  assert.equal(findPolicy(migrated, 'mod ban').key, 'mod ban');
});

test('kebijakan baru tidak ditimpa kebijakan lama', () => {
  const oldPolicy = { allowedRoles: ['old'], allowedChannels: [], cooldownSeconds: 0 };
  const newPolicy = { allowedRoles: ['new'], allowedChannels: [], cooldownSeconds: 0 };
  const migrated = migrateLegacyPolicyKeys({ kick: oldPolicy, 'mod kick': newPolicy });
  assert.deepEqual(migrated, { 'mod kick': newPolicy });
});

test('tanpa kunci lama, objek kebijakan tidak berubah', () => {
  const policies = { 'mod ban': { allowedRoles: ['r'], allowedChannels: [], cooldownSeconds: 0 } };
  assert.equal(migrateLegacyPolicyKeys(policies), policies);
  assert.deepEqual(getPolicies({}), {});
});
