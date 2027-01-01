import { generateStage, INFINITE_ROWS, pickGoal } from './procedural.js';
import { konami } from '../locales/konami.js';
import { getActiveLanguage } from '../locales';
import { ABILITY_KINDS, CHASES, ENEMY_KINDS, LEVERS, MAX_BOMBS, MOUTHS, PLACES, PLATES, POWER_KINDS, SCENERIES, START_BOMBS, hourOf, placeOf } from './tiles.js';
import { GUARDIAN_HITS } from './guardian.js';
import { findHouses } from './houses.js';
import { tieRopes } from './ropes.js';
import { findBuilt, findCaves, findGates, readLevel, splitLayers } from './world.js';

// Rows of a world as high as they come at the least; one may be deeper: gameState.rows
export const VIEW_ROWS = 16;
export let TILE_SIZE = 48;

export const KANNADA_DIGITS = ['೦', '೧', '೨', '೩', '೪', '೫', '೬', '೭', '೮', '೯'];

export const formatNumber = (value, lang = getActiveLanguage()) => {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (lang === 'kn') {
        return str.replace(/[0-9]/g, (digit) => KANNADA_DIGITS[Number(digit)]);
    }
    return str;
};

export function setTileSize(size) {
    TILE_SIZE = size;
}

export const player = {
    x: 60,
    y: 300,
    width: 28,
    height: 34,
    vx: 0,
    vy: 0,
    onGround: false,
    coyoteTime: 0,
    jumpBuffer: 0,
    invulnerableTimer: 0,
    canDoubleJump: true,
    hasDoubleJumped: false,
    facing: 1,
    dashTimer: 0,
    drillTimer: 0,
    dashCooldown: 0,
    canDash: true,
    pounding: false,
    poundBoost: 0,
    squash: 0,
    ride: null,
    rope: null, // the rope in hand (ropes.js)
    mount: null // the elephant underneath (mount.js)
};

export const gameState = {
    state: 'LOADING', // 'LOADING' | 'EMPTY' | 'PLAYING' | 'WIN' | 'GAME_OVER'
    controls: 'arrows', // what the player holds: 'arrows' | 'letters' | 'touch'
    levels: [],
    currentLevelIdx: 0,
    currentLevel: null,
    levelWidth: 40,
    rows: VIEW_ROWS,
    damage: new Map(), // cracked blocks: 'column,row' to the damage taken
    cameraX: 0,
    cameraY: 0,
    viewWidth: 960,
    viewHeight: 640,
    safe: { top: 0, left: 0, right: 0 }, // screen edges under a notch
    lives: 3,
    coinsInLevel: [],
    enemies: [],
    flag: null,
    flags: [],
    spawn: { x: 2, y: 14 },
    platforms: [],
    springs: [],
    spikes: [],
    items: [], // checkpoints and power-ups
    falling: [], // blocks that lost their footing
    fuses: [], // lit barrels
    thrown: [], // bombs, spears, kicked barrels and arrows
    ability: { kind: 'bomb', uses: 3 },
    particles: [],
    // The run: kept from level to level, cleared by resetRun()
    score: 0,
    combo: 0,
    comboTimer: 0,
    runCoins: 0,
    kills: 0,
    power: { shield: false, magnet: 0, rush: 0 },
    best: { levels: 0, infinite: 0, distance: 0 },
    newBest: false,
    isTest: false, // played from the level editor: nothing is saved
    levelFrames: 0,
    wall: null, // { x, delay, max, fell } in tiles: the collapse that chases the player. fell: when each slice of ground went
    hint: null,
    intro: 0, // steps left of the name of the level
    paused: false,
    story: false, // the card that tells the story of the level is open, over a paused game
    welcome: null, // a card for one who comes back: { index, finished, run } (readProgress)
    told: new Set(), // levels whose story has been seen in this run
    reading: 0, // steps left of the words on an inscription
    inscription: null, // the one read last: { en, kn }
    leaves: [], // palm leaves, lamps and the copper plates: what the level asks for (objectives.js)
    lamps: [],
    lampsDone: false,
    load: null,
    captives: [],
    guardian: null, // the great stone lion, and the ripples it stamps out of the ground (guardian.js)
    waves: [],
    ropes: [],
    mouths: [],
    elephants: [],
    info: false, // the info panel (KonamiInfo.js) is open, over a paused game
    shake: 0,
    hitStop: 0,
    endTimer: 0,
    isInfinite: false,
    infiniteStage: 1,
    maxDistance: 0,
    maxStage: 1,
    scenery: SCENERIES[0], // the hour
    place: PLACES[0],
    milestoneBanner: null,
    winTimer: 0,
    gameOverReason: null,
    uiButtons: {
        playInfinite: null,
        replayLevels: null
    },
    hoveredButton: null,
    lang: getActiveLanguage(),
    t: null
};

