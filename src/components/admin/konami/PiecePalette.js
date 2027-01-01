import React, { useState } from 'react';
import { TILE_GROUPS } from '../../../platformer/tiles';
import { PIECE_KEYS } from './pieces';

/** The pieces to draw with, by kind, and what the one pointed at or chosen is for. */
const PiecePalette = ({ chosen, drawing, onChoose, t }) => {
    const [pointedAt, setPointedAt] = useState(null);
    const shown = pointedAt || chosen;
    return (
        <aside className="konami-pieces" aria-label={t('editor.pieces')}>
            <p className="konami-piece-note" aria-live="polite">
                <strong>{t(`editor.${PIECE_KEYS[shown]}`)}</strong>
                <span>{t(`editor.about_${PIECE_KEYS[shown]}`)}</span>
            </p>
            <div className="konami-piece-groups" onMouseLeave={() => setPointedAt(null)}>
                {TILE_GROUPS.map(({ key, tiles }) => (
                    <div key={key} className="konami-piece-group" role="group" aria-label={t(`editor.${key}`)}>
                        <span className="konami-piece-kind" aria-hidden="true">{t(`editor.${key}`)}</span>
                        <div className="konami-piece-row">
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
                    </div>
                ))}
            </div>
        </aside>
    );
};

export default PiecePalette;
