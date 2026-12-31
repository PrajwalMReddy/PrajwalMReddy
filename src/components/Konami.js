import React, { useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { useContent } from '../utils/ContentContext';
import { setPlatformerLocale, startPlatformer, stopPlatformer } from '../platformer/controller';
import { syncCoinsWithCode } from '../platformer/model';
import '../konami-game.css';

// Touch screens get buttons that press the same keys as a keyboard
const TOUCH_KEYS = [
    { code: 'ArrowLeft', label: 'touchLeft', path: 'M15 4l-8 8 8 8' },
    { code: 'ArrowRight', label: 'touchRight', path: 'M9 4l8 8-8 8' },
    { code: 'KeyS', label: 'touchPound', path: 'M12 3v13M6 11l6 6 6-6M4 21h16' },
    { code: 'KeyX', label: 'touchDash', path: 'M4 5l7 7-7 7M12 5l7 7-7 7' },
    { code: 'KeyC', label: 'touchAbility', path: 'M11 21a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15 8l4-4M19 4h2' },
    { code: 'Space', label: 'touchJump', path: 'M12 21V5M5 11l7-7 7 7' }
];

const TouchKeys = ({ t }) => {
    const send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));
    return (
        <div className="konami-touch-keys">
            {TOUCH_KEYS.map(({ code, label, path }) => (
                <button
                    key={code}
                    type="button"
                    aria-label={t(`platformer.${label}`)}
                    onPointerDown={(e) => {
                        e.preventDefault();
                        e.currentTarget.setPointerCapture(e.pointerId);
                        send('keydown', code);
                    }}
                    onPointerUp={() => send('keyup', code)}
                    onPointerCancel={() => send('keyup', code)}
                    onContextMenu={(e) => e.preventDefault()}
                >
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>
                </button>
            ))}
        </div>
    );
};

// testLevel: play just this level, from the level editor
const Konami = ({ testLevel = null }) => {
    const { t, language } = useContent();
    const { code } = useParams();
    const canvasRef = useRef(null);

    useEffect(() => {
        if (!testLevel) {
            syncCoinsWithCode(code);
            document.title = t('pageTitles.konami');
        }
        const canvas = canvasRef.current;
        if (!canvas) return;

        startPlatformer(canvas, {
            language,
            t,
            displayText: t('platformer.loading'),
            testLevel
        });

        return () => {
            stopPlatformer();
        };
    }, [code, testLevel]);

    useEffect(() => {
        setPlatformerLocale(language, t);
        if (!testLevel) document.title = t('pageTitles.konami');
    }, [language, t, testLevel]);

    return (
        <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', background: '#1e1e1e' }}>
            <canvas
                id="konami-canvas"
                ref={canvasRef}
                style={{ display: 'block', width: '100vw', height: '100vh' }}
            />
            <TouchKeys t={t} />
        </div>
    );
};

export default Konami;