export function setPlatformerLocale(lang = getActiveLanguage(), t = null) {
    gameState.lang = lang || getActiveLanguage();
    gameState.t = t;
}

export function getPlatformerText(key, params = {}) {
    const lang = gameState.lang || getActiveLanguage();
    let template = '';

    if (typeof gameState.t === 'function') {
        const tVal = gameState.t('platformer.' + key);
        if (tVal && tVal !== 'platformer.' + key) {
            template = tVal;
        } else {
            const rootVal = gameState.t(key);
            if (rootVal && rootVal !== key) {
                template = rootVal;
            }
        }
    }

    if (!template) {
        template = konami[lang]?.platformer?.[key] || key;
    }

    if (typeof template !== 'string') return template;

    return template.replace(/\{(\w+)\}/g, (match, paramKey) => {
        if (paramKey in params) {
            const val = params[paramKey];
            if (typeof val === 'number') {
                return formatNumber(val, lang);
            }
            return String(val);
        }
        return match;
    });
}

/** A text of a level that is kept in both languages. */
export const inLanguage = (text) => text?.[gameState.lang === 'kn' ? 'kn' : 'en']?.trim() || '';
export const levelNameOf = (level) => (gameState.lang === 'kn' && level?.nameKn?.trim()) || level?.name || '';

const BEST_KEY = 'konami_best';

export function loadBest() {
    try {
        Object.assign(gameState.best, JSON.parse(localStorage.getItem(BEST_KEY)) || {});
    } catch (e) {
        // ignore
    }
}

/** Keeps the score if it beats the best one. Safe to call more than once for a run. */
export function finishRun() {
    if (gameState.isTest || gameState.score <= 0) return;
    const { best, score } = gameState;
    const mode = gameState.isInfinite ? 'infinite' : 'levels';
    if (gameState.isInfinite) best.distance = Math.max(best.distance, gameState.maxDistance);
    if (score > best[mode]) {
        best[mode] = score;
        gameState.newBest = true;
    }
    try {
        localStorage.setItem(BEST_KEY, JSON.stringify(best));
    } catch (e) {
        // ignore
    }
}

export function resetRun() {
    Object.assign(gameState, {
        score: 0, combo: 0, comboTimer: 0, runCoins: 0, kills: 0, newBest: false,
        power: { shield: false, magnet: 0, rush: 0 }, ability: { kind: 'bomb', uses: START_BOMBS }
    });
}

// ----- How far the player has come, kept in the browser from one visit to the next -----

const PROGRESS_KEY = 'konami_progress';

/**
 * Keeps the level that begins now, and what the player brings to it. won: the last level is done, so there is
 * none to go on with. Once that has happened, the endless run stays open (finished).
 */
export function saveProgress(won = false) {
    // While the card of one who comes back is open, what is kept is still to be chosen
    if (gameState.isTest || gameState.welcome) return;
    const { score, runCoins, kills, ability, power, currentLevelIdx: index, levels } = gameState;
    try {
        const finished = won || Boolean(JSON.parse(localStorage.getItem(PROGRESS_KEY))?.finished);
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(won ? { finished }
            : { finished, level: levels[index].id, index, run: { score, runCoins, kills, ability, shield: power.shield } }));
    } catch (e) {
        // ignore
    }
}

