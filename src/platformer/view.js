// Custom levels platformer renderer
import { formatNumber, getPlatformerText, gameState, player, TILE_SIZE } from './model.js';
import { COMBO_STEPS, multiplier, POWER_STEPS } from './physics.js';
import { drawEnemy, drawPieces, drawPlayer } from './sprites.js';
import { isSolid } from './tiles.js';
import { currentLook, drawBackground, drawWall } from './scenery.js';

export function getCanvasFont(size, weight = 'normal', isMonospace = true) {
    if (gameState.lang === 'kn') {
        return `${weight} ${size}px 'Segoe UI', 'Nirmala UI', Tahoma, sans-serif`;
    }
    return `${weight} ${size}px ${isMonospace ? 'monospace' : "'Segoe UI', Tahoma, sans-serif"}`;
}

export function draw(ctx, width, height, displayText = 'Coming Soon') {
    // 1. Clear background
    ctx.fillStyle = '#181a1b';
    ctx.fillRect(0, 0, width, height);

    // 2. Empty State -> Coming Soon
    if (gameState.state === 'EMPTY' || gameState.state === 'LOADING') {
        ctx.save();
        ctx.font = getCanvasFont(22, 'bold', false);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = '#000000';
        ctx.shadowBlur = 6;
        const fallback = gameState.state === 'LOADING'
            ? getPlatformerText('loading')
            : getPlatformerText('comingSoon');
        ctx.fillText(displayText || fallback, width / 2, height / 2);
        ctx.restore();
        return;
    }


    drawWorld(ctx, width, height);
    drawInterface(ctx, width, height);
}

