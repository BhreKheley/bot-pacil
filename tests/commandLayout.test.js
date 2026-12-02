import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Collection, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { loadCommands } from '../src/handlers/loaders/commandLoader.js';
import { buildComposite } from '../src/utils/compositeCommand.js';
import { translateLegacyCommandKey } from '../src/config/commands/legacyCommandNames.js';
import { migrateLegacyPolicyKeys } from '../src/services/commandPolicyLogic.js';
import { buildCommandRegistry, isCommandEnabledInConfig } from '../src/services/commandAccessService.js';
import { resolveCommandAlias, resolveSubcommandAlias } from '../src/config/commands/commandAliases.js';
import { getPrefixRestriction } from '../src/config/commands/prefixRestrictions.js';
import { resolvePrefixAccessKey } from '../src/utils/messageAdapter.js';

const client = { commands: new Collection() };
await loadCommands(client);

const EXPECTED = ['acara', 'booster', 'circle', 'kelola', 'level', 'menfess', 'mod', 'musik', 'pacil', 'pacilsetup', 'tiket', 'ultah', 'umumkan', 'verify'];

function payloadSize(json) {
  let total = 0;
  const loc = (map) => Object.values(map ?? {}).reduce((sum, value) => sum + String(value).length, 0);
  const walk = (node) => {
    total += (node.name ?? '').length + (node.description ?? '').length + loc(node.name_localizations) + loc(node.description_localizations);
    for (const choice of node.choices ?? []) total += String(choice.name).length + String(choice.value).length;
    for (const child of node.options ?? []) walk(child);
  };
  walk(json);
  return total;
}

test('hanya 14 command yang terdaftar', () => {
  assert.deepEqual([...client.commands.keys()].sort(), EXPECTED);
});

test('semua command memenuhi batas Discord', () => {
  const NAME = /^[-_\p{L}\p{N}]{1,32}$/u;
  for (const command of client.commands.values()) {
    const json = command.data.toJSON();
    assert.ok(payloadSize(json) <= 8000, `/${json.name} terlalu besar`);
    const walk = (node, depth) => {
      assert.match(node.name, NAME, `nama "${node.name}"`);
      assert.equal(node.name, node.name.toLowerCase(), `nama "${node.name}" harus huruf kecil`);
      if (depth > 0 || node.description) assert.ok(node.description.length >= 1 && node.description.length <= 100, `deskripsi "${node.name}"`);
      assert.ok((node.options ?? []).length <= 25, `"${node.name}" punya lebih dari 25 opsi`);
      const names = (node.options ?? []).map((o) => o.name);
      assert.equal(new Set(names).size, names.length, `opsi ganda di "${node.name}"`);
      for (const child of node.options ?? []) if (child.type <= 2) walk(child, depth + 1);
    };
    walk(json, 0);
  }
});

function fakeInteraction({ group = null, sub, permissions = () => true }) {
  const calls = [];
  const interaction = {
    commandName: 'uji',
    memberPermissions: { has: permissions },
    options: {
      getSubcommandGroup: () => group,
      getSubcommand: () => sub,
      getString: (name) => `nilai-${name}`,
    },
    reply: async (payload) => { calls.push(['reply', payload]); },
  };
  return { interaction, calls };
}

function fakeModule(name, { subs = [], permission = null, category = 'Uji' } = {}) {
  const data = new SlashCommandBuilder().setName(name).setDescription(`modul ${name}`);
  if (permission !== null) data.setDefaultMemberPermissions(permission);
  for (const sub of subs) data.addSubcommand((s) => s.setName(sub).setDescription(`sub ${sub}`));
  const seen = [];
  return {
    seen,
    module: {
      data,
      category,
      async execute(interaction) {
        seen.push({ sub: interaction.options.getSubcommand(), group: interaction.options.getSubcommandGroup(false), option: interaction.options.getString('x') });
      },
    },
  };
}

test('group meneruskan nama subcommand asli ke modul', async () => {
  const ticket = fakeModule('ticket', { subs: ['setup', 'claim'] });
  const composite = buildComposite({ name: 'kelola', description: 'uji', entries: [{ kind: 'group', name: 'tiket', module: ticket.module, only: ['setup'] }] });
  const { interaction } = fakeInteraction({ group: 'tiket', sub: 'setup' });
  await composite.execute(interaction);
  assert.deepEqual(ticket.seen, [{ sub: 'setup', group: null, option: 'nilai-x' }]);
});

test('subcommand yang diganti nama memakai nama aslinya di modul', async () => {
  const report = fakeModule('report', { subs: ['file', 'setchannel'] });
  const composite = buildComposite({ name: 'pacil', description: 'uji', entries: [{ kind: 'sub', name: 'lapor', module: report.module, from: 'file' }] });
  await composite.execute(fakeInteraction({ sub: 'lapor' }).interaction);
  assert.equal(report.seen[0].sub, 'file');
  const json = composite.data.toJSON();
  assert.deepEqual(json.options.map((o) => o.name), ['lapor']);
});

test('izin asli modul tetap dicek', async () => {
  const roles = fakeModule('reactroles', { subs: ['setup'], permission: PermissionFlagsBits.Administrator });
  const composite = buildComposite({ name: 'kelola', description: 'uji', entries: [{ kind: 'group', name: 'reaksi', module: roles.module }] });
  const onlyManageGuild = (flag) => flag === PermissionFlagsBits.ManageGuild;
  const { interaction, calls } = fakeInteraction({ group: 'reaksi', sub: 'setup', permissions: onlyManageGuild });
  await composite.execute(interaction);
  assert.equal(roles.seen.length, 0);
  assert.match(calls[0][1].content, /tidak memiliki izin/);
});

