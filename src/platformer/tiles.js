// Every piece a level can hold, by the character that stands for it (see world.js for the layers).
// The game (model.js) and the level editor (KonamiAdmin.js) both read this list, and the
// update_cms_content tool in lib/mcp/catalog.js describes it: keep the three in step.
export const TILE_GROUPS = [
    { key: 'groupBasics', tiles: ['P', 'F', 'K', '.'] },
    { key: 'groupBlocks', tiles: ['#', '%', 'X', 'O', 'M'] },
    { key: 'groupTerrain', tiles: ['=', 'H', 'V', 'B', 'S', '^'] },
    { key: 'groupEnemies', tiles: ['E', 'W', 'R', 'Z'] },
    { key: 'groupRewards', tiles: ['C', 'G', '1', '2', '3'] },
    { key: 'groupAbilities', tiles: ['4', '5', '6'] }
];

// What the world is made of.
// strength: blast damage it takes to break. loose: drops when the block under it goes.
export const MATERIALS = {
    '#': { strength: 2, dust: '#94a3b8' },              // stone: cracks first
    '%': { strength: 1, dust: '#a8794f', loose: true }, // earth
    X: { strength: 1, dust: '#d6a15c', loose: true },   // crate
    O: { strength: 1, dust: '#f97316', loose: true },   // barrel: explodes
    M: { strength: Infinity, dust: '#cbd5e1' }          // steel: never breaks, and holds things up
};
export const isSolid = (char) => char !== undefined && char in MATERIALS;

// Things that can be buried in the ground
export const BURIABLE = 'CG123456';

// Per-level settings
export const SCENERIES = ['meadow', 'dusk', 'night', 'cavern', 'snow', 'ember'];
export const CHASES = ['off', 'slow', 'fast'];

export const ENEMY_KINDS = { E: 'walker', W: 'flyer', R: 'charger', Z: 'spiky' };
export const POWER_KINDS = { 1: 'shield', 2: 'magnet', 3: 'rush' };
export const ABILITY_KINDS = { 4: 'bomb', 5: 'spear', 6: 'drill' };
