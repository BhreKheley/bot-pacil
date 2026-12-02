// Menyusun satu slash command dari beberapa modul command lama tanpa mengubah logika modulnya.
// Dipakai untuk merapikan 33 command lama menjadi 14 command (docs/ARSITEKTUR.md, Fase 2 dan 3).
//
// Jenis entri:
//   { kind: 'group',   name, module, only? }       subcommand milik modul menjadi satu subcommand group
//   { kind: 'flatten', module, only? }             subcommand milik modul dipasang langsung di command ini
//   { kind: 'sub',     name, module, from? }       satu subcommand; `from` = nama subcommand asli di modul
//                                                  (kosong bila modul tidak punya subcommand)
// Setiap entri boleh punya `category`: nama folder modul asal, sama seperti yang dipakai loader.
//
// Setiap entri tetap memakai izin bawaan modul aslinya (default_member_permissions) yang dicek
// ulang saat dijalankan, dan kategori modul aslinya untuk fitur aktif/nonaktif per kategori.

import { SlashCommandBuilder, MessageFlags } from 'discord.js';

const SUBCOMMAND = 1;
const SUBCOMMAND_GROUP = 2;

const ADD_OPTION = {
  3: 'addStringOption', 4: 'addIntegerOption', 5: 'addBooleanOption', 6: 'addUserOption',
  7: 'addChannelOption', 8: 'addRoleOption', 9: 'addMentionableOption', 10: 'addNumberOption', 11: 'addAttachmentOption',
};

function applyOption(target, opt) {
  const method = ADD_OPTION[opt.type];
  if (!method) throw new Error(`Tipe opsi ${opt.type} (${opt.name}) tidak didukung compositeCommand`);
  target[method]((o) => {
    o.setName(opt.name).setDescription(opt.description).setRequired(Boolean(opt.required));
    if (opt.description_localizations) o.setDescriptionLocalizations(opt.description_localizations);
    if (opt.choices?.length) o.addChoices(...opt.choices.map(({ name, value }) => ({ name, value })));
    if (opt.channel_types?.length) o.addChannelTypes(...opt.channel_types);
    if (opt.min_value !== undefined) o.setMinValue(opt.min_value);
    if (opt.max_value !== undefined) o.setMaxValue(opt.max_value);
    if (opt.min_length !== undefined) o.setMinLength(opt.min_length);
    if (opt.max_length !== undefined) o.setMaxLength(opt.max_length);
    if (opt.autocomplete) o.setAutocomplete(true);
    return o;
  });
}

function fillSubcommand(sub, name, description, options = []) {
  sub.setName(name).setDescription(description);
  for (const opt of options) applyOption(sub, opt);
  return sub;
}

const moduleJson = (mod) => mod.data.toJSON();
const moduleSubs = (mod) => (moduleJson(mod).options ?? []).filter((o) => o.type === SUBCOMMAND);

function pickSubs(mod, only) {
  const subs = moduleSubs(mod);
  if (!only) return subs;
  return only.map((name) => {
    const found = subs.find((s) => s.name === name);
    if (!found) throw new Error(`Subcommand "${name}" tidak ada di modul /${moduleJson(mod).name}`);
    return found;
  });
}

/** Izin bawaan modul (bigint) atau null bila modul terbuka untuk semua. */
export function modulePermission(mod) {
  const raw = moduleJson(mod).default_member_permissions;
  return raw === undefined || raw === null ? null : BigInt(raw);
}

/**
 * Bungkus interaction agar modul melihat nama subcommand aslinya.
 * Hanya `options.getSubcommand` dan `options.getSubcommandGroup` yang diubah.
 */