test('kategori mengikuti modul asal', () => {
  const kelola = client.commands.get('kelola');
  assert.equal(kelola.resolveCategory(fakeInteraction({ group: 'tiket', sub: 'setup' }).interaction), 'Ticket');
  assert.equal(kelola.resolveCategory(fakeInteraction({ group: 'reaksi', sub: 'setup' }).interaction), 'Reaction_roles');
  const pacil = client.commands.get('pacil');
  assert.equal(pacil.resolveCategory(fakeInteraction({ sub: 'lapor' }).interaction), 'Utility');
});

test('registry menempatkan subcommand gabungan di kategori modul asal', () => {
  const registry = buildCommandRegistry(client);
  const names = (key) => registry.get(key)?.commands.map((c) => c.name) ?? [];
  assert.ok(names('ticket').includes('kelola tiket setup'));
  assert.ok(names('ticket').includes('tiket claim'));
  assert.ok(names('leveling').includes('level rank'));
  assert.ok(names('utility').includes('pacil lapor'));
});

test('menonaktifkan group mematikan subcommand di dalamnya', () => {
  const config = { disabledCommands: { 'kelola tiket': true } };
  assert.equal(isCommandEnabledInConfig(config, 'kelola tiket setup', 'Ticket'), false);
  assert.equal(isCommandEnabledInConfig(config, 'kelola level setup', 'Leveling'), true);
});

test('command yang dinonaktifkan dengan nama lama tetap nonaktif', () => {
  const config = { disabledCommands: { ticket: true, rank: true } };
  assert.equal(isCommandEnabledInConfig(config, 'kelola tiket setup', 'Ticket'), false);
  assert.equal(isCommandEnabledInConfig(config, 'level rank', 'Leveling'), false);
  assert.equal(isCommandEnabledInConfig(config, 'level top', 'Leveling'), true);
});

test('/kelola command tidak bisa dinonaktifkan agar pengurus tidak terkunci', () => {
  const config = { disabledCommands: { kelola: true, 'kelola command': true } };
  assert.equal(isCommandEnabledInConfig(config, 'kelola command dashboard', 'Core'), true);
});

test('kunci command lama diterjemahkan ke kunci baru', () => {
  const cases = {
    'ticket setup': 'kelola tiket setup',
    'ticket claim': 'tiket claim',
    ticket: 'kelola tiket',
    'confession send': 'menfess kirim',
    'confession configure': 'kelola menfess configure',
    'report file': 'pacil lapor',
    rank: 'level rank',
    leaderboard: 'level top',
    'level setup': 'kelola level setup',
    'music play': 'musik play',
    ban: 'mod ban',
  };
  for (const [from, to] of Object.entries(cases)) assert.equal(translateLegacyCommandKey(from), to, from);
  for (const key of ['level', 'level rank', 'kelola tiket', 'pacil lapor', 'mod ban']) {
    assert.equal(translateLegacyCommandKey(key), null, `${key} sudah kunci baru`);
  }
});

test('kebijakan izin lama ikut pindah', () => {
  const policy = { allowedRoles: ['r'], allowedChannels: [], cooldownSeconds: 0 };
  assert.deepEqual(Object.keys(migrateLegacyPolicyKeys({ 'ticket setup': policy, rank: policy })).sort(), ['kelola tiket setup', 'level rank']);
});

test('setiap kunci lama menunjuk ke command yang benar-benar ada', () => {
  const valid = new Set();
  for (const command of client.commands.values()) {
    const json = command.data.toJSON();
    valid.add(json.name);
    for (const option of json.options ?? []) {
      if (option.type === 1) valid.add(`${json.name} ${option.name}`);
      if (option.type === 2) {
        valid.add(`${json.name} ${option.name}`);
        for (const sub of option.options ?? []) valid.add(`${json.name} ${option.name} ${sub.name}`);
      }
    }
  }
  const legacy = ['ticket', 'ticket setup', 'ticket claim', 'verification', 'logging', 'reactroles', 'serverstats', 'jointocreate',
    'sticky', 'commands', 'confession', 'confession send', 'giveaway', 'birthday', 'birthday setchannel', 'report', 'report setchannel',
    'circle panel', 'staff', 'staff panel', 'customrole', 'customrole panel', 'boosthall', 'boosthall test', 'apply', 'help', 'status',
    'info', 'welcome', 'guide', 'wipedata', 'rank', 'leaderboard', 'music', 'play', 'poll', 'countdown', 'embedbuilder',
    'level setup', 'confession lookup', 'ban', 'timeout remove', 'warn list'];
  for (const key of legacy) {
    const next = translateLegacyCommandKey(key);
    assert.ok(valid.has(next), `${key} -> ${next} tidak ada`);
  }
});

test('alias prefix menunjuk ke command dan subcommand baru', () => {
  assert.equal(resolveCommandAlias('rank'), 'level rank');
  assert.equal(resolveCommandAlias('lb'), 'level top');
  assert.equal(resolveCommandAlias('bday'), 'ultah');
  for (const alias of ['rank', 'lb', 'bday', 'help', 'music', 'ver']) {
    const [name] = resolveCommandAlias(alias).split(' ');
    assert.ok(client.commands.has(name), `alias ${alias} -> /${name}`);
  }
  assert.equal(resolvePrefixAccessKey(client.commands.get('level').data, ['rank']), 'level rank');
});

test('group dan formulir di /pacil tidak bisa dipanggil lewat prefix', () => {
  const pacil = client.commands.get('pacil');
  for (const sub of ['info', 'daftar', 'bantuan', 'hapus-data', 'lapor']) {
    assert.equal(getPrefixRestriction(pacil, [sub], resolveSubcommandAlias).blocked, true, sub);
  }
  assert.equal(getPrefixRestriction(pacil, ['status'], resolveSubcommandAlias).blocked, false);
});
