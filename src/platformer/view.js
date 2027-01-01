// Draws the game: the world as a small picture of dots, blown up, and the numbers and cards over it (hud.js).
import { drawCaptives, drawElephants, drawGuardian, drawMouths, drawRopes } from './actors.js';
import { drawBlock, drawGround, drawPit } from './blocks.js';
import { drawParticles } from './effectsArt.js';
import { drawInterface, drawNotice } from './hud.js';
import { getPlatformerText, gameState, player, TILE_SIZE } from './model.js';
import { ART, canvasOf } from './pixels.js';
import { drawBackground, drawFalling } from './scenery.js';
import { lookOf } from './houses.js';
import { drawBoxes, drawCoin, drawEnemy, drawFlag, drawMechanisms, drawPieces, drawPlayer, drawThrown } from './sprites.js';
import { isSolid } from './tiles.js';
import { drawTower } from './towers.js';

let small = null; // the world at 16 dots to a block

export function draw(ctx, width, height, displayText) {
    if (gameState.state === 'EMPTY' || gameState.state === 'LOADING') {
        drawNotice(ctx, width, height, displayText || getPlatformerText(gameState.state === 'LOADING' ? 'loading' : 'comingSoon'));
        return;
    }
    drawWorld(ctx, gameState.viewWidth, gameState.viewHeight);
    drawInterface(ctx, width, height);
}

/** The level and everything in it, from the camera's place. The level editor draws with this too. */
export function drawWorld(ctx, width, height) {
    const dot = TILE_SIZE / ART; // screen pixels to a dot
    const at = (value) => Math.round(value / dot);
    const w = Math.ceil(width / dot) + 1;
    const h = Math.ceil(height / dot) + 1;
    if (!small) small = canvasOf(w, h);
    if (small.width !== w || small.height !== h) Object.assign(small, { width: w, height: h });
    const g = small.getContext('2d');

    const camX = Math.floor(gameState.cameraX / dot);
    const camY = Math.floor(gameState.cameraY / dot);
    drawBackground(g, w, h, camX);

    g.save();
    g.translate(-camX, -camY);
    const level = gameState.currentLevel;
    const { rows, scenery: hour, place } = gameState;
    const edge = gameState.wall ? gameState.wall.x : -Infinity; // the ground is gone up to here
    const gone = gameState.wall ? Math.max(camX - ART, Math.floor(edge * ART)) : camX - ART; // the dot where the ground that still stands begins
    const end = camX + w + ART;

    const near = TILE_SIZE * 2;
    const inView = (e) => e.y + e.height > gameState.cameraY - near && e.y < gameState.cameraY + height + near &&
        e.x + e.width > gameState.cameraX - near && e.x < gameState.cameraX + width + near;
    const onScreen = (e) => inView(e) && e.x + e.width / 2 > edge * TILE_SIZE;

    // What stands on the ground and goes with it
    const behindHero = (to) => {
        drawMechanisms(to, inView, at, (c) => c * ART > camX - ART * 8 && c * ART < end);
        for (const flag of gameState.flags) if (inView(flag)) drawFlag(to, flag, at);
        drawMouths(to, inView, at);
        drawCaptives(to, inView, at);
        drawRopes(to, camX - ART, end);
    };
    const pieces = (to) => {
        drawPieces(to, inView, at);
        drawBoxes(to, inView, at);
    };
    const coinsAndBugs = (to) => {
        for (const coin of gameState.coinsInLevel) if (!coin.collected && inView(coin)) drawCoin(to, coin, at);
        for (const enemy of gameState.enemies) if (inView(enemy)) drawEnemy(to, enemy, at);
    };
    /** Draws what has not gone with the ground. */
    const standing = (paint) => {
        g.save();
        g.beginPath();
        g.rect(gone, camY - ART, end - gone, h + ART * 2);
        g.clip();
        paint(g);
        g.restore();
    };

    if (level) {
        const c0 = Math.floor(camX / ART) - 1;
        const c1 = Math.ceil((camX + w) / ART) + 1;
        const r0 = Math.max(0, Math.floor(camY / ART) - 1);
        const r1 = Math.ceil((camY + h) / ART) + 1;
        const columns = Math.max(gameState.levelWidth || 0, 1);

        const bottom = (rows - 1) * ART;
        for (let c = Math.max(0, c0); c < Math.min(columns, c1); c++) {
            if (!isSolid(level.ground[rows - 1]?.[c]) || c < edge) drawPit(g, c * ART, bottom, Math.max(ART, camY + h - bottom));
        }
        // Towers go when the ground under them does
        const drawLand = (to, from, until, top) => {
            for (const tower of level.houses?.towers || []) {
                if (tower.c > from - 6 && tower.c < until + 6) drawTower(to, tower, lookOf(tower.style), hour);
            }
            drawGround(to, {
                ground: level.ground, caves: level.caves, built: level.built, houses: level.houses, damage: gameState.damage, hour, place, rows, columns,
                isLit: (c, r) => gameState.fuses.some((f) => f.c === c && f.r === r) && Math.floor(gameState.levelFrames / 4) % 2 === 1,
                c0: from, c1: until, r0: top, r1
            });
        };
        if (gameState.wall) {
            const above = 6; // rows over the view that fall into it
            drawFalling(g, {
                left: Math.max(0, camX - ART), gone, top: camY - above * ART, height: h + above * ART,
                draw: (to, from) => {
                    drawLand(to, Math.floor(from / ART), Math.ceil(gone / ART), Math.max(0, r0 - above));
                    behindHero(to);
                    pieces(to);
                    coinsAndBugs(to);
                }
            });
        }
        standing((to) => drawLand(to, Math.max(c0, Math.floor(gone / ART)), c1, r0));
    }

    standing(behindHero);
    // Behind the planks while he rises through them
    const rising = player.vy < 0 && gameState.state !== 'GAME_OVER';
    if (rising && !player.mount) drawPlayer(g, at);
    standing(pieces);
    for (const b of gameState.falling) {
        drawBlock(g, b.char, at(b.x), at(b.y), { hour, place: level.houses?.lands[b.c] ?? place, seed: b.c % 6, built: b.char === '#' && Boolean(level.built[b.from]?.[b.c]), style: level.houses?.styles[b.c] });
    }
    for (const t of gameState.thrown) drawThrown(g, t, at, (to, x, y) => drawBlock(to, 'O', x, y, { hour, place }));
    standing(coinsAndBugs);
    drawGuardian(g, at);
    drawElephants(g, onScreen, at);
    if ((!rising || player.mount) && gameState.state !== 'GAME_OVER') drawPlayer(g, at);
    drawParticles(g, gameState.particles, at, { hour, place });
    g.restore();

    // The part of a dot the camera has moved keeps scrolling smooth
    let x = camX * dot - gameState.cameraX;
    let y = camY * dot - gameState.cameraY;
    if (gameState.shake > 0.3) {
        x += (Math.random() - 0.5) * gameState.shake * dot * 0.7;
        y += (Math.random() - 0.5) * gameState.shake * dot * 0.7;
        ctx.fillStyle = '#0d0c12';
        ctx.fillRect(0, 0, width, height);
    }
    ctx.imageSmoothingEnabled = dot < 1; // smaller than life, in the editor
    ctx.drawImage(small, Math.round(x), Math.round(y), w * dot, h * dot);
    ctx.imageSmoothingEnabled = true;
}