export function withSubcommandNames(interaction, { subcommand, group = null }) {
  const options = new Proxy(interaction.options, {
    get(target, prop) {
      if (prop === 'getSubcommand') return () => subcommand;
      if (prop === 'getSubcommandGroup') return () => group;
      const value = Reflect.get(target, prop, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  return new Proxy(interaction, {
    get(target, prop) {
      if (prop === 'options') return options;
      const value = Reflect.get(target, prop, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

export function buildComposite({ name, description, category, defaultPermissions = null, entries }) {
  const data = new SlashCommandBuilder().setName(name).setDescription(description).setDMPermission(false);
  if (defaultPermissions !== null) data.setDefaultMemberPermissions(defaultPermissions);

  // Kunci rute: "<group>" untuk group, "<sub>" untuk subcommand langsung.
  const routes = new Map();
  const legacy = new Map();
  const categoryOf = (entry) => entry.category ?? entry.module.category ?? category;

  for (const entry of entries) {
    const { module: mod } = entry;
    const origin = moduleJson(mod).name;
    if (entry.kind === 'group') {
      const subs = pickSubs(mod, entry.only);
      data.addSubcommandGroup((group) => {
        group.setName(entry.name).setDescription(entry.description ?? moduleJson(mod).description);
        for (const sub of subs) group.addSubcommand((s) => fillSubcommand(s, sub.name, sub.description, sub.options));
        return group;
      });
      routes.set(entry.name, { entry, origin, isGroup: true });
      legacy.set(entry.name, origin);
    } else if (entry.kind === 'flatten') {
      for (const sub of pickSubs(mod, entry.only)) {
        data.addSubcommand((s) => fillSubcommand(s, sub.name, sub.description, sub.options));
        routes.set(sub.name, { entry, origin, from: sub.name });
        legacy.set(sub.name, `${origin} ${sub.name}`);
      }
    } else if (entry.kind === 'sub') {
      const json = moduleJson(mod);
      const source = entry.from ? moduleSubs(mod).find((s) => s.name === entry.from) : json;
      if (!source) throw new Error(`Subcommand "${entry.from}" tidak ada di modul /${origin}`);
      if (!entry.from && json.options?.some((o) => o.type <= SUBCOMMAND_GROUP)) {
        throw new Error(`Modul /${origin} punya subcommand; isi "from" untuk entri "${entry.name}"`);
      }
      data.addSubcommand((s) => fillSubcommand(s, entry.name, entry.description ?? source.description, source.options));
      routes.set(entry.name, { entry, origin, from: entry.from ?? null });
      legacy.set(entry.name, entry.from ? `${origin} ${entry.from}` : origin);
    } else {
      throw new Error(`Jenis entri tidak dikenal: ${entry.kind}`);
    }
  }

  function resolveRoute(interaction) {
    const group = interaction.options.getSubcommandGroup(false);
    const sub = interaction.options.getSubcommand(false);
    return group ? routes.get(group) : routes.get(sub);
  }

  /** Interaction yang diteruskan ke modul, dengan nama subcommand yang dikenal modul itu. */
  function forwardInteraction(interaction, route) {
    if (route.isGroup) {
      return withSubcommandNames(interaction, { subcommand: interaction.options.getSubcommand(), group: null });
    }
    return withSubcommandNames(interaction, { subcommand: route.from, group: null });
  }

  return {
    data,
    category,
    composite: true,
    /** Kategori modul asal untuk interaction ini (dipakai cek fitur aktif per kategori). */
    resolveCategory(interaction) {
      const route = resolveRoute(interaction);
      return route ? categoryOf(route.entry) : category;
    },
    /** Kategori per opsi top-level, dipakai registry aktif/nonaktif command. */
    optionCategories: new Map([...routes].map(([key, route]) => [key, categoryOf(route.entry)])),
    /** Nama command lama per opsi top-level, mis. "ticket" atau "report file". */
    legacyNames: legacy,
    async execute(interaction, ...rest) {
      const route = resolveRoute(interaction);
      if (!route) {
        return interaction.reply({ content: '❌ Subcommand tidak dikenal.', flags: MessageFlags.Ephemeral });
      }
      const required = modulePermission(route.entry.module);
      if (required !== null && !interaction.memberPermissions?.has(required)) {
        return interaction.reply({
          content: '❌ Kamu tidak memiliki izin untuk menjalankan perintah ini.',
          flags: MessageFlags.Ephemeral,
        });
      }
      return route.entry.module.execute(forwardInteraction(interaction, route), ...rest);
    },
    async autocomplete(interaction, client) {
      const route = resolveRoute(interaction);
      if (typeof route?.entry.module.autocomplete !== 'function') return undefined;
      return route.entry.module.autocomplete(forwardInteraction(interaction, route), client);
    },
  };
}