/** What saveProgress kept, or null if there is nothing to go back to. index: null when the levels are done. */
export function readProgress(levels) {
    try {
        const { finished = false, level, index: was, run = {} } = JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {};
        if (!levels.length) return null;
        // Levels can move, or go, in the editor
        const at = levels.findIndex(({ id }) => id === level);
        const index = at >= 0 ? at : Number.isInteger(was) && was >= 0 ? Math.min(was, levels.length - 1) : null;
        return finished || index > 0 ? { index, finished, run } : null;
    } catch (e) {
        return null;
    }
}

/** Gives back what the player had at the start of the level. After resetRun. */
export function restoreRun({ score, runCoins, kills, ability, shield }) {
    const count = (value) => (Number.isInteger(value) && value > 0 ? value : 0);
    Object.assign(gameState, { score: count(score), runCoins: count(runCoins), kills: count(kills) });
    gameState.power.shield = shield === true;
    if (['bomb', 'spear', 'drill'].includes(ability?.kind)) gameState.ability = { kind: ability.kind, uses: count(ability.uses) };
}

// Where each piece sits in its tile: x, y, width, height, in tiles
const BOXES = {
    coin: [0.25, 0.25, 0.5, 0.5],
    load: [0.15, 0.4, 0.7, 0.6],
    lamp: [0.2, 0, 0.6, 1],
    power: [0.12, 0.12, 0.76, 0.76],
    checkpoint: [0, 0, 1, 1],
    flag: [0, 0, 1, 1],
    spring: [0.1, 0.55, 0.8, 0.45],
    box: [0, 0, 1, 1],
    plate: [0.1, 0.85, 0.8, 0.15],
    lever: [0.2, 0.15, 0.6, 0.85],
    spike: [0, 0.45, 1, 0.55],
    enemy: [0.05, 0.1, 0.9, 0.9],
    fixed: [0, 0, 1, 0.3],
    crumble: [0, 0, 1, 0.3],
    spear: [0, 0.4, 1, 0.16],
    captive: [0.1, 0, 0.8, 1],
    mouth: [0, 0, 1, 1],
    elephant: [-0.4, -0.3, 1.8, 1.3],
    guardian: [-0.8, -1.2, 2.6, 2.2],
    sideways: [-1, 0, 3, 0.35],
    lift: [-1, 0, 3, 0.35]
};

/** Sets an entity's pixel box from its tile, for the current tile size. */
export function placeEntity(e) {
    const [x, y, w, h] = BOXES[e.box];
    e.x = (e.c + x) * TILE_SIZE;
    e.y = (e.r + y) * TILE_SIZE;
    e.width = w * TILE_SIZE;
    e.height = h * TILE_SIZE;
    if (e.box === 'enemy') {
        e.vy = 0;
        e.baseY = e.y;
        e.minX = Math.max(0, (e.c - 2) * TILE_SIZE);
        e.maxX = (e.c + 3) * TILE_SIZE;
    }
    return e;
}

export function addPower(kind, c, r) {
    gameState.items.push(placeEntity({ box: 'power', kind, c, r, age: 0 }));
}

