// Extensible Action & Text Alert Registry for Platformer
// Centralizes all event-driven in-game banners, floating text particles, and notifications.
import { addTextParticle, getPlatformerText, gameState } from './model.js';

/**
 * Enumeration of all discrete game events/actions that can trigger text alerts.
 * To extend, simply add a new action key here and define its template in GAME_ALERTS.
 */
export const ALERT_ACTIONS = {
    // 1. Hazards
    ENEMY_HIT: 'ENEMY_HIT',
    SPIKE_HIT: 'SPIKE_HIT',
    WALL_HIT: 'WALL_HIT',
    BLAST_HIT: 'BLAST_HIT',
    ARROW_HIT: 'ARROW_HIT',
    FALL_CHASM: 'FALL_CHASM',

    // 2. Level & Progression Milestones
    STAGE_CLEARED: 'STAGE_CLEARED',
    LEVEL_CLEARED: 'LEVEL_CLEARED',

    // 3. Endgame States
    GAME_WIN: 'GAME_WIN'
};

/** The banner and floating text for losing a life. */
const lostLife = (key) => ({
    particle: () => ({ text: getPlatformerText('lostLife'), color: '#F5A08F' }),
    banner: ({ lives }) => ({
        text: getPlatformerText(key, {
            lives, heartUnit: getPlatformerText(lives === 1 ? 'heartSingle' : 'heartsPlural')
        }),
        type: 'danger',
        timer: 210
    })
});

/**
 * Action Alert Configuration Map
 * Defines banners, floating text particles, colors, and durations for each action.
 */
export const GAME_ALERTS = {
    [ALERT_ACTIONS.ENEMY_HIT]: lostLife('hitByBugBanner'),
    [ALERT_ACTIONS.SPIKE_HIT]: lostLife('hitSpikesBanner'),
    [ALERT_ACTIONS.WALL_HIT]: lostLife('caughtByWallBanner'),
    [ALERT_ACTIONS.BLAST_HIT]: lostLife('hitByBlastBanner'),
    [ALERT_ACTIONS.ARROW_HIT]: lostLife('hitByArrowBanner'),
    [ALERT_ACTIONS.FALL_CHASM]: lostLife('fellIntoChasmBanner'),

    [ALERT_ACTIONS.STAGE_CLEARED]: {
        particle: (ctx) => ({
            text: getPlatformerText(ctx.restoredHeart ? 'stageRewardLife' : 'stageReward'),
            color: '#F2C96B'
        }),
        banner: (ctx) => ({
            text: getPlatformerText('stageClearedBanner', { stage: ctx.stage || 1 }),
            subText: ctx.restoredHeart
                ? getPlatformerText('heartRestoredSub')
                : getPlatformerText('fullHealthSub'),
            type: 'success',
            timer: 270
        })
    },

    [ALERT_ACTIONS.LEVEL_CLEARED]: {
        banner: (ctx) => ({
            text: getPlatformerText('levelClearedBanner', { level: ctx.levelNum }),
            subText: ctx.nextLevelName
                ? getPlatformerText('upNextSub', { name: ctx.nextLevelName })
                : getPlatformerText('headingToNextSub'),
            type: 'success',
            timer: 270
        })
    },

    [ALERT_ACTIONS.GAME_WIN]: {
        particle: () => ({
            text: getPlatformerText('victoryParticle'),
            color: '#F2C96B'
        })
    }
};

/**
 * Triggers a configured text alert (banner and/or floating particle) for a given action.
 * @param {string} action - One of ALERT_ACTIONS
 * @param {object} context - Action-specific payload (e.g. { x, y, lives, stage, levelNum })
 */
export function triggerAlert(action, context = {}) {
    const config = GAME_ALERTS[action];
    if (!config) return;

    // Trigger on-screen banner alert if defined
    if (config.banner) {
        gameState.milestoneBanner = config.banner(context);
    }

    // Trigger floating text particle if coordinates and particle template are defined
    if (config.particle && typeof context.x === 'number' && typeof context.y === 'number') {
        const p = config.particle(context);
        addTextParticle(context.x, context.y, p.text, p.color);
    }
}
