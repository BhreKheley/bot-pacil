import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAngkatanRoleName,
  getAngkatanName,
  legacyAngkatanRoleName,
} from '../src/config/angkatan.js';
import { assignStudentRoles } from '../src/services/ssoUiService.js';

test('nama angkatan dari daftar bawaan', () => {
  assert.equal(getAngkatanName(2024), 'Cosmic');
  assert.equal(getAngkatanName('2026'), 'Zenith');
  assert.equal(formatAngkatanRoleName('2019'), 'Maung 2019');
});

test('tahun tanpa nama memakai role cadangan', () => {
  assert.equal(getAngkatanName(2021), null);
  assert.equal(formatAngkatanRoleName(2021), 'Angkatan 2021');
  assert.equal(legacyAngkatanRoleName(2024), 'Angkatan 2024');
});

test('override per server menang atas daftar bawaan', () => {
  assert.equal(formatAngkatanRoleName(2021, { 2021: 'Contoh' }), 'Contoh 2021');
  assert.equal(formatAngkatanRoleName(2024, { '2024': ' Baru ' }), 'Baru 2024');
});

test('input tidak valid menghasilkan null', () => {
  assert.equal(formatAngkatanRoleName('XX'), null);
  assert.equal(getAngkatanName(undefined), null);
});

function fakeGuild(existingRoleNames) {
  const roles = existingRoleNames.map((name, i) => ({ id: `r${i}`, name, position: 1 }));
  const created = [];
  const cache = {
    find: (fn) => roles.find(fn),
    get: (id) => roles.find((r) => r.id === id),
    has: (id) => roles.some((r) => r.id === id),
  };
  const botMember = {
    permissions: { has: () => true },
    roles: { highest: { position: 99 } },
  };
  return {
    created,
    guild: {
      id: 'g1',
      name: 'Test',
      ownerId: 'owner',
      members: { me: botMember, fetchMe: async () => botMember },
      roles: {
        cache,
        create: async ({ name }) => {
          const role = { id: `new${created.length}`, name, position: 1 };
          roles.push(role);
          created.push(name);
          return role;
        },
      },
    },
  };
}

function fakeMember(failIds = []) {
  const added = [];
  return {
    added,
    member: {
      id: 'u1',
      roles: {
        highest: { position: 0 },
        add: async (id) => {
          if (failIds.includes(id)) throw new Error('Missing Permissions');
          added.push(id);
        },
        remove: async () => {},
      },
      setNickname: async () => {},
    },
  };
}

const student = { angkatan: '2024', prodi: 'Ilmu Komputer', formattedNickname: 'Tes' };

test('role lama "Angkatan 2024" dipakai ulang, tidak dibuat role baru', async () => {
  const { guild, created } = fakeGuild(['Warga Pacil', 'Ilmu Komputer', 'Angkatan 2024']);
  const { member } = fakeMember();
  const result = await assignStudentRoles(guild, member, student, { autoNickname: false });
  assert.ok(result.rolesAdded.includes('Angkatan 2024'));
  assert.deepEqual(created, []);
});

test('server baru mendapat role bernama angkatan', async () => {
  const { guild, created } = fakeGuild(['Warga Pacil', 'Ilmu Komputer']);
  const { member } = fakeMember();
  const result = await assignStudentRoles(guild, member, student, { autoNickname: false });
  assert.ok(created.includes('Cosmic 2024'));
  assert.ok(result.rolesAdded.includes('Cosmic 2024'));
});

test('role angkatan yang gagal ditambahkan tidak dilaporkan', async () => {
  const { guild } = fakeGuild(['Warga Pacil', 'Ilmu Komputer', 'Cosmic 2024']);
  const { member } = fakeMember(['r2']);
  const result = await assignStudentRoles(guild, member, student, { autoNickname: false });
  assert.ok(!result.rolesAdded.includes('Cosmic 2024'));
});