/** The level and everything in it, from the camera's place. The level editor draws with this too. */
export function drawWorld(ctx, width, height) {
    const worldHeight = gameState.rows * TILE_SIZE;
    const { cameraY } = gameState;
    const look = currentLook();

    drawBackground(ctx, width, height);

    ctx.save();
    if (gameState.shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * gameState.shake * 2, (Math.random() - 0.5) * gameState.shake * 2);
    }
    ctx.translate(-Math.floor(gameState.cameraX), -Math.floor(cameraY));

    const level = gameState.currentLevel;
    const grid = level ? level.ground : null;
    if (grid) {
        const totalLevelWidth = Math.max(gameState.levelWidth || 0, level.width || 0);
        const visibleStartCol = Math.max(0, Math.floor((gameState.cameraX - TILE_SIZE) / TILE_SIZE));
        const visibleEndCol = Math.ceil((gameState.cameraX + width + 2 * TILE_SIZE) / TILE_SIZE);
        const gridEndCol = Math.min(totalLevelWidth, visibleEndCol);

        // Draw Ground Blocks (High-contrast, vibrant retro platformer aesthetic)
        const lastRow = gameState.rows - 1;
        const firstRow = Math.max(0, Math.floor(cameraY / TILE_SIZE) - 1);
        const endRow = Math.min(gameState.rows, Math.ceil((cameraY + height) / TILE_SIZE) + 1);
        for (let r = firstRow; r < endRow; r++) {
            const row = grid[r] || [];
            for (let c = visibleStartCol; c < gridEndCol; c++) {
                // Where there is or was ground, a dark wall stands behind
                if (row[c] !== '#' && level.caves[r]?.[c]) {
                    ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
                    ctx.fillRect(c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE + 0.5, TILE_SIZE + 0.5);
                    ctx.fillStyle = 'rgba(148, 163, 184, 0.07)';
                    ctx.fillRect((c + 0.15) * TILE_SIZE, (r + (c % 2 ? 0.2 : 0.6)) * TILE_SIZE, TILE_SIZE * 0.55, TILE_SIZE * 0.18);
                }
                if (row[c] === '#') {
                    const bx = c * TILE_SIZE;
                    const by = r * TILE_SIZE;
                    const isGroundBase = r === lastRow;
                    const blockHeight = isGroundBase
                        ? Math.max(TILE_SIZE, height - (by - cameraY) + 2)
                        : TILE_SIZE;

                    const isTopSurface = (r === 0) || (grid[r - 1] && !isSolid(grid[r - 1][c]) && !(level.caves[r - 1]?.[c]));
                    const isCeiling = (r < lastRow) && (grid[r + 1] && grid[r + 1][c] !== '#');
                    const isAlpinePeak = isTopSurface && r <= 7;

                    // Solid Block Base (Dark Slate Bedrock)
                    ctx.fillStyle = look.edge;
                    ctx.fillRect(bx, by, TILE_SIZE, blockHeight);

                    // Inner Stone Tile Body
                    ctx.fillStyle = look.rock;
                    ctx.fillRect(bx + 1, by + 1, TILE_SIZE - 2, TILE_SIZE - 2);

                    if (isAlpinePeak) {
                        // --- Alpine Mountain Snow Cap ---
                        // Pure Snow White Cap (#f8fafc)
                        ctx.fillStyle = '#f8fafc';
                        ctx.fillRect(bx, by, TILE_SIZE, 5);

                        // Ice-Blue Frost Highlight (#93c5fd)
                        ctx.fillStyle = '#93c5fd';
                        ctx.fillRect(bx, by, TILE_SIZE, 2);

                        // Decorative snow icicles
                        ctx.fillStyle = '#e2e8f0';
                        ctx.fillRect(bx + 4, by + 5, 3, 3);
                        ctx.fillRect(bx + Math.floor(TILE_SIZE / 2) - 1, by + 5, 4, 4);
                        ctx.fillRect(bx + TILE_SIZE - 7, by + 5, 3, 2);
                    } else if (isCeiling && level.caves[r + 1]?.[c]) {
                        // --- Subterranean Cavern Ceiling / Stalactite Rock ---
                        ctx.fillStyle = '#0f172a';
                        ctx.fillRect(bx, by + TILE_SIZE - 4, TILE_SIZE, 4);

                        // Crystal glint (Amethyst or Sapphire)
                        const crystalColor = (c % 2 === 0) ? '#c084fc' : '#38bdf8';
                        ctx.fillStyle = crystalColor;
                        ctx.fillRect(bx + 5, by + TILE_SIZE - 3, 2, 2);
                        ctx.fillRect(bx + TILE_SIZE - 7, by + TILE_SIZE - 3, 2, 2);
                    } else if (isTopSurface) {
                        // --- Lush Emerald Grass Turf ---
                        ctx.fillStyle = look.top;
                        ctx.fillRect(bx, by, TILE_SIZE, 4);

                        // Bright Mint Highlight (#6ee7b7)
                        ctx.fillStyle = look.shine;
                        ctx.fillRect(bx, by, TILE_SIZE, 1.5);

                        // Stylized grass blades / ledge details
                        ctx.fillStyle = look.top;
                        ctx.fillRect(bx + 3, by + 4, 3, 2);
                        ctx.fillRect(bx + Math.floor(TILE_SIZE / 2) - 1, by + 4, 3, 2);
                        ctx.fillRect(bx + TILE_SIZE - 6, by + 4, 3, 2);
                    }

                    // 3D Bevel Edge Shadows
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
                    ctx.fillRect(bx + TILE_SIZE - 2, by, 2, TILE_SIZE);
                    ctx.fillRect(bx, by + TILE_SIZE - 2, TILE_SIZE, 2);
                }
            }
        }

        // Chasm Abyss & World Edge Rendering
        for (let c = visibleStartCol; c < visibleEndCol; c++) {
            const hasGround = (c < gridEndCol) && grid[lastRow] && (grid[lastRow][c] === '#');
            const bx = c * TILE_SIZE;
            const by = (lastRow) * TILE_SIZE;
            const blockHeight = Math.max(TILE_SIZE, height - (by - cameraY) + 2);

            if (!hasGround) {
                if (c < gridEndCol) {
                    // --- Intentional Chasm Bottomless Abyss ---
                    // Deep pit void
                    ctx.fillStyle = '#070a12';
                    ctx.fillRect(bx, by, TILE_SIZE, blockHeight);

                    // Deep hazard gradient (darkness transitioning to fiery pit embers)
                    const pitGrad = ctx.createLinearGradient(bx, by, bx, by + blockHeight);
                    pitGrad.addColorStop(0, 'rgba(7, 10, 18, 0)');
                    pitGrad.addColorStop(1, 'rgba(239, 68, 68, 0.28)');
                    ctx.fillStyle = pitGrad;
                    ctx.fillRect(bx, by, TILE_SIZE, blockHeight);

                    // 3D Cliff Edge Shadows on adjacent solid ground columns
                    if (c > 0 && grid[lastRow] && grid[lastRow][c - 1] === '#') {
                        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
                        ctx.fillRect(bx, by, 3, blockHeight);
                    }
                    if (c < gridEndCol - 1 && grid[lastRow] && grid[lastRow][c + 1] === '#') {
                        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
                        ctx.fillRect(bx + TILE_SIZE - 3, by, 3, blockHeight);
                    }
                } else {
                    // Beyond world edge: seamless horizon ground
                    ctx.fillStyle = look.edge;
                    ctx.fillRect(bx, by, TILE_SIZE, blockHeight);
                    ctx.fillStyle = look.rock;
                    ctx.fillRect(bx + 1, by + 1, TILE_SIZE - 2, TILE_SIZE - 2);
                    ctx.fillStyle = look.top;
                    ctx.fillRect(bx, by, TILE_SIZE, 4);
                }
            }
        }
    }

    const onScreen = (e) => e.y + e.height > cameraY - TILE_SIZE && e.y < cameraY + height + TILE_SIZE && e.x + e.width > gameState.cameraX - TILE_SIZE && e.x < gameState.cameraX + width + TILE_SIZE;
    drawPieces(ctx, onScreen);

    // Draw Coins with Shimmer & Magnetism Aura
    const coinBob = Math.sin(Date.now() / 200) * 3;
    for (const coin of gameState.coinsInLevel) {
        if (coin.collected || !onScreen(coin)) continue;
        const cy = coin.y + (coin.isMagnetized ? 0 : coinBob);

        // Magnetism Attraction Aura or Ambient Glow
        ctx.fillStyle = coin.isMagnetized ? 'rgba(251, 191, 36, 0.55)' : 'rgba(255, 215, 0, 0.25)';
        ctx.beginPath();
        ctx.arc(coin.x + coin.width / 2, cy + coin.height / 2, coin.width * (coin.isMagnetized ? 0.9 : 0.7), 0, Math.PI * 2);
        ctx.fill();

        // Golden coin body
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(coin.x + coin.width / 2, cy + coin.height / 2, coin.width * 0.5, 0, Math.PI * 2);
        ctx.fill();

        // Inner coin core
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(coin.x + coin.width / 2, cy + coin.height / 2, coin.width * 0.35, 0, Math.PI * 2);
        ctx.fill();

        // Shine glint
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(coin.x + coin.width / 2 - 2, cy + coin.height / 2 - 3, 2, 2);
    }

    for (const enemy of gameState.enemies) if (onScreen(enemy)) drawEnemy(ctx, enemy);

    // Draw Finish / Milestone Flags
    const flagsToDraw = gameState.flags && gameState.flags.length > 0
        ? gameState.flags
        : (gameState.flag ? [gameState.flag] : []);

    for (const flag of flagsToDraw) {
        const fx = flag.x;
        const fy = flag.y;

        // Flag pole
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(fx + 6, fy - 16, 4, TILE_SIZE + 16);

        // Flag banner (green when untriggered, golden when reached)
        const wave = Math.sin(Date.now() / 250) * 2;
        ctx.fillStyle = flag.triggered ? '#fbbf24' : '#22c55e';
        ctx.beginPath();
        ctx.moveTo(fx + 10, fy - 16);
        ctx.lineTo(fx + 26 + wave, fy - 6);
        ctx.lineTo(fx + 10, fy + 4);
        ctx.closePath();
        ctx.fill();

        // Gold sphere top
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(fx + 8, fy - 16, 4, 0, Math.PI * 2);
        ctx.fill();
    }

    drawPlayer(ctx);

    // Draw Particles (double jump / dust / floating text)
    if (gameState.particles && gameState.particles.length > 0) {
        for (const p of gameState.particles) {
            ctx.save();
            const alpha = Math.max(0, p.alpha !== undefined ? p.alpha : (p.life / p.maxLife));
            ctx.globalAlpha = alpha;

            if (p.type === 'text') {
                ctx.font = getCanvasFont(p.size || 14, 'bold');
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
                ctx.shadowBlur = 4;
                ctx.fillStyle = p.color || '#ffffff';
                ctx.fillText(p.text, p.x, p.y);
            } else if (p.type === 'ghost') {
                ctx.fillStyle = p.color;
                ctx.fillRect(p.x, p.y, p.w, p.h);
            } else if (p.type === 'ring') {
                ctx.strokeStyle = '#fef3c7';
                ctx.lineWidth = 6 * alpha;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * (1.15 - alpha * 0.7), 0, Math.PI * 2);
                ctx.stroke();
            } else if (p.type !== 'confetti') {
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    }

    drawWall(ctx, worldHeight);

    ctx.restore(); // Restore camera translation
}

