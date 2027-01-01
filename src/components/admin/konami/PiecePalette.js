import React, { useState } from 'react';
import { TILE_GROUPS } from '../../../platformer/tiles';
import { PIECE_KEYS } from './pieces';

/** The pieces to draw with, one kind at a time, and what the one pointed at or chosen is for. */
const PiecePalette = ({ chosen, drawing, onChoose, t }) => {
    const [pointedAt, setPointedAt] = useState(null);
    const [openKind, setOpenKind] = useState(() => TILE_GROUPS.find(({ tiles }) => tiles.includes(chosen)).key);
    const shown = pointedAt || chosen;
    return (
        <section className="konami-pieces" aria-label={t('editor.pieces')}>
            <div className="konami-piece-kinds" role="group" aria-label={t('editor.pieces')}>
                {TILE_GROUPS.map(({ key }) => (
                    <button key={key} type="button" className={`konami-piece-kind${openKind === key ? ' open' : ''}`}
                        aria-pressed={openKind === key} onClick={() => setOpenKind(key)}>
                        {t(`editor.${key}`)}
                    </button>
                ))}
            </div>
            {/* Every kind is laid out in the same place, so that the level under it never moves */}
            <div className="konami-piece-rows" onMouseLeave={() => setPointedAt(null)}>
                {TILE_GROUPS.map(({ key, tiles }) => (
                    <div key={key} className={`konami-piece-row${openKind === key ? ' open' : ''}`} role="group" aria-label={t(`editor.${key}`)}>
                        {tiles.map((id) => (
                            <button
                                key={id}
                                type="button"
                                className={`konami-piece${chosen === id ? ' chosen' : ''}${chosen === id && drawing ? ' active' : ''}`}
                                aria-pressed={chosen === id && drawing}
                                onClick={() => onChoose(id)}
                                onMouseEnter={() => setPointedAt(id)}
                                onFocus={(e) => { if (e.target.matches(':focus-visible')) setPointedAt(id); }}
                                onBlur={() => setPointedAt(null)}
                            >
                                {t(`editor.${PIECE_KEYS[id]}`)}
                            </button>
                        ))}
                    </div>
                ))}
            </div>
            <p className="konami-piece-note" aria-live="polite">
                <strong>{t(`editor.${PIECE_KEYS[shown]}`)}</strong>
                <span>{t(`editor.about_${PIECE_KEYS[shown]}`)}</span>
            </p>
        </section>
    );
};

export default PiecePalette;
