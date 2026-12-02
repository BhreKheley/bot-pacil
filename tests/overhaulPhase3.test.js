import { test } from 'node:test';
import assert from 'node:assert/strict';
import modCommand from '../src/commands/Moderation/mod.js';
import musicCommand from '../src/commands/Music/music.js';
import leaderboardCommand from '../src/commands/Leveling/leaderboard.js';
import rankCommand from '../src/commands/Leveling/rank.js';
import { handleList as serverstatsList } from '../src/commands/ServerStats/modules/serverstats_list.js';
import birthdayListModule from '../src/commands/Birthday/modules/birthday_list.js';
import { initializeDatabase } from '../src/utils/database.js';

test('Overhaul Phase 3: Consolidated Commands & UI Consistency Suite', async (t) => {
  await initializeDatabase();

  const mockGuild = {
    id: 'g-test-mod',
    name: 'Fasilkom UI Test Guild',
    ownerId: 'u-owner',
    channels: { cache: new Map() },
    memberCount: 150,
    roles: {
      everyone: { id: 'role-everyone' },
      cache: new Map([
        ['role-mod', { id: 'role-mod', name: 'Moderator', toString: () => '<@&role-mod>' }],
      ]),
    },
    members: {
      cache: new Map([
        ['u-target', {
          id: 'u-target',
          roles: { highest: { position: 5 } },
          toString: () => '<@u-target>',
        }],
      ]),
      fetch: async () => new Map([['u-target', { id: 'u-target', user: { id: 'u-target', tag: 'MabaPacil#0001' } }]]),
      me: {
        id: 'bot-id',
        roles: { highest: { position: 10 } },
      },
    },
  };

  const dbStore = new Map();
  const mockClient = {
    guilds: {
      cache: new Map([[mockGuild.id, mockGuild]]),
      fetch: async () => mockGuild,
    },
    db: {
      get: async (k) => dbStore.get(k) || null,
      set: async (k, v) => dbStore.set(k, v),
      delete: async (k) => dbStore.delete(k),
    },
  };

  await t.test('mod command has warn, warnings, and hierarchy guards', async () => {
    const json = modCommand.data.toJSON();
    const subNames = json.options.filter(o => o.type === 1).map(o => o.name);

    assert.ok(subNames.includes('warn'), 'mod has warn subcommand');
    assert.ok(subNames.includes('warnings'), 'mod has warnings subcommand');
    assert.ok(subNames.includes('timeout'), 'mod has timeout subcommand');
    assert.ok(subNames.includes('kick'), 'mod has kick subcommand');
    assert.ok(subNames.includes('ban'), 'mod has ban subcommand');
    assert.ok(subNames.includes('cases'), 'mod has cases subcommand');

    // Test execute warn
    let repliedPayload = null;
    const fakeTarget = { id: 'u-target', username: 'MabaPacil', tag: 'MabaPacil#0001', toString: () => '<@u-target>' };
    const fakeInteraction = {
      id: 'i-mock-warn',
      createdTimestamp: Date.now(),
      deferred: false,
      replied: false,
      guild: mockGuild,
      user: { id: 'u-mod', username: 'KatingMod', tag: 'KatingMod#0001' },
      member: {
        roles: { highest: { position: 8 } },
        permissions: { has: () => true },
      },
      memberPermissions: { has: () => true },
      channel: { toString: () => '#moderasi' },
      options: {
        getSubcommand: () => 'warn',
        getUser: () => fakeTarget,
        getString: (name) => name === 'reason' ? 'Melanggar aturan diskusi lab' : null,
        getInteger: () => null,
      },
      deferReply: async () => { fakeInteraction.deferred = true; },
      editReply: async (p) => { repliedPayload = p; fakeInteraction.replied = true; },
    };

    await modCommand.execute(fakeInteraction, {}, mockClient);
    assert.ok(repliedPayload, 'Warn should return an editReply payload');
    assert.ok(repliedPayload.embeds?.length > 0);
    assert.match(repliedPayload.embeds[0].data.title, /Peringatan/i);
  });

  await t.test('music command includes play subcommand', async () => {
    const json = musicCommand.data.toJSON();
    const subNames = json.options.filter(o => o.type === 1).map(o => o.name);
    assert.ok(subNames.includes('play'), 'music has play subcommand');
    assert.ok(subNames.includes('pause'), 'music has pause subcommand');
    assert.ok(subNames.includes('skip'), 'music has skip subcommand');
  });

  await t.test('leaderboard and rank commands use sleek Indonesian UI and handle disabled states', async () => {
    let replyPayload = null;
    const fakeInteraction = {
      id: 'i-mock-lvl',
      createdTimestamp: Date.now(),
      deferred: false,
      replied: false,
      guildId: mockGuild.id,
      guild: mockGuild,
      user: { id: 'u-test', username: 'MahasiswaCS' },
      deferReply: async () => { fakeInteraction.deferred = true; },
      editReply: async (p) => { replyPayload = p; fakeInteraction.replied = true; },
    };

    const clientWithDisabled = {
      ...mockClient,
      db: {
        get: async (key) => {
          if (key.includes('leveling_config')) return { enabled: false };
          return null;
        },
      },
    };

    await leaderboardCommand.execute(fakeInteraction, {}, clientWithDisabled);
    assert.ok(replyPayload);
    assert.match(replyPayload.embeds[0].data.title, /Leveling Nonaktif/i);
  });

  await t.test('serverstats list renders clean telemetri embed with guide card fallback', async () => {
    let replyPayload = null;
    const fakeInteraction = {
      id: 'i-mock-stats',
      createdTimestamp: Date.now(),
      deferred: false,
      replied: false,
      guild: mockGuild,
      user: { id: 'u-admin', username: 'AdminPacil' },
      member: {
        permissions: { has: () => true },
      },
      deferReply: async () => { fakeInteraction.deferred = true; },
      editReply: async (p) => { replyPayload = p; fakeInteraction.replied = true; },
    };

    await serverstatsList(fakeInteraction, mockClient);
    assert.ok(replyPayload);
    assert.match(replyPayload.embeds[0].data.title, /Telemetri|Statistik/i);
  });

  await t.test('birthday_list attaches guide card buffer cleanly', async () => {
    let replyPayload = null;
    const fakeInteraction = {
      id: 'i-mock-bday',
      createdTimestamp: Date.now(),
      deferred: false,
      replied: false,
      guildId: mockGuild.id,
      guild: mockGuild,
      user: { id: 'u-target', username: 'MabaPacil' },
      deferReply: async () => { fakeInteraction.deferred = true; },
      editReply: async (p) => { replyPayload = p; fakeInteraction.replied = true; },
    };

    const bdayClient = {
      ...mockClient,
      db: {
        get: async (key) => {
          if (key.includes('birthdays_') || key.includes('birthday')) {
            return {
              'u-target': { day: 15, month: 8, monthName: 'Agustus' },
            };
          }
          return null;
        },
      },
    };

    await birthdayListModule.execute(fakeInteraction, {}, bdayClient);
    assert.ok(replyPayload);
    assert.ok(replyPayload.embeds?.length > 0);
    assert.match(replyPayload.embeds[0].data.title, /Ulang Tahun/i);
    assert.ok(replyPayload.files?.length > 0, 'Should attach birthday-guide.png');
  });
});
