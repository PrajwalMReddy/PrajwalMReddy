// Every piece a level can hold, by the character that stands for it in the level's grid.
// The game (model.js) and the level editor (KonamiAdmin.js) both read this list, and the
// update_cms_content tool in lib/mcp/catalog.js describes it: keep the three in step.
export const TILE_GROUPS = [
    { key: 'groupBasics', tiles: ['P', '#', 'F', 'K', '.'] },
    { key: 'groupTerrain', tiles: ['=', 'H', 'V', 'B', 'S', 'X', '^'] },
    { key: 'groupEnemies', tiles: ['E', 'W', 'R', 'Z'] },
    { key: 'groupRewards', tiles: ['C', 'G', '1', '2', '3'] }
];

// Per-level settings
export const SCENERIES = ['meadow', 'dusk', 'night', 'cavern', 'snow', 'ember'];
export const CHASES = ['off', 'slow', 'fast'];

export const ENEMY_KINDS = { E: 'walker', W: 'flyer', R: 'charger', Z: 'spiky' };
export const POWER_KINDS = { 1: 'shield', 2: 'magnet', 3: 'rush' };

export const isSolid = (char) => char === '#' || char === 'X';
