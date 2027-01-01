import React, { useEffect, useRef } from 'react';
import { formatNumber, gameState } from '../platformer/model';
import { COINS_PER_LIFE } from '../platformer/physics';
import { KEY_NAMES } from '../platformer/hud';
import { ironBox, leverSprite, plateSprite, sign } from '../platformer/sprites';

/** A picture from the game, two pixels for each of its dots. */
const Picture = ({ of }) => (
    <img src={of.toDataURL()} width={of.width * 2} height={of.height * 2} alt=""/>
);

// On touch screens each move shows the button that does it (touchIcons: from Konami.js)
const Keys = ({ move, touchIcons }) => {
    if (gameState.controls === 'touch') return touchIcons[move].map((icon, i) => <kbd key={i}>{icon}</kbd>);
    return KEY_NAMES[gameState.controls][move].slice(1, -1).split(' ').map((key) => <kbd key={key}>{key}</kbd>);
};

/** What everything in the game is and does, over the paused game. Opened with the i in the status bar. */
const KonamiInfo = ({ t, language, touchIcons, onClose }) => {
    const closeRef = useRef(null);
    const boxRef = useRef(null);

    useEffect(() => {
        closeRef.current?.focus();
        // The game (and the level editor behind it) must not hear keys meant for the panel
        const onKey = (e) => {
            e.stopImmediatePropagation();
            if (e.code === 'Escape' || (e.code === 'KeyI' && !e.repeat)) {
                e.preventDefault();
                onClose();
            } else if (e.key === 'Tab') {
                e.preventDefault(); // Close is the only button
                closeRef.current?.focus();
            } else if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(e.code)) {
                e.preventDefault();
                const step = e.code.startsWith('Page') ? 300 : 60;
                boxRef.current?.scrollBy({ top: e.code.endsWith('Down') ? step : -step });
            }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [onClose]);

    const text = (key) => t(`platformer.${key}`).replace('{count}', formatNumber(COINS_PER_LIFE, language));
    const keys = (move) => <Keys move={move} touchIcons={touchIcons}/>;
    const groups = [
        ['infoControls', [
            [keys('move'), 'infoMove'],
            [keys('jump'), 'infoJump'],
            [keys('climb'), 'infoClimb'],
            [keys('dash'), 'infoDash'],
            [keys('pound'), 'infoPound'],
            [keys('ability'), 'infoAbility'],
            ...(gameState.controls === 'touch' ? [] : [[<kbd>P</kbd>, 'infoPause'], [<kbd>M</kbd>, 'infoSound'], [<kbd>I</kbd>, 'infoTitle']])
        ]],
        ['infoItems', [
            [<Picture of={sign('heart')}/>, 'infoLives'],
            [<Picture of={sign('coin')}/>, 'infoCoins'],
            [<Picture of={sign('bomb')}/>, 'infoBomb'],
            [<Picture of={sign('spear')}/>, 'infoSpear'],
            [<Picture of={sign('drill')}/>, 'infoDrill'],
            [<Picture of={sign('shield')}/>, 'infoShield'],
            [<Picture of={sign('magnet')}/>, 'infoMagnet'],
            [<Picture of={sign('rush')}/>, 'infoRush']
        ]],
        ['infoPuzzles', [
            [<Picture of={leverSprite('red', -1)}/>, 'infoLever'],
            [<Picture of={plateSprite('blue', false)}/>, 'infoPlate'],
            [<Picture of={ironBox()}/>, 'infoBox'],
            [<Picture of={sign('leaves')}/>, 'infoLeaves'],
            [<Picture of={sign('lamps')}/>, 'infoLamps'],
            [<Picture of={sign('load')}/>, 'infoLoad'],
            [<Picture of={sign('captives')}/>, 'infoCaptives'],
            [<Picture of={sign('guardian')}/>, 'infoGuardian'],
            [<Picture of={sign('rope')}/>, 'infoRope'],
            [<Picture of={sign('elephant')}/>, 'infoElephant']
        ]]
    ];

    return (
        <div className="konami-info-shade" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="konami-info" role="dialog" aria-modal="true" aria-labelledby="konami-info-title">
                <h2 id="konami-info-title">{text('infoTitle')}</h2>
                <div className="konami-info-body" ref={boxRef}>
                    {groups.map(([title, rows]) => (
                        <section key={title} className={title}>
                            <h3>{text(title)}</h3>
                            <ul>
                                {rows.map(([mark, key]) => (
                                    <li key={key}><span className="konami-info-mark">{mark}</span><span>{text(key)}</span></li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
                <button type="button" ref={closeRef} onClick={onClose}>{text('resumeBtn')}</button>
            </div>
        </div>
    );
};

export default KonamiInfo;
