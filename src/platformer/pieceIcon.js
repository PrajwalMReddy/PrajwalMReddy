// One piece of a level as a small picture, for the toolbox of the level editor.
import { drawBlock } from './blocks.js';
import { sprite } from './pixels.js';
import { bugSprite, drawCoin, drawFlag, drawItem, drawPlatform, heroSprite, spikes, spring } from './sprites.js';
import { ABILITY_KINDS, ENEMY_KINDS, isSolid, POWER_KINDS } from './tiles.js';

export const ICON_SIZE = 26;
const PLATFORM_BOXES = { '=': 'fixed', B: 'crumble', H: 'sideways', V: 'lift' };

const DRAW = {
    P: (g) => g.drawImage(heroSprite('idle', 1, '', false), -3, -3),
    C: (g, at) => drawCoin(g, { x: 9, y: 9, width: 8, height: 8, c: 0 }, at),
    G: (g, at) => drawItem(g, { kind: 'gem', x: 8, y: 8, width: 10, height: 10, c: 0 }, at),
    K: (g) => {
        g.scale(0.8, 0.8);
        drawItem(g, { kind: 'checkpoint', reached: true, x: 6, y: 15, width: 16, height: 16, c: 0 }, Math.round);
    },
    F: (g) => {
        g.scale(0.8, 0.8);
        drawFlag(g, { x: 5, y: 15, width: 16, height: 16 }, Math.round);
    },
    S: (g) => g.drawImage(spring(true), 6, 5),
    '^': (g) => g.drawImage(spikes(), 5, 8)
};

/** A canvas of ICON_SIZE dots with the piece on it. */
export const pieceIcon = (char) => sprite(`icon|${char}`, ICON_SIZE, ICON_SIZE, (g) => {
    const at = Math.round;
    const power = POWER_KINDS[char] || ABILITY_KINDS[char];
    if (isSolid(char)) drawBlock(g, char, 5, 6, { scenery: 'meadow', turf: char === '#', seed: 3 });
    else if (PLATFORM_BOXES[char]) {
        const box = PLATFORM_BOXES[char];
        const wide = box === 'sideways' || box === 'lift';
        drawPlatform(g, { box, x: wide ? -11 : 5, y: 10 }, at);
    } else if (ENEMY_KINDS[char]) g.drawImage(bugSprite(ENEMY_KINDS[char], 0), 1, 1);
    else if (power) drawItem(g, { kind: power, x: 8, y: 9, width: 10, height: 10, c: 0 }, at);
    else DRAW[char]?.(g, at);
});
