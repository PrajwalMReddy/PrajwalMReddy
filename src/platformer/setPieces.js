// Short stretches of level that the infinite run mixes in, drawn with the characters of tiles.js.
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
    // Loose earth with something in it: dash or dig through, or walk over
    MOUND: [
        '....C.C....',
        '....%%%....',
        '...%%G%%...',
        '..%%C%C%%..',
        '###########'
    ],
    // Barrels among bugs. ? is a surprise: see fillSurprises in procedural.js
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