/** The numbers, banners and cards over the world. */
function drawInterface(ctx, width, height) {
    const hudBottom = drawHud(ctx, width, height);

    // 5. Milestone & Alert Notification Banner (Positioned cleanly BELOW the HUD with 12px margin)
    if (gameState.milestoneBanner) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const b = gameState.milestoneBanner;
        const bText = b.text || '';
        const bSub = b.subText || '';
        const isDanger = b.type === 'danger';

        ctx.font = getCanvasFont(14, 'bold');
        const textW = ctx.measureText(bText).width;
        const subW = bSub ? ctx.measureText(bSub).width * 0.85 : 0;
        const bWidth = Math.min(width - 24, Math.max(textW, subW) + 48);
        const bHeight = bSub ? 52 : 36;
        const bX = width / 2 - bWidth / 2;
        const bY = hudBottom + 12; // Positioned cleanly BELOW HUD, never overlaps!

        if (isDanger) {
            ctx.fillStyle = 'rgba(159, 18, 57, 0.95)';
            ctx.strokeStyle = '#f43f5e';
            ctx.shadowColor = 'rgba(244, 63, 94, 0.4)';
        } else {
            ctx.fillStyle = 'rgba(22, 101, 52, 0.95)';
            ctx.strokeStyle = '#4ade80';
            ctx.shadowColor = 'rgba(74, 222, 128, 0.4)';
        }

        ctx.shadowBlur = 14;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(bX, bY, bWidth, bHeight, 10);
        } else {
            ctx.rect(bX, bY, bWidth, bHeight);
        }
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        if (bSub) {
            ctx.font = getCanvasFont(13, 'bold');
            ctx.fillStyle = '#ffffff';
            ctx.fillText(bText, width / 2, bY + 18, bWidth - 24);

            ctx.font = getCanvasFont(11.5);
            ctx.fillStyle = isDanger ? '#fecdd3' : '#bbf7d0';
            ctx.fillText(bSub, width / 2, bY + 36, bWidth - 24);
        } else {
            ctx.font = getCanvasFont(14, 'bold');
            ctx.fillStyle = '#ffffff';
            ctx.fillText(bText, width / 2, bY + bHeight / 2, bWidth - 24);
        }

        ctx.restore();
    }

    // 6. Game State Overlays (WIN / GAME OVER)
    if (gameState.state === 'WIN') {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(0, 0, width, height);

        // Falling confetti celebration particles
        if (gameState.particles && gameState.particles.length > 0) {
            for (const p of gameState.particles) {
                if (p.type !== 'confetti') continue;
                ctx.fillStyle = p.color;
                ctx.globalAlpha = Math.max(0, p.alpha);
                ctx.fillRect(p.x, p.y, p.size, p.size * 1.3);
            }
            ctx.globalAlpha = 1;
        }

        // Celebratory "You Win" sign / card
        const cardWidth = Math.min(520, width - 36);
        const cardHeight = 352;
        const cardX = (width - cardWidth) / 2;
        const cardY = (height - cardHeight) / 2;

        ctx.shadowColor = 'rgba(251, 191, 36, 0.55)';
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;

        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(cardX, cardY, cardWidth, cardHeight, 16);
        } else {
            ctx.rect(cardX, cardY, cardWidth, cardHeight);
        }
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Trophy Icon
        ctx.font = '38px monospace';
        ctx.fillStyle = '#fbbf24';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', width / 2, cardY + 42);

        // YOU WIN! title
        ctx.font = getCanvasFont(32, 'bold');
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(getPlatformerText('youWinTitle'), width / 2, cardY + 84);

        // Subtitle
        ctx.font = getCanvasFont(14, 'bold');
        ctx.fillStyle = '#22c55e';
        ctx.fillText(getPlatformerText('allLevelsCompleted'), width / 2, cardY + 118);

        // Victory Reward Box
        const rewardBoxY = cardY + 144;
        const rewardBoxHeight = 56;
        ctx.fillStyle = 'rgba(34, 197, 94, 0.12)';
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(cardX + 24, rewardBoxY, cardWidth - 48, rewardBoxHeight, 10);
        } else {
            ctx.rect(cardX + 24, rewardBoxY, cardWidth - 48, rewardBoxHeight);
        }
        ctx.fill();
        ctx.stroke();

        ctx.font = getCanvasFont(13, 'bold');
        ctx.fillStyle = '#4ade80';
        ctx.fillText(getPlatformerText('rewardUnlocked'), width / 2, rewardBoxY + 19);

        ctx.fillStyle = '#f8fafc';
        ctx.font = getCanvasFont(12, 'normal');
        ctx.fillText(resultLine(), width / 2, rewardBoxY + 38, cardWidth - 64);

        // --- BUTTONS ---
        // 1. Primary Action Button: [ Play Unlimited Platformer ]
        const btnW = Math.min(320, cardWidth - 60);
        const btnH = 46;
        const btnX = (width - btnW) / 2;
        const btnY = cardY + 216;

        const isHoverInfinite = gameState.hoveredButton === 'playInfinite';

        ctx.save();
        if (isHoverInfinite) {
            ctx.shadowColor = 'rgba(16, 185, 129, 0.8)';
            ctx.shadowBlur = 18;
            ctx.fillStyle = '#059669';
            ctx.strokeStyle = '#6ee7b7';
            ctx.lineWidth = 2.5;
        } else {
            ctx.shadowColor = 'rgba(16, 185, 129, 0.35)';
            ctx.shadowBlur = 10;
            ctx.fillStyle = '#047857';
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 2;
        }

        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(btnX, btnY, btnW, btnH, 10);
        } else {
            ctx.rect(btnX, btnY, btnW, btnH);
        }
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.font = getCanvasFont(15, 'bold');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(getPlatformerText('playUnlimitedBtn'), width / 2, btnY + btnH / 2);
        ctx.restore();

        // 2. Secondary Action Button: [ Replay Custom Levels ]
        const repW = Math.min(240, cardWidth - 90);
        const repH = 36;
        const repX = (width - repW) / 2;
        const repY = cardY + 272;

        const isHoverReplay = gameState.hoveredButton === 'replayLevels';

        ctx.save();
        if (isHoverReplay) {
            ctx.shadowColor = 'rgba(148, 163, 184, 0.5)';
            ctx.shadowBlur = 12;
            ctx.fillStyle = 'rgba(51, 65, 85, 0.95)';
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 2;
        } else {
            ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
            ctx.lineWidth = 1.5;
        }

        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(repX, repY, repW, repH, 8);
        } else {
            ctx.rect(repX, repY, repW, repH);
        }
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = isHoverReplay ? '#f8fafc' : '#cbd5e1';
        ctx.font = getCanvasFont(12.5, 'bold');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(getPlatformerText('replayLevelsBtn'), width / 2, repY + repH / 2);
        ctx.restore();

        // Prompt Hint
        ctx.fillStyle = '#64748b';
        ctx.font = getCanvasFont(11, 'normal');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(getPlatformerText('clickButtonPrompt'), width / 2, cardY + 326);

        // Store button bounding boxes on gameState for hit testing
        gameState.uiButtons = {
            playInfinite: { x: btnX, y: btnY, width: btnW, height: btnH },
            replayLevels: { x: repX, y: repY, width: repW, height: repH }
        };

        ctx.restore();
    } else if (gameState.state === 'GAME_OVER') {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(0, 0, width, height);

        // Centered Game Over Plaque
        const cardWidth = Math.min(500, width - 36);
        const cardHeight = 272;
        const cardX = (width - cardWidth) / 2;
        const cardY = (height - cardHeight) / 2;

        ctx.shadowColor = 'rgba(239, 68, 68, 0.55)';
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.5;

        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(cardX, cardY, cardWidth, cardHeight, 16);
        } else {
            ctx.rect(cardX, cardY, cardWidth, cardHeight);
        }
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Failure Icon
        ctx.font = '36px monospace';
        ctx.fillStyle = '#ef4444';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✕', width / 2, cardY + 36);

        // GAME OVER heading
        ctx.font = getCanvasFont(30, 'bold');
        ctx.fillStyle = '#ef4444';
        ctx.fillText(getPlatformerText('gameOverTitle'), width / 2, cardY + 74);

        // Specific Loss Reason
        ctx.font = getCanvasFont(13.5, 'normal');
        ctx.fillStyle = '#fca5a5';
        let reasonText = getPlatformerText('gameOverDefaultReason');
        if (gameState.gameOverReason === 'PIT') {
            reasonText = getPlatformerText('gameOverPitReason');
        } else if (gameState.gameOverReason === 'ENEMY') {
            reasonText = getPlatformerText('gameOverEnemyReason');
        } else if (gameState.gameOverReason === 'SPIKES') {
            reasonText = getPlatformerText('gameOverSpikesReason');
        } else if (gameState.gameOverReason === 'BLAST') {
            reasonText = getPlatformerText('gameOverBlastReason');
        } else if (gameState.gameOverReason === 'WALL') {
            reasonText = getPlatformerText('gameOverWallReason');
        }
        ctx.fillText(reasonText, width / 2, cardY + 102, cardWidth - 32);

        // Run Stats Box
        const statsY = cardY + 122;
        const statsH = 78;
        ctx.fillStyle = 'rgba(30, 41, 59, 0.8)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(cardX + 24, statsY, cardWidth - 48, statsH, 8);
        } else {
            ctx.rect(cardX + 24, statsY, cardWidth - 48, statsH);
        }
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = getCanvasFont(13, 'normal');
        if (gameState.isInfinite) {
            const finalDist = gameState.maxDistance;
            const finalStage = gameState.maxStage;
            ctx.fillText(getPlatformerText('infiniteRunStats', {
                distance: finalDist,
                stage: finalStage
            }), width / 2, statsY + 18);
        } else {
            ctx.fillText(getPlatformerText('customLevelStats', {
                name: gameState.currentLevel?.name || getPlatformerText('untitledLevel')
            }), width / 2, statsY + 18);
        }
        ctx.fillStyle = '#fbbf24';
        ctx.font = getCanvasFont(13, 'bold');
        ctx.fillText(resultLine(), width / 2, statsY + 39, cardWidth - 64);
        ctx.fillStyle = '#d8b4fe';
        ctx.font = getCanvasFont(13, 'normal');
        ctx.fillText(getPlatformerText('runTotals', { coins: gameState.runCoins, gems: gameState.gems, bugs: gameState.kills }),
            width / 2, statsY + 60, cardWidth - 64);

        // Action Prompt
        ctx.fillStyle = '#38bdf8';
        ctx.font = getCanvasFont(13.5, 'bold');
        ctx.fillText(getPlatformerText('restartActionPrompt'), width / 2, cardY + 236, cardWidth - 32);

        ctx.restore();
    }

    if (gameState.paused && gameState.state === 'PLAYING') {
        ctx.save();
        ctx.fillStyle = 'rgba(8, 12, 24, 0.7)';
        ctx.fillRect(0, 0, width, height);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.font = getCanvasFont(30, 'bold');
        ctx.fillText(getPlatformerText('pausedTitle'), width / 2, height / 2 - 12);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = getCanvasFont(14);
        ctx.fillText(getPlatformerText('pausedPrompt'), width / 2, height / 2 + 24, width - 32);
        ctx.restore();
    }
}