/** Turns a stretch of the things layer into live entities. */
function addEntities(grid, startCol, endCol, stage) {
    const ends = [];
    for (let r = 0; r < grid.length; r++) {
        for (let c = startCol; c < endCol; c++) {
            const char = grid[r][c];
            const add = (list, box, extra) => list.push(placeEntity({ box, c, r, ...extra }));

            if (char === 'C') add(gameState.coinsInLevel, 'coin', { collected: false });
            else if (char === 'K') add(gameState.items, 'checkpoint', { kind: 'checkpoint' });
            else if (char === 'A') add(gameState.items, 'checkpoint', { kind: 'stone', words: gameState.currentLevel.stones?.find((s) => s.c === c && s.r === r) });
            else if (char === '&') add(gameState.leaves, 'power', { taken: false });
            else if (char === '*') add(gameState.lamps, 'lamp', { lit: 0 });
            else if (char === '@') add(gameState.captives, 'captive', { free: false, age: 0 });
            else if (char === 'g') gameState.guardian = placeEntity({ box: 'guardian', c, r, hits: GUARDIAN_HITS, mode: 'asleep', timer: 0, dir: -1, vy: 0 });
            else if (char === 'a') add(gameState.elephants, 'elephant', { vy: 0, dir: 1 });
            else if (char === '~') ends.push({ c, r });
            else if (MOUTHS[char]) add(gameState.mouths, 'mouth', { dir: MOUTHS[char], timer: 60 });
            else if (char === 'Y') {
                const place = () => placeEntity({ box: 'load', c, r });
                gameState.load = { ...place(), held: false, vy: 0, home: () => { const { x, y } = place(); return { x, y }; } };
            } else if (POWER_KINDS[char]) addPower(POWER_KINDS[char], c, r);
            else if (ABILITY_KINDS[char]) addPower(ABILITY_KINDS[char], c, r);
            else if (char === 'S') add(gameState.springs, 'spring', { push: 0 });
            else if (char === '^') add(gameState.spikes, 'spike');
            else if (char === 'Q') add(gameState.boxes, 'box', { vy: 0, dx: 0, dy: 0 });
            else if (char === 'L') gameState.ladders.add(`${c},${r}`);
            else if (PLATES[char]) add(gameState.plates, 'plate', { color: PLATES[char], down: false });
            else if (LEVERS[char]) add(gameState.levers, 'lever', { color: LEVERS[char], on: false, tilt: -1, spin: 0 });
            else if (char === '=') add(gameState.platforms, 'fixed', { dx: 0, dy: 0 });
            else if (char === 'B') add(gameState.platforms, 'crumble', { dx: 0, dy: 0, timer: 0, gone: 0 });
            else if (char === 'H') add(gameState.platforms, 'sideways', { dx: 0, dy: 0 });
            else if (char === 'V') add(gameState.platforms, 'lift', { dx: 0, dy: 0 });
            else if (ENEMY_KINDS[char]) {
                add(gameState.enemies, 'enemy', {
                    kind: ENEMY_KINDS[char],
                    dir: 1,
                    speed: stage <= 1 ? 0.022 : Math.min(0.036, 0.024 + stage * 0.002),
                    isHopper: char === 'E' && stage >= 2 && Math.random() < 0.35,
                    timer: Math.floor(Math.random() * 60),
                    charge: 0
                });
            } else if (char === 'F') {
                add(gameState.flags, 'flag', { stage, triggered: false });
                gameState.flag = gameState.flags[gameState.flags.length - 1];
            } else if (char === 'P') {
                gameState.spawn = { x: c, y: r };
            }
        }
    }
    gameState.ropes.push(...tieRopes(ends));
}

/** The ground gives way in slices this thin, so that it goes evenly: so many to a block, each one dot wide. */
export const SLICES = 16;

/** The size of a block for a window: 16 dots, each a whole number of pixels, about so many rows high and at least 14 wide. */
export const fitTiles = (width, height, rows = 19) => 16 * Math.max(1, Math.min(Math.round(height / (16 * rows)), Math.floor(width / (16 * 14))));

/** As big as he is drawn, and bigger on an elephant. */
export function sizePlayer() {
    player.width = Math.round(TILE_SIZE * (player.mount ? 1.05 : 0.7));
    player.height = Math.round(TILE_SIZE * (player.mount ? 1.9 : 0.94));
}

/** Tells the game how much can be seen of a canvas. tile: a size of its own, for the level editor. */
export function setView(width, height, tile = 0) {
    // A phone on its side would show 19 rows too small to see
    const short = height / ((typeof window !== 'undefined' && window.devicePixelRatio) || 1) < 400;
    tile = tile || fitTiles(width, height, short ? 17 : 19);
    gameState.viewWidth = width;
    gameState.viewHeight = height;
    const oldSize = TILE_SIZE;
    setTileSize(tile);
    sizePlayer();
    return TILE_SIZE / oldSize;
}

