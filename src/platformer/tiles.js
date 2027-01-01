// Every piece a level can hold, by the character that stands for it (see world.js for the layers).
// The game (model.js) and the level editor (KonamiAdmin.js) both read this list, and the
// update_cms_content tool in lib/mcp/catalog.js describes it: keep the three in step.
export const TILE_GROUPS = [
    { key: 'groupBasics', tiles: ['P', 'F', 'K', 'A'] },
    { key: 'groupObjectives', tiles: ['&', '*', 'Y', '@', 'g'] },
    { key: 'groupBlocks', tiles: ['#', '%', 'X', 'O', 'M'] },
    { key: 'groupTerrain', tiles: ['=', 'H', 'V', 'B', 'L', '~', 'S', 'a', '^', '>', '<'] },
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
    X: { strength: 1, loose: true },   // chest
    O: { strength: 1, loose: true },   // oil pot: explodes
    M: { strength: Infinity },         // black stone: never breaks, and holds things up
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
export const SCENERIES = ['dawn', 'morning', 'noon', 'afternoon', 'sunset', 'dusk', 'night', 'midnight']; // the hour
export const PLACES = ['kadamba', 'village', 'ellora', 'manyakheta'];
/** What levels saved before there were hours called them. */
const OLD_SCENERIES = { meadow: 'morning', cavern: 'midnight', snow: 'dawn', ember: 'sunset' };
/** The hour and place of a level, or those that come next in turn if it names none. */
export const hourOf = (level, index) => {
    const name = OLD_SCENERIES[level.scenery] || level.scenery;
    return SCENERIES.includes(name) ? name : SCENERIES[index % SCENERIES.length];
};
export const placeOf = (level, index) => (PLACES.includes(level.place) ? level.place : PLACES[index % PLACES.length]);
export const CHASES = ['off', 'slow', 'fast'];
export const START_BOMBS = 3; // unless the level says otherwise
export const MAX_BOMBS = 9;

export const ENEMY_KINDS = { E: 'walker', W: 'flyer', R: 'charger', Z: 'spiky' };
/** Stone mouths that shoot arrows, and which way. */
export const MOUTHS = { '>': 1, '<': -1 };
export const POWER_KINDS = { 1: 'shield', 2: 'magnet', 3: 'rush' };
export const ABILITY_KINDS = { 4: 'bomb', 5: 'spear', 6: 'drill' };
