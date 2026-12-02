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

test('registrasi NPM tetap terbaca setelah cache memori dikosongkan (mis. bot restart)', async () => {
  const { initializeDatabase } = await import('../src/utils/database.js');
  await initializeDatabase();
  const { recordNpmRegistration, getNpmRegistration, VERIFIED_NPM_REGISTRY } = await import('../src/services/ssoUiService.js');
  await recordNpmRegistration('guild-npm', '2406123456', 'user-a');
  VERIFIED_NPM_REGISTRY.clear();
  const stored = await getNpmRegistration('guild-npm', '2406123456');
  assert.equal(stored?.userId, 'user-a');
  assert.equal(await getNpmRegistration('guild-lain', '2406123456'), null);
});

test('isian nama angkatan dari panel dibaca per baris', async () => {
  const { parseAngkatanNamesInput, formatAngkatanNamesInput } = await import('../src/config/angkatan.js');
  const { names, errors } = parseAngkatanNamesInput('2021 = Orion\n\n2016: Nama Baru\n2015 =');
  assert.deepEqual(errors, []);
  assert.deepEqual(names, { 2021: 'Orion', 2016: 'Nama Baru' });
  assert.equal(formatAngkatanNamesInput(names), '2016 = Nama Baru\n2021 = Orion');
  assert.equal(parseAngkatanNamesInput('angkatan 2021').errors.length, 1);
  assert.equal(parseAngkatanNamesInput('2021 = <script>').errors.length, 1);
});

test('pengaturan verifikasi dari panel tidak dibuang saat disimpan', async () => {
  const { validateGuildConfigOrThrow } = await import('../src/utils/schemas.js');
  const saved = validateGuildConfigOrThrow({
    verification: { enabled: true, ssoEnabled: false, autoNickname: false, unverifiedRoleId: 'r1', angkatanNames: { 2021: 'Orion' } },
  });
  assert.equal(saved.verification.ssoEnabled, false);
  assert.equal(saved.verification.autoNickname, false);
  assert.equal(saved.verification.unverifiedRoleId, 'r1');
  assert.deepEqual(saved.verification.angkatanNames, { 2021: 'Orion' });
});

test('label angkatan diambil dari role member', async () => {
  const { getMemberAngkatanLabel } = await import('../src/config/angkatan.js');
  const memberWith = (...names) => ({ roles: { cache: new Map(names.map((name, i) => [String(i), { name }])) } });
  assert.equal(getMemberAngkatanLabel(memberWith('Warga Pacil', 'Cosmic 2024')), 'Cosmic 2024');
  assert.equal(getMemberAngkatanLabel(memberWith('Angkatan 2024')), 'Cosmic 2024');
  assert.equal(getMemberAngkatanLabel(memberWith('Angkatan 2021')), 'Angkatan 2021');
  assert.equal(getMemberAngkatanLabel(memberWith('Event 2024', 'Warga Pacil')), null);
  assert.equal(getMemberAngkatanLabel(memberWith('Angkatan 2021'), { 2021: 'Orion' }), 'Orion 2021');
});
