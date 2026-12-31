// Short stretches of level, drawn with the characters of tiles.js. The infinite run mixes the
// ones in SET_PIECES; the ready-made levels of the editor are put together from both lists.

// Rows from top to bottom end at row 15; each string is one row, one character a column.
export const SET_PIECES = {
    // Spring up to a high road
    SPRING_RISE: [
        '......G......',
        '.............',
        '.....CCCC....',
        '....======...',
        '.............',
        '..C..........',
        '..C..........',
        '..S.....C.C..',
        '#############'
    ],
    // A raised floor with something buried under crates: pound them
    CRATE_CELLAR: [
        '....CC......',
        '............',
        '...#XX#.....',
        '..##GC##....',
        '############'
    ],
    CRATE_STACK: [
        '....C.....',
        '..........',
        '....X.....',
        '...XX.....',
        '##########'
    ],
    // Ride across; the gem needs a double jump from the platform
    MOVING_BRIDGE: [
        '......G......',
        '.............',
        '.............',
        '....C.C.C....',
        '.............',
        '......H......',
        '###.......###'
    ],
    LIFT: [
        '........CGC..',
        '.............',
        '.......=====.',
        '.............',
        '.............',
        '....V........',
        '.............',
        '.........C.C.',
        '#############'
    ],
    // Keep moving: every step falls away
    CRUMBLE_RUN: [
        '.......G......',
        '..............',
        '....C.C.C.C...',
        '..............',
        '...BBBBBBBB...',
        '###........###'
    ],
    SPIKE_HOP: [
        '....CC....',
        '...C..C...',
        '..........',
        '....^^....',
        '##########'
    ],
    // Spring over a bed of spikes
    SPIKE_ALLEY: [
        '......G.......',
        '..............',
        '.....===......',
        '..............',
        '...C.....C....',
        '..S..^^^...C..',
        '##############'
    ]
};

const LEVEL_PIECES = {
    START: ['.P....', '######'],
    END: ['....F...', '########'],
    CHECKPOINT: ['..K...', '######'],
    COINS: ['...CC...', '..C..C..', '........', '########'],
    HILL: ['.....C.C.....', '.............', '....#####....', '..#########..', '#############'],
    HILL_BUG: ['.....C.C.....', '......E......', '....#####....', '..#########..', '#############'],
    PIT: ['...CC...', '........', '........', '###..###'],
    // Only a dash in the air gets across comfortably
    WIDE_PIT: ['.....CC......', '...C....C....', '.............', '.............', '####.....####'],
    // Up between two walls by kicking off them
    WALLS: [
        '........CGC..',
        '.............',
        '.......####..',
        '...#...####..',
        '...#...####..',
        '...#...####..',
        '.......####..',
        '#############'
    ],
    BUGS: ['...C...C...C...', '...............', '....E...E...E..', '###############'],
    // Bugs to bounce along, over a pit
    FLYERS: ['..............', '....W...W.....', '..............', '.....=..=.....', '###........###'],
    CHARGERS: ['....C.C.......', '...=====......', '..............', '.......R....R.', '##############'],
    SPIKY: ['.....C....C...', '..............', '.....Z.X..Z...', '##############'],
    SHIELD: ['..1..', '.....', '.....', '#####'],
    MAGNET: ['..2..', '.....', '.....', '#####'],
    RUSH: ['..3........', '...........', '....E.X.E.X', '###########']
};

const ROWS = 16;

// Each level brings one or two new ideas, then mixes them with the ones before.
// The names are editor.ready_<key> in src/locales/konami.js.
const LEVELS = [
    { key: 'first', scenery: 'meadow', pieces: ['COINS', 'HILL', 'SPRING_RISE', 'HILL_BUG', 'CRATE_STACK', 'CRATE_CELLAR'] },
    { key: 'gaps', scenery: 'dusk', pieces: ['PIT', 'BUGS', 'MOVING_BRIDGE', 'CHECKPOINT', 'WIDE_PIT', 'LIFT', 'HILL_BUG'] },
    { key: 'walls', scenery: 'cavern', pieces: ['WALLS', 'SPIKE_HOP', 'CRUMBLE_RUN', 'CHECKPOINT', 'CRATE_CELLAR', 'WALLS', 'SPIKE_ALLEY'] },
    { key: 'swarm', scenery: 'night', pieces: ['BUGS', 'FLYERS', 'SHIELD', 'CHARGERS', 'CHECKPOINT', 'RUSH', 'FLYERS', 'SPIKY', 'BUGS'] },
    { key: 'heights', scenery: 'snow', pieces: ['LIFT', 'CRUMBLE_RUN', 'WALLS', 'CHECKPOINT', 'MOVING_BRIDGE', 'WIDE_PIT', 'SPIKY', 'CHARGERS'] },
    { key: 'escape', scenery: 'ember', chase: 'fast', pieces: ['MAGNET', 'COINS', 'CRUMBLE_RUN', 'SPIKE_ALLEY', 'CHECKPOINT', 'FLYERS', 'RUSH', 'WIDE_PIT', 'CHECKPOINT', 'CHARGERS', 'MOVING_BRIDGE', 'SPIKE_HOP'] }
];

export const READY_LEVELS = LEVELS.map(({ key, pieces, ...settings }) => {
    const grid = Array.from({ length: ROWS }, () => []);
    for (const name of ['START', ...pieces, 'END']) {
        const rows = SET_PIECES[name] || LEVEL_PIECES[name];
        const top = ROWS - rows.length;
        grid.forEach((row, r) => row.push(...(r < top ? '.'.repeat(rows[0].length) : rows[r - top])));
    }
    return { key, width: grid[0].length, height: ROWS, pits: true, ...settings, grid };
});
