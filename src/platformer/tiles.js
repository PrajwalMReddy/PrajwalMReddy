// Every piece a level can hold, by the character that stands for it (see world.js for the layers).
// The game (model.js) and the level editor (KonamiAdmin.js) both read this list, and the
// update_cms_content tool in lib/mcp/catalog.js describes it: keep the three in step.
export const TILE_GROUPS = [
    { key: 'groupBasics', tiles: ['P', 'F', 'K', 'A'] },
    { key: 'groupObjectives', tiles: ['&', '*', 'Y'] },
    { key: 'groupBlocks', tiles: ['#', '%', 'X', 'O', 'M'] },
    { key: 'groupTerrain', tiles: ['=', 'H', 'V', 'B', 'L', 'S', '^'] },
    { key: 'groupPuzzles', tiles: ['Q', 'T', 'I', 'D', 'd', 'U', 'J', 'N', 'n'] },
    { key: 'groupEnemies', tiles: ['E', 'W', 'R', 'Z'] },
    { key: 'groupRewards', tiles: ['C', '1', '2', '3'] },
    { key: 'groupAbilities', tiles: ['4', '5', '6'] }
];

// What the world is made of.
// strength: blast damage it takes to break. loose: drops when the block under it goes.
export const MATERIALS = {
    '#': { strength: 2 },             // stone: cracks first
    '%': { strength: 1, loose: true }, // earth
    X: { strength: 1, loose: true },   // crate
    O: { strength: 1, loose: true },   // barrel: explodes
    M: { strength: Infinity },         // steel: never breaks, and holds things up
    // Gates (GATES), solid while they are shut
    D: { strength: Infinity },
    d: { strength: Infinity },
    N: { strength: Infinity },
    n: { strength: Infinity }
};
// What works what: mechanisms.js
export const GATES = {
    D: { color: 'red', reverse: false },
    d: { color: 'red', reverse: true },
    N: { color: 'blue', reverse: false },
    n: { color: 'blue', reverse: true }
};
export const PLATES = { T: 'red', U: 'blue' };
export const LEVERS = { I: 'red', J: 'blue' };

export const isSolid = (char) => char !== undefined && char in MATERIALS;

// Things that can be buried in the ground
export const BURIABLE = 'C123456';

// Per-level settings
export const SCENERIES = ['meadow', 'dusk', 'night', 'cavern', 'snow', 'ember'];
export const CHASES = ['off', 'slow', 'fast'];
export const START_BOMBS = 3; // unless the level says otherwise
export const MAX_BOMBS = 9;

export const ENEMY_KINDS = { E: 'walker', W: 'flyer', R: 'charger', Z: 'spiky' };
export const POWER_KINDS = { 1: 'shield', 2: 'magnet', 3: 'rush' };
export const ABILITY_KINDS = { 4: 'bomb', 5: 'spear', 6: 'drill' };
