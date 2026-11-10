import test from 'node:test';
import assert from 'node:assert/strict';
import { renderLevelingSubPanel } from '../src/ui/panels/levelingSubPanel.js';
import { handleLevelingConfigAction } from '../src/services/levelingConfigActions.js';
import { renderConfessionSubPanel } from '../src/ui/panels/confessionSubPanel.js';
import { handleConfessionConfigAction } from '../src/services/confessionConfigActions.js';
import { renderJtcSubPanel } from '../src/ui/panels/jtcSubPanel.js';
import { handleJtcConfigAction } from '../src/services/jtcConfigActions.js';
import { renderServerStatsSubPanel } from '../src/ui/panels/serverStatsSubPanel.js';
import { handleServerStatsConfigAction } from '../src/services/serverStatsConfigActions.js';
import countdownButtonHandler from '../src/handlers/countdownButtons.js';
import { activeCountdowns } from '../src/commands/Tools/countdown.js';
import {
  renderBirthdayGuideCard,
  renderModGuideCard,
  renderServerStatsGuideCard,
} from '../src/utils/imageGenerator.js';
import { assertValidPng } from './mocks/index.js';

test('Subpanels and Features Overhaul Test Suite', async (t) => {
  const mockGuild = {
    id: 'mock-subpanel-guild',
    name: 'Fasilkom UI Community',
    memberCount: 150,
    channels: {
      cache: new Map([
        ['ch-lvl', { id: 'ch-lvl', name: 'level-announcements', toString: () => '<#ch-lvl>' }],
        ['ch-confess', { id: 'ch-confess', name: 'menfess-pacil', toString: () => '<#ch-confess>' }],
        ['ch-jtc', { id: 'ch-jtc', name: 'Buat Kamar Pacil', toString: () => '<#ch-jtc>' }],
      ]),
      create: async (opts) => ({ id: `ch-${Date.now()}`, name: opts.name, toString: () => `<#${opts.name}>` }),
    },
    roles: {
      everyone: { id: 'role-everyone' },
      cache: new Map([
        ['role-mod', { id: 'role-mod', name: 'Moderator', toString: () => '<@&role-mod>' }],
      ]),
    },
    members: {
      fetch: async () => new Map(),
      cache: new Map([
        ['u1', { user: { bot: false } }],
        ['u2', { user: { bot: true } }],
      ]),
    },
  };

  const dbStore = new Map();
  const mockClient = {
    db: {
      get: async (k) => dbStore.get(k) || null,
      set: async (k, v) => dbStore.set(k, v),
      delete: async (k) => dbStore.delete(k),
    },
  };

  await t.test('renderLevelingSubPanel renders clean Makara embed and components', async () => {
    const rendered = await renderLevelingSubPanel(mockClient, mockGuild);
    assert.ok(rendered.embeds?.length > 0);
    assert.ok(rendered.components?.length >= 3);
    assert.match(rendered.embeds[0].data.title, /Leveling/i);
  });

  await t.test('handleLevelingConfigAction toggles and updates leveling settings', async () => {
    let updatedPayload = null;
    const fakeInteraction = {
      customId: 'setup:leveling:toggle',
      guildId: mockGuild.id,
      guild: mockGuild,
      update: async (payload) => { updatedPayload = payload; },
    };

    await handleLevelingConfigAction(fakeInteraction, mockClient);
    assert.ok(updatedPayload);

    // Rate update
    fakeInteraction.customId = 'setup:leveling:rate';
    fakeInteraction.values = ['1.5'];
    await handleLevelingConfigAction(fakeInteraction, mockClient);
    assert.ok(updatedPayload);
  });

  await t.test('renderConfessionSubPanel renders clean fields and interactive menus', async () => {
    const rendered = await renderConfessionSubPanel(mockClient, mockGuild);
    assert.ok(rendered.embeds?.length > 0);
    assert.ok(rendered.components?.length >= 4);
    assert.match(rendered.embeds[0].data.title, /Confession/i);
  });

  await t.test('handleConfessionConfigAction toggles enabled and approval mode', async () => {
    let updatedPayload = null;
    const fakeInteraction = {
      customId: 'setup:confess:toggle',
      guildId: mockGuild.id,
      guild: mockGuild,
      update: async (payload) => { updatedPayload = payload; },
    };

    await handleConfessionConfigAction(fakeInteraction, mockClient);
    assert.ok(updatedPayload);

    fakeInteraction.customId = 'setup:confess:toggle_approval';
    await handleConfessionConfigAction(fakeInteraction, mockClient);
    assert.ok(updatedPayload);
  });

  await t.test('renderJtcSubPanel renders trigger channel and category controls', async () => {
    const rendered = await renderJtcSubPanel(mockClient, mockGuild);
    assert.ok(rendered.embeds?.length > 0);
    assert.ok(rendered.components?.length >= 4);
    assert.match(rendered.embeds[0].data.title, /Join to Create/i);
  });

  await t.test('handleJtcConfigAction updates limit and toggles JTC', async () => {
    let updatedPayload = null;
    const fakeInteraction = {
      customId: 'setup:jtc:limit',
      values: ['4'],
      guildId: mockGuild.id,
      guild: mockGuild,
      update: async (payload) => { updatedPayload = payload; },
    };

    await handleJtcConfigAction(fakeInteraction, mockClient);
    assert.ok(updatedPayload);

    fakeInteraction.customId = 'setup:jtc:toggle';
    await handleJtcConfigAction(fakeInteraction, mockClient);
    assert.ok(updatedPayload);
  });

  await t.test('renderServerStatsSubPanel renders live population stats and counters', async () => {
    const rendered = await renderServerStatsSubPanel(mockClient, mockGuild);
    assert.ok(rendered.embeds?.length > 0);
    assert.ok(rendered.components?.length >= 2);
    assert.match(rendered.embeds[0].data.title, /Server Stats/i);
  });

  await t.test('handleServerStatsConfigAction creates new counter channel', async () => {
    let updatedPayload = null;
    const fakeInteraction = {
      customId: 'setup:stats:add_counter',
      values: ['members'],
      guildId: mockGuild.id,
      guild: mockGuild,
      update: async (payload) => { updatedPayload = payload; },
    };

    await handleServerStatsConfigAction(fakeInteraction, mockClient);
    assert.ok(updatedPayload);
  });

  await t.test('countdownButtonHandler pauses, resumes, and cancels active countdown', async () => {
    const countdownId = 'test-cd-123';
    let editPayload = null;
    let replyPayload = null;

    const mockMessage = {
      embeds: [{ data: { title: 'Test Countdown' } }],
      edit: async (p) => { editPayload = p; },
    };

    activeCountdowns.set(countdownId, {
      message: mockMessage,
      ownerId: 'u-owner',
      endTime: Date.now() + 60000,
      remainingTime: 60000,
      isPaused: false,
      title: 'Ujian Lab Proglan',
      lastUpdate: Date.now(),
      interval: setInterval(() => {}, 10000),
    });

    const fakeInteraction = {
      customId: `countdown:pause:${countdownId}`,
      user: { id: 'u-owner' },
      member: { permissions: { has: () => true } },
      reply: async (p) => { replyPayload = p; },
    };

    // Pause
    await countdownButtonHandler(fakeInteraction, mockClient, ['pause', countdownId]);
    assert.ok(replyPayload);
    assert.match(replyPayload.content, /dijeda/i);

    // Resume
    await countdownButtonHandler(fakeInteraction, mockClient, ['pause', countdownId]);
    assert.ok(replyPayload);
    assert.match(replyPayload.content, /dilanjutkan/i);

    // Cancel
    fakeInteraction.customId = `countdown:cancel:${countdownId}`;
    await countdownButtonHandler(fakeInteraction, mockClient, ['cancel', countdownId]);
    assert.ok(replyPayload);
    assert.match(replyPayload.content, /dibatalkan/i);
    assert.equal(activeCountdowns.has(countdownId), false);
  });

  await t.test('Canvas Guide Cards generate valid PNGs above 30,000 bytes', async () => {
    const bdayBuffer = await renderBirthdayGuideCard({ guildName: 'FASILKOM UI' });
    assertValidPng(bdayBuffer, 30000);

    const modBuffer = await renderModGuideCard({ guildName: 'FASILKOM UI' });
    assertValidPng(modBuffer, 30000);

    const statsBuffer = await renderServerStatsGuideCard({ guildName: 'FASILKOM UI' });
    assertValidPng(statsBuffer, 30000);
  });
});
