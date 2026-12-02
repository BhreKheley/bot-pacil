/**
 * Command Aliases Configuration
 * Maps shortened command names to their full command names
 */

export const commandAliases = {

    // Nilai boleh berisi subcommand ("level rank"); messageCreate memecahnya.
    'help': 'pacil bantuan',
    'h': 'pacil bantuan',

    // Moderasi hanya lewat slash command /mod (lihat docs/ARSITEKTUR.md, Fase 1).

    'rank': 'level rank',
    'lvl': 'level rank',
    'xp': 'level rank',
    'leaderboard': 'level top',
    'lb': 'level top',
    'top': 'level top',

    // Info member/server ada di subcommand group /pacil info, yang hanya bisa lewat slash.

    'bd': 'ultah',
    'bday': 'ultah',
    'b': 'ultah',
    'birthday': 'ultah',

    'music': 'musik',
    'm': 'musik',

    'ver': 'verify',

};

export const subcommandAliases = {
    'l': 'list',
    'ls': 'list',
    's': 'set',
    'i': 'info',
    'r': 'remove',
    'rm': 'remove',
    'del': 'remove',
    'n': 'next',
    'sc': 'setchannel',

    'a': 'add',
    'c': 'complete',
    'done': 'complete',
    'd': 'complete',

    'start': 'create',
    'stop': 'end',
    'roll': 'reroll',

    'add': 'add',
    'remove': 'remove',
    'list': 'list',
};

/**
 * Resolve a command alias to its full command name
 * @param {string} commandName - The command name (could be an alias)
 * @returns {string} - The full command name, or the original if not an alias
 */
export function resolveCommandAlias(commandName) {
    const normalized = commandName.toLowerCase();
    return commandAliases[normalized] || commandName;
}

/**
 * Resolve a subcommand alias to its full subcommand name
 * @param {string} subcommandName - The subcommand name (could be an alias)
 * @returns {string} - The full subcommand name, or the original if not an alias
 */
export function resolveSubcommandAlias(subcommandName) {
    const normalized = subcommandName.toLowerCase();
    return subcommandAliases[normalized] || subcommandName;
}