/** Keeps the run going when the window changes size. */
export function resizeWorld(width, height) {
    const scale = setView(width, height);
    if (scale === 1) return;
    player.x *= scale;
    player.y *= scale;
    player.vx *= scale;
    player.vy *= scale;
    player.ride = null;
    gameState.cameraX *= scale;
    gameState.cameraY *= scale;
    gameState.particles = [];
    for (const list of [gameState.falling, gameState.thrown]) {
        for (const e of list) for (const k of ['x', 'y', 'width', 'height', 'vx', 'vy']) if (e[k]) e[k] *= scale;
    }
    for (const box of gameState.boxes) for (const k of ['x', 'y', 'width', 'height', 'vy']) box[k] *= scale;
    for (const e of [...gameState.elephants, gameState.guardian]) if (e) for (const k of ['x', 'y', 'width', 'height', 'vy']) e[k] *= scale;
    gameState.waves = [];
    if (gameState.load) for (const k of ['x', 'y', 'width', 'height', 'vy', 'safeX', 'safeY']) gameState.load[k] *= scale;
    const { coinsInLevel, items, springs, spikes, platforms, enemies, flags, plates, levers, leaves, lamps, captives, mouths } = gameState;
    [leaves, lamps, captives, mouths, coinsInLevel, items, springs, spikes, platforms, enemies, flags, plates, levers].forEach((list) => list.forEach(placeEntity));
}

function resetWorld() {
    Object.assign(player, { mount: null, rope: null });
    sizePlayer();
    Object.assign(gameState, {
        boxes: [], plates: [], levers: [], gates: [], ladders: new Set(), circuits: { red: false, blue: false },
        coinsInLevel: [], enemies: [], platforms: [], springs: [], spikes: [], items: [], flags: [], flag: null,
        falling: [], fuses: [], thrown: [], damage: new Map(), particles: [], spawn: { x: 2, y: 14 }, maxDistance: 0, maxStage: 1, infiniteStage: 1, winTimer: 0,
        milestoneBanner: null, gameOverReason: null, hoveredButton: null, paused: false, info: false, story: false, reading: 0, hint: null, intro: 0, wall: null, goal: null,
        leaves: [], lamps: [], lampsDone: false, load: null, captives: [], guardian: null, waves: [], ropes: [], mouths: [], elephants: [],
        levelFrames: 0, shake: 0, hitStop: 0, endTimer: 0, cameraX: 0, cameraY: 0, lives: 3,
        uiButtons: { playInfinite: null, replayLevels: null }
    });
}

export const INTRO_STEPS = 130;
/** How many steps a text stays up, by its length: long enough to read it while playing. */
const readingSteps = (text, least, each) => Math.round(least + [...(text || '')].length * each);
/** An inscription stays in view this long after one walks on. */
export const stoneSteps = (words) => readingSteps(inLanguage(words), 180, 5);

export function showHint(key) {
    gameState.hint = { key, timer: readingSteps(getPlatformerText(key), 420, 8) };
}

/** What a level most needs explained. */
function levelHint({ things, ground }, index) {
    const has = (chars, rows = things) => rows.some((row) => row.some((char) => chars.includes(char)));
    if (index === 0) return 'controlsHint';
    if (has('g')) return 'guardianHint';
    if (has('a')) return 'elephantHint';
    if (has('@')) return 'captivesHint';
    if (has('~')) return 'ropesHint';
    if (has('<>')) return 'arrowsHint';
    if (has('Y')) return 'loadHint';
    if (has('*')) return 'lampsHint';
    if (has('&')) return 'leavesHint';
    if (has('IJ')) return has('O', ground) ? 'blastHint' : 'leversHint';
    if (has('TU')) return 'platesHint';
    if (has('Q')) return 'boxesHint';
    return has('O', ground) || has('45') ? 'movesHint' : 'thinkHint';
}