const bestScore = () => gameState.best[gameState.isInfinite ? 'infinite' : 'levels'];

function resultLine() {
    return getPlatformerText(gameState.newBest ? 'newBestScore' : 'scoreAndBest', { score: gameState.score, best: bestScore() });
}

function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, 10);
    else ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
}

function shorten(ctx, text, room) {
    if (ctx.measureText(text).width <= room) return text;
    let cut = [...text];
    while (cut.length > 1 && ctx.measureText(`${cut.join('')}…`).width > room) cut = cut.slice(0, -1);
    return `${cut.join('')}…`;
}

/** Level, lives and takings on the left; score, best and combo on the right. Returns where it ends. */
function drawHud(ctx, width, height) {
    const n = (value) => formatNumber(value, gameState.lang);
    const gap = 12;
    const h = 58;
    const rightW = Math.min(190, (width - gap * 3) * 0.4);
    const leftW = Math.min(360, width - gap * 3 - rightW);
    const rightX = width - gap - rightW;

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    panel(ctx, gap, gap, leftW, h);
    panel(ctx, rightX, gap, rightW, h);

    ctx.fillStyle = '#f8fafc';
    ctx.font = getCanvasFont(13, 'bold');
    const title = gameState.isInfinite
        ? getPlatformerText('infiniteTitle', { stage: gameState.maxStage, distance: gameState.maxDistance })
        : getPlatformerText('levelTitle', {
            current: gameState.currentLevelIdx + 1,
            total: gameState.levels.length,
            name: gameState.currentLevel?.name || getPlatformerText('untitledLevel')
        });
    ctx.fillText(shorten(ctx, title, leftW - 28), gap + 14, gap + 19);

    let x = gap + 14;
    const write = (text, color, space = 14) => {
        ctx.fillStyle = color;
        ctx.fillText(text, x, gap + 41);
        x += ctx.measureText(text).width + space;
    };
    ctx.font = 'bold 15px monospace';
    write('♥'.repeat(gameState.lives) + '♡'.repeat(Math.max(0, 3 - gameState.lives)), '#fb7185');
    ctx.font = getCanvasFont(14, 'bold');
    write(`● ${n(gameState.runCoins)}`, '#fde047');
    write(`◆ ${n(gameState.gems)}`, '#d8b4fe');

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = getCanvasFont(20, 'bold');
    ctx.fillText(n(gameState.score), rightX + rightW - 14, gap + 21, rightW - 28);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = getCanvasFont(12);
    ctx.fillText(getPlatformerText('bestLabel', { best: Math.max(bestScore(), gameState.score) }), rightX + rightW - 14, gap + 42, rightW - 28);

    let bottom = gap + h;
    if (gameState.combo >= 2) {
        const y = gap + h + 8;
        panel(ctx, rightX, y, rightW, 40);
        ctx.fillStyle = multiplier() > 1 ? '#fde047' : '#ffffff';
        ctx.font = getCanvasFont(15, 'bold');
        ctx.fillText(getPlatformerText('comboLabel', { combo: gameState.combo, times: multiplier() }), rightX + rightW - 14, y + 16, rightW - 28);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.fillRect(rightX + 14, y + 30, rightW - 28, 3);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(rightX + 14, y + 30, (rightW - 28) * (gameState.comboTimer / COMBO_STEPS), 3);
        if (width < 700) bottom = y + 40;
    }

    // Powers in use
    const { ability, power } = gameState;
    const active = [
        [ability.kind, 0, ability.uses > 0 ? '#fdba74' : '#94a3b8', `  ×${n(ability.uses)}  [C]`],
        power.shield && ['shield', 1, '#67e8f9'],
        power.magnet > 0 && ['magnet', power.magnet / POWER_STEPS.magnet, '#f9a8d4'],
        power.rush > 0 && ['rush', power.rush / POWER_STEPS.rush, '#fde047']
    ].filter(Boolean);
    let px = gap;
    ctx.textAlign = 'left';
    ctx.font = getCanvasFont(12, 'bold');
    for (const [key, left, color, extra = ''] of active) {
        const label = getPlatformerText(key) + extra;
        const w = ctx.measureText(label).width + 24;
        panel(ctx, px, gap + h + 8, w, 30);
        ctx.fillStyle = color;
        ctx.fillText(label, px + 12, gap + h + 21);
        ctx.fillRect(px + 12, gap + h + 31, (w - 24) * left, 2);
        px += w + 8;
        if (width < 700) bottom = Math.max(bottom, gap + h + 38);
    }

    if (gameState.hint) {
        ctx.globalAlpha = Math.min(1, gameState.hint.timer / 40);
        ctx.font = getCanvasFont(14, 'bold');
        const w = Math.min(width - 24, ctx.measureText(gameState.hint.text).width + 36);
        panel(ctx, (width - w) / 2, height * 0.3, w, 38);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(gameState.hint.text, width / 2, height * 0.3 + 19, w - 24);
    }
    ctx.restore();
    return bottom;
}
