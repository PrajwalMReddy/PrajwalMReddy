// Short stretches of level that the infinite run mixes in, drawn with the characters of tiles.js.
// Rows from top to bottom end at row 15; each string is one row, one character a column.
export const SET_PIECES = {
    // Spring up to a high road
    SPRING_RISE: [
        '......C......',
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
        '..##CC##....',
        '############'
    ],
    CRATE_STACK: [
        '....C.....',
        '..........',
        '....X.....',
        '...XX.....',
        '##########'
    ],
    // Ride across; the top coin needs a double jump from the platform
    MOVING_BRIDGE: [
        '......C......',
        '.............',
        '.............',
        '....C.C.C....',
        '.............',
        '......H......',
        '###.......###'
    ],
    LIFT: [
        '........CCC..',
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
        '.......C......',
        '..............',
        '....C.C.C.C...',
        '..............',
        '...BBBBBBBB...',
        '###........###'
    ],
    // Loose earth with something in it: dash or dig through, or walk over
    MOUND: [
        '....C.C....',
        '....%%%....',
        '...%%C%%...',
        '..%%C%C%%..',
        '###########'
    ],
    // Barrels among bugs. ? is a surprise: see setPiece in procedural.js
    BARREL_CAMP: [
        '...C....C...',
        '............',
        '...E.O.E..?.',
        '############'
    ],
    POWDER_STACK: [
        '.....?....',
        '..........',
        '.....X....',
        '....XOX...',
        '##########'
    ],
    // A room under the hill: blast or drill the roof open
    BUNKER: [
        '.....C..C.....',
        '..............',
        '....######....',
        '..##C?E.O##...',
        '.###########..',
        '##############'
    ],
    // An earth bridge with a barrel hanging under it
    COLLAPSE: [
        '....C.C.C....',
        '.............',
        '...%%%%%%%...',
        '..%%..O..%%..',
        '####.....####'
    ],
    // A rope from a high step down over the beasts
    ROPE_SLIDE: [
        '..~..............',
        '......C..........',
        '###.....C.C....~.',
        '###.........C....',
        '###.....E...E....',
        '#################'
    ],
    // Someone to let out
    CAGED: [
        '....C.C....',
        '...........',
        '..E..@..E..',
        '###########'
    ],
    // Arrows along the ground
    ARROW_WALK: [
        '...C....C.....',
        '..............',
        '..C...C...C.<#',
        '##############'
    ],
    // The elephant goes through the wall; on foot, over it
    STABLE: [
        '.......CC....',
        '.............',
        '.......##....',
        '..a....##C.C.',
        '#############'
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
        '......C.......',
        '..............',
        '.....===......',
        '..............',
        '...C.....C....',
        '..S..^^^...C..',
        '##############'
    ]
};