export function loadLevel(levelIndex) {
    const level = gameState.levels && gameState.levels[levelIndex];
    // No levels, or all of them finished: the infinite run
    if (!level) return initInfiniteMode();

    resetWorld();
    gameState.isInfinite = false;
    gameState.currentLevelIdx = levelIndex;

    // A copy, because the ground breaks as the level is played
    const world = readLevel(level);
    gameState.levelWidth = world.width;
    gameState.rows = world.height;
    const caves = findCaves(world.ground, 0, world.width);
    const built = findBuilt(world.ground, 0, world.width);
    gameState.scenery = hourOf(level, levelIndex);
    gameState.place = placeOf(level, levelIndex);
    gameState.currentLevel = { ...world, caves, built, houses: findHouses(world.ground, caves, built, 0, world.width, gameState.place) };

    addEntities(world.things, 0, gameState.levelWidth, 1);
    gameState.gates = findGates(world.ground);

    const chase = CHASES.indexOf(level.chase);
    // Every level starts with something to throw. A level can say how much, so that a puzzle holds
    if (Number.isInteger(level.bombs)) gameState.ability = { kind: 'bomb', uses: Math.max(0, Math.min(MAX_BOMBS, level.bombs)) };
    else gameState.ability.uses = Math.max(START_BOMBS, gameState.ability.uses);
    if (chase > 0) gameState.wall = { x: -10, fell: new Map(), delay: 180, max: chase === 1 ? 2.4 : 3.6 };

    resetPlayerToSpawn();
    gameState.cameraY = cameraTarget();
    showHint(levelHint(world, levelIndex));
    gameState.intro = INTRO_STEPS;
    // Its story comes first, once
    if (inLanguage(level.story) && !gameState.told.has(level.id)) {
        gameState.told.add(level.id);
        gameState.story = true;
        gameState.storyAt = Date.now();
        gameState.paused = true;
        gameState.intro = 0;
    }
    gameState.state = 'PLAYING';
    saveProgress();
    return true;
}

export function initInfiniteMode(isVictoryReward = false) {
    resetWorld();
    gameState.isInfinite = true;
    gameState.scenery = SCENERIES[0];
    gameState.place = PLACES[0];
    gameState.currentLevel = {
        id: 'infinite-mode',
        name: getPlatformerText('infiniteRunName'),
        width: 0,
        ground: Array.from({ length: INFINITE_ROWS }, () => []),
        caves: Array.from({ length: INFINITE_ROWS }, () => []),
        built: Array.from({ length: INFINITE_ROWS }, () => []),
        houses: { styles: [], lands: [], towers: [], decor: new Map(), last: [] }
    };
    gameState.levelWidth = 0;
    gameState.rows = INFINITE_ROWS;
    gameState.wall = { x: -14, fell: new Map(), delay: 300, max: 3 };

    // Two stages are always ready ahead of the player
    gameState.stageKind = null;
    gameState.goal = pickGoal(1);
    for (let i = 0; i < 2; i++) extendInfiniteWorld();

    resetPlayerToSpawn();
    gameState.cameraY = cameraTarget();
    showHint('stageHint1');
    gameState.intro = INTRO_STEPS;
    if (isVictoryReward) {
        gameState.milestoneBanner = { text: getPlatformerText('victoryRewardBanner'), type: 'success', timer: 300 };
    }
    gameState.state = 'PLAYING';
    return true;
}

export function extendInfiniteWorld() {
    if (!gameState.isInfinite || !gameState.currentLevel) return;

    const startCol = gameState.levelWidth;
    const stage = gameState.flags.length + 1;
    const chunk = generateStage(stage, gameState.stageKind);
    gameState.stageKind = chunk.kind;
    const { ground, things } = splitLayers(chunk.grid);
    const gates = findGates(ground);
    const caves = findCaves(ground, 0, chunk.length);
    const built = findBuilt(ground, 0, chunk.length);
    const { houses } = gameState.currentLevel;
    const more = findHouses(ground, caves, built, 0, chunk.length, PLACES[(stage - 1) % PLACES.length], startCol, houses.last);
    houses.styles.push(...more.styles);
    houses.lands.push(...more.lands);
    houses.towers.push(...more.towers);
    more.decor.forEach((kind, at) => houses.decor.set(at, kind));
    houses.last = more.last;
    ground.forEach((row, r) => {
        gameState.currentLevel.ground[r].push(...row);
        gameState.currentLevel.caves[r].push(...caves[r]);
        gameState.currentLevel.built[r].push(...built[r]);
    });

    gameState.levelWidth += chunk.length;
    gameState.currentLevel.width = gameState.levelWidth;
    // Entities take their column from the whole world, not from the chunk
    addEntities(things.map((row) => new Array(startCol).concat(row)), startCol, gameState.levelWidth, stage);

    // The gifts at the flag: one of them can be had
    for (const item of gameState.items) if (item.c >= startCol + chunk.outpost) item.gift = stage;
    gameState.gates.push(...gates.map((gate) => ({ ...gate, c: gate.c + startCol })));

    // Nothing far behind the player is needed again (flags are: they count the stages)
    const behind = gameState.cameraX - 40 * TILE_SIZE;
    if (startCol > 0 && behind > 0) {
        for (const list of ['coinsInLevel', 'enemies', 'platforms', 'springs', 'spikes', 'items', 'boxes', 'plates', 'levers', 'captives', 'mouths', 'elephants']) {
            gameState[list] = gameState[list].filter((e) => e.x > behind || e === player.mount);
        }
        gameState.ropes = gameState.ropes.filter(({ b }) => b.c * TILE_SIZE > behind);
    }
}

/** Where the camera wants to be, up and down: it moves only when the player nears an edge. */
export function cameraTarget() {
    const view = gameState.viewHeight;
    const lowest = gameState.rows * TILE_SIZE - view;
    const near = Math.max(player.y - view * 0.66, Math.min(player.y - view * 0.35, gameState.cameraY));
    // A world shorter than the window sits low in it, with more ground drawn under it
    return lowest < 0 ? lowest * 0.7 : Math.max(0, Math.min(lowest, near));
}

export function settlePlayer() {
    Object.assign(player, {
        vx: 0, vy: 0, onGround: false, coyoteTime: 0, jumpBuffer: 0, canDoubleJump: true, hasDoubleJumped: false, climbing: false, rope: null,
        dashTimer: 0, dashCooldown: 0, dashBuffer: 0, drillTimer: 0, canDash: true, pounding: false, poundBoost: 0, squash: 0, ride: null, wallDir: 0
    });
}

export function resetPlayerToSpawn() {
    settlePlayer();
    player.x = gameState.spawn.x * TILE_SIZE + 2;
    player.y = (gameState.spawn.y + 1) * TILE_SIZE - player.height;
    player.facing = 1;
    player.invulnerableTimer = 45; // 0.75s grace period
}

/** Dots flying outwards. */
export function burst(x, y, color, count = 8, speed = 3.5) {
    for (let k = 0; k < count; k++) {
        const angle = (k / count) * Math.PI * 2;
        const v = ((speed * TILE_SIZE) / 40) * (0.6 + Math.random() * 0.6);
        gameState.particles.push({
            x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, color, size: 1 + Math.random() * 2.4, alpha: 1, decay: 0.04
        });
    }
}

export function addTextParticle(x, y, text, color = '#ffffff', size = 15) {
    if (!gameState.particles) gameState.particles = [];
    gameState.particles.push({
        type: 'text',
        x,
        y,
        vx: (Math.random() - 0.5) * 0.6,
        vy: (-1.3 * TILE_SIZE) / 40,
        size,
        alpha: 1.0,
        decay: 0.02,
        color,
        text
    });
}

