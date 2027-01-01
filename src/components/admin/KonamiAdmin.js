import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import AdminLayout from './AdminLayout';
import { useContent } from '../../utils/ContentContext';
import LoadError from '../LoadError';
import { shortcutHint, useAdminShortcuts } from '../../utils/adminShortcuts';
import '../../konami-admin.css';
import { confirmAction, notify } from '../../utils/adminDialog';
import { readLevel, saveLevel } from '../../platformer/world';
import LevelCanvas from './konami/LevelCanvas';
import LevelSettings from './konami/LevelSettings';
import PiecePalette from './konami/PiecePalette';
import { isPiece } from './konami/pieces';
import { clearLevel, copyBox, eraseBox, fillBox, fillFloor, moveBox, newLevel, paint, pasteBox, resizeLevel } from './konami/levelEdits';
import Konami from '../Konami';

const ZOOMS = [12, 16, 24, 32, 48];
const UNDO_STEPS = 80;

const Glyph = ({ path, filled }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={path}/>
    </svg>
);

const IconButton = ({ label, path, ...rest }) => (
    <button type="button" className="konami-icon-btn" aria-label={label} title={label} {...rest}>
        <Glyph path={path}/>
    </button>
);

// What dragging over the level does. DRAW goes with the piece used last; '.' draws nothing over what is there
const MODES = [
    { id: 'DRAW', key: 'draw', path: 'M4 20l1-5L16 4l4 4L9 19z', titleKey: 'drawTitle', hintKey: 'drawHint' },
    { id: '.', key: 'eraser', path: 'M8 20h12M5 14l8-9 6 6-8 9H8z', titleKey: 'eraserTitle', hintKey: 'eraseHint' },
    { id: 'SELECT', key: 'selectGroup', path: 'M4 8V4h4M12 4h0M16 4h4v4M20 12h0M20 16v4h-4M12 20h0M8 20H4v-4M4 12h0', titleKey: 'selectHint', hintKey: 'selectHint' },
    { id: 'PAN', key: 'panTool', path: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3', titleKey: 'panToolTitle', hintKey: 'panHint' } // the first choice on touch screens
];

const KonamiAdmin = () => {
    const { t, formatNumber, language } = useContent();
    const [levels, setLevels] = useState([]);
    const [activeLevelIdx, setActiveLevelIdx] = useState(0);
    const [activeTool, setActiveTool] = useState(() => (window.matchMedia?.('(pointer: coarse)').matches ? 'PAN' : '#'));
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [selection, setSelection] = useState(null); // { rMin, rMax, cMin, cMax }
    const [zoom, setZoom] = useState(() => (window.innerWidth < 900 ? 24 : 32));
    const [fitZoom, setFitZoom] = useState(0); // at which the level fills the page (LevelCanvas.js)
    const shownZoom = Math.max(zoom, fitZoom);
    const lastBlock = useRef('#');
    const clipboard = useRef(null);
    // Undo and redo, for each level by its id
    const history = useRef({});
    const [, showHistory] = useState(0);

    const currentLevel = levels[activeLevelIdx] || levels[0] || null;
    const past = history.current[currentLevel?.id] || { undo: [], redo: [] };

    useEffect(() => setSelection(null), [activeLevelIdx]);

    const mode = MODES.find((m) => m.id === activeTool) || MODES[0];
    const [settingsOpen, setSettingsOpen] = useState(false);
    // Each level as it was last saved, by its id
    const [savedLevels, setSavedLevels] = useState({});
    const isChanged = (level) => savedLevels[level.id] !== level;
    const anyChanged = levels.some(isChanged);
    useEffect(() => {
        if (!anyChanged) return undefined;
        const ask = (e) => e.preventDefault();
        window.addEventListener('beforeunload', ask);
        return () => window.removeEventListener('beforeunload', ask);
    }, [anyChanged]);

    const chooseTool = (id) => {
        if (isPiece(id)) lastBlock.current = id;
        setActiveTool(id === 'DRAW' ? lastBlock.current : id);
    };

    const replaceLevel = (level) => setLevels((prev) => prev.map((l) => (l.id === level.id ? level : l)));

    /** Notes how the level is now, so the next change can be undone. */
    const remember = () => {
        if (!currentLevel) return;
        history.current[currentLevel.id] = { undo: [...past.undo, currentLevel].slice(-UNDO_STEPS), redo: [] };
        showHistory((n) => n + 1);
    };

    const change = (edit) => {
        remember();
        setLevels((prev) => prev.map((l) => (l.id === currentLevel.id ? edit(l) : l)));
    };

    const travel = (from, to) => {
        if (!currentLevel || past[from].length === 0) return false;
        const level = past[from][past[from].length - 1];
        history.current[currentLevel.id] = { ...past, [from]: past[from].slice(0, -1), [to]: [...past[to], currentLevel] };
        replaceLevel(level);
        setSelection(null);
        showHistory((n) => n + 1);
        return true;
    };
    const undo = () => travel('undo', 'redo');
    const redo = () => travel('redo', 'undo');

    // While a stroke is drawn it is one step to undo: LevelCanvas calls remember() at its start
    const draw = (cells, tool) => setLevels((prev) => prev.map((l) => (l.id === currentLevel.id ? paint(l, cells, tool) : l)));

    const moveSelection = (dr, dc) => {
        const { rMin, rMax, cMin, cMax } = selection;
        const r = Math.max(-rMin, Math.min(currentLevel.height - 1 - rMax, dr));
        const c = Math.max(-cMin, Math.min(currentLevel.width - 1 - cMax, dc));
        if (!r && !c) return;
        change((l) => moveBox(l, selection, r, c));
        setSelection({ rMin: rMin + r, rMax: rMax + r, cMin: cMin + c, cMax: cMax + c });
    };

    const duplicate = () => {
        if (!selection || !currentLevel) return false;
        const wide = selection.cMax - selection.cMin + 1;
        const cMin = Math.min(selection.cMax + 1, currentLevel.width - wide);
        const piece = copyBox(currentLevel, selection);
        change((l) => pasteBox(l, piece, selection.rMin, cMin));
        setSelection({ ...selection, cMin, cMax: cMin + wide - 1 });
        return true;
    };

    const paste = () => {
        const piece = clipboard.current;
        if (!piece || !currentLevel) return false;
        const high = piece.ground.length;
        const wide = piece.ground[0].length;
        const rMin = Math.max(0, Math.min(selection?.rMin ?? 0, currentLevel.height - high));
        const cMin = Math.max(0, Math.min(selection?.cMin ?? 0, currentLevel.width - wide));
        change((l) => pasteBox(l, piece, rMin, cMin));
        setSelection({ rMin, cMin, rMax: Math.min(currentLevel.height, rMin + high) - 1, cMax: Math.min(currentLevel.width, cMin + wide) - 1 });
        setActiveTool('SELECT');
        return true;
    };

    const eraseSelection = () => {
        if (!selection) return false;
        change((l) => eraseBox(l, selection));
        return true;
    };

    // Keys live in src/utils/adminShortcuts.js
    const NUDGE = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    useAdminShortcuts({
        'konami.undo': undo,
        'konami.redo': redo,
        'konami.copy': () => {
            if (!selection || !currentLevel) return false;
            clipboard.current = copyBox(currentLevel, selection);
            return true;
        },
        'konami.paste': paste,
        'konami.duplicate': duplicate,
        'konami.deselect': () => {
            if (!selection) return false;
            setSelection(null);
            return true;
        },
        'konami.delete': eraseSelection,
        'konami.nudge': (event) => {
            if (!selection || !NUDGE[event.key]) return false;
            moveSelection(...NUDGE[event.key]);
            return true;
        }
    });

    const showToast = (message, type = 'success') => notify(message, { type });

    // Once: a change of language must not throw away what has been drawn
    const fetchLevels = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/konami/levels', { credentials: 'include' });
            if (!res.ok) throw new Error('load failed');
            const data = await res.json();
            const saved = Array.isArray(data) ? data : [];
            history.current = {};
            const read = saved.map((lvl, idx) => readLevel({
                ...lvl,
                id: lvl.id || `level-${idx + 1}`,
                name: lvl.name || t('editor.levelNumber', { n: formatNumber(idx + 1) })
            }));
            setLevels(read);
            setSavedLevels(Object.fromEntries(read.map((level) => [level.id, level])));
            setLoadFailed(false);
        } catch (err) {
            console.error(t('logs.levelsLoadError'), err);
            setLoadFailed(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchLevels();
    }, [fetchLevels]);

    // Settings of the level: name, scenery, chase, story
    const handleSettingChange = (field, value) => {
        const level = { ...currentLevel, [field]: value };
        if (!value && value !== 0 && field !== 'name') delete level[field];
        replaceLevel(level);
    };

    // Play the level as it is on screen, saved or not
    const [playedLevel, setPlayedLevel] = useState(null);
    const playRef = useRef(null);
    useEffect(() => {
        if (!playedLevel) return undefined;
        const opener = document.activeElement;
        // The game has the keyboard: page shortcuts wait, and Space must not press the button again
        document.body.setAttribute('data-admin-dialog', '');
        document.documentElement.classList.add('konami-playing');
        playRef.current?.focus();
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setPlayedLevel(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            document.body.removeAttribute('data-admin-dialog');
            document.documentElement.classList.remove('konami-playing');
            opener?.focus?.();
        };
    }, [playedLevel]);

    const handleClearLevel = async () => {
        if (!(await confirmAction(t('editor.confirmClearObstacles'), { confirmLabel: t('admin.dialog.clear') }))) return;
        change(clearLevel);
    };

    const handleAddLevel = () => {
        setLevels((prev) => [...prev, newLevel(`level-${Date.now()}`, t('editor.levelNumber', { n: formatNumber(prev.length + 1) }))]);
        setActiveLevelIdx(levels.length);
    };

    // Delete Level (auto-persists only the selected level)
    const handleDeleteLevel = async (idx = activeLevelIdx) => {
        const levelToDelete = levels[idx] || currentLevel;
        if (!levelToDelete) return;

        const levelName = levelToDelete.name || t('editor.levelNumber', { n: formatNumber(idx + 1) });
        if (!(await confirmAction(t('editor.confirmDeleteLevel'), { itemName: levelName }))) return;

        const updatedLocal = levels.filter((_, i) => i !== idx);
        setLevels(updatedLocal);
        setActiveLevelIdx(prev => Math.max(0, Math.min(prev, updatedLocal.length - 1)));

        // Auto-save deletion immediately to API so changes are permanent
        setSaving(true);
        try {
            let persisted = [];
            try {
                const fetchRes = await fetch('/api/konami/levels', { credentials: 'include' });
                if (fetchRes.ok) {
                    const data = await fetchRes.json();
                    if (Array.isArray(data)) persisted = data;
                }
            } catch (fetchErr) {
                persisted = levels.map(saveLevel);
            }

            const targetId = levelToDelete.id;
            const updatedPersisted = persisted.filter((lvl, i) => {
                if (targetId && lvl.id) return lvl.id !== targetId;
                return i !== idx;
            });

            const res = await fetch('/api/konami/levels', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ levels: updatedPersisted })
            });

            if (res.ok) {
                showToast(updatedPersisted.length === 0 ? t('editor.allDeletedInfiniteActive') : t('editor.levelDeletedToast').replace('{name}', levelName));
            } else {
                showToast(t('editor.failedSaveDeletion'), 'error');
            }
        } catch (err) {
            console.error(t('logs.levelDeleteError'), err);
            showToast(t('editor.networkErrorDeleting'), 'error');
        } finally {
            setSaving(false);
        }
    };

    // Save only currently selected level to API
    const handleSave = async () => {
        if (!currentLevel) return;
        setSaving(true);
        try {
            let persisted = [];
            try {
                const fetchRes = await fetch('/api/konami/levels', { credentials: 'include' });
                if (fetchRes.ok) {
                    const data = await fetchRes.json();
                    if (Array.isArray(data)) persisted = data;
                }
            } catch (fetchErr) {
                persisted = levels.map(saveLevel);
            }

            let updated = [...persisted];
            const targetId = currentLevel.id;
            const existingIdx = updated.findIndex((lvl, i) => (targetId && lvl.id === targetId) || i === activeLevelIdx);

            if (existingIdx >= 0) {
                updated[existingIdx] = saveLevel(currentLevel);
            } else if (activeLevelIdx < updated.length) {
                updated[activeLevelIdx] = saveLevel(currentLevel);
            } else {
                updated.push(saveLevel(currentLevel));
            }

            const res = await fetch('/api/konami/levels', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ levels: updated })
            });

            if (res.ok) {
                setSavedLevels((prev) => ({ ...prev, [currentLevel.id]: currentLevel }));
                const levelName = currentLevel.name || t('editor.levelNumber', { n: formatNumber(activeLevelIdx + 1) });
                showToast(t('editor.levelSavedSuccess').replace('{name}', levelName));
            } else {
                const err = await res.json().catch(() => ({}));
                showToast(t('editor.networkErrorSaving'), 'error');
            }
        } catch (err) {
            console.error(t('logs.levelSaveError'), err);
            showToast(t('editor.networkErrorSaving'), 'error');
        } finally {
            setSaving(false);
        }
    };

    const levelName = (level, idx) => (language === 'kn' && level.nameKn) || level.name || t('editor.levelNumber', { n: formatNumber(idx + 1) });

    if (loading) {
        return (
            <AdminLayout title={t('editor.title')}>
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    {t('editor.loadingLevels')}
                </div>
            </AdminLayout>
        );
    }

    if (loadFailed) {
        return (
            <AdminLayout title={t('editor.title')}>
                <LoadError centered message={t('editor.failedLoadLevels')} onRetry={fetchLevels} />
            </AdminLayout>
        );
    }

    return (
        <AdminLayout title={t('editor.title')}>
            <div className="konami-admin-shell">
                {/* Which level, and what is done with it */}
                <div className="konami-bar">
                    <div className="konami-level-picker">
                        <IconButton label={t('editor.previousLevel')} path="M15 5l-7 7 7 7" onClick={() => setActiveLevelIdx(activeLevelIdx - 1)} disabled={activeLevelIdx <= 0} />
                        <select value={currentLevel ? activeLevelIdx : ''} onChange={(e) => setActiveLevelIdx(Number(e.target.value))} disabled={!currentLevel} aria-label={t('editor.chooseLevel')}>
                            {levels.map((level, idx) => {
                                const name = `${formatNumber(idx + 1)}. ${levelName(level, idx)}`;
                                return <option key={level.id || idx} value={idx}>{isChanged(level) ? t('editor.notSavedName', { name }) : name}</option>;
                            })}
                        </select>
                        <IconButton label={t('editor.nextLevel')} path="M9 5l7 7-7 7" onClick={() => setActiveLevelIdx(activeLevelIdx + 1)} disabled={activeLevelIdx >= levels.length - 1} />
                        <button type="button" className="konami-bulk-btn" onClick={handleAddLevel} title={t('editor.addNewLevelTitle')}>
                            <Glyph path="M5 12h14M12 5v14"/>
                            <span>{t('editor.addLevel')}</span>
                        </button>
                    </div>
                    {currentLevel && (
                        <div className="konami-bar-actions">
                            <span className="konami-unsaved" role="status">{isChanged(currentLevel) ? t('editor.notSaved') : ''}</span>
                            <button type="button" className={`konami-bulk-btn${settingsOpen ? ' open' : ''}`} onClick={() => setSettingsOpen(!settingsOpen)} aria-expanded={settingsOpen} aria-controls="konami-settings">
                                <Glyph path="M4 7h10M18 7h2M4 17h2M10 17h10M14 4.5v5M6 14.5v5"/>
                                <span>{t('editor.settings')}</span>
                            </button>
                            <button type="button" className="konami-bulk-btn" onClick={() => setPlayedLevel(currentLevel)} title={t('editor.playLevelTitle')}>
                                <Glyph filled path="M7 4l13 8-13 8z"/>
                                <span>{t('editor.playLevel')}</span>
                            </button>
                            <button type="button" className="konami-save-btn" data-shortcut="save" onClick={handleSave} disabled={saving}
                                title={`${t('editor.saveLevelTitle').replace('{name}', levelName(currentLevel, activeLevelIdx))} (${shortcutHint('konami.save')})`}>
                                {saving ? t('editor.saving') : t('editor.saveLevel')}
                            </button>
                        </div>
                    )}
                </div>

                {levels.length === 0 && (
                    <p className="admin-empty">{t('admin.noCustomLevels')}</p>
                )}

                {currentLevel && settingsOpen && (
                    <LevelSettings
                        id="konami-settings"
                        level={currentLevel}
                        isLast={activeLevelIdx === levels.length - 1}
                        saving={saving}
                        onChange={handleSettingChange}
                        onResize={(width, height) => change((l) => resizeLevel(l, width, height))}
                        onFillFloor={() => change(fillFloor)}
                        onClear={handleClearLevel}
                        onDelete={() => handleDeleteLevel(activeLevelIdx)}
                        t={t}
                        formatNumber={formatNumber}
                    />
                )}

                {/* The pieces beside the level, so that both are in view */}
                {currentLevel && (
                    <div className="konami-workspace">
                        <PiecePalette chosen={lastBlock.current} drawing={activeTool === lastBlock.current} onChoose={chooseTool} t={t} />
                        <div className="konami-stage">
                            <div className="konami-stage-bar">
                                <div className="konami-modes" role="group" aria-label={t('editor.tools')}>
                                    {MODES.map((m) => (
                                        <button key={m.id} type="button" className={`konami-mode-btn${mode === m ? ' active' : ''}`}
                                            aria-pressed={mode === m} onClick={() => chooseTool(m.id)} title={t(`editor.${m.titleKey}`)}>
                                            <Glyph path={m.path}/>
                                            <span>{t(`editor.${m.key}`)}</span>
                                        </button>
                                    ))}
                                </div>
                                <div className="konami-stage-group" role="group" aria-label={t('editor.view')}>
                                    <IconButton label={`${t('editor.undo')} (${shortcutHint('konami.undo')})`} onClick={undo} disabled={past.undo.length === 0} path="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
                                    <IconButton label={`${t('editor.redo')} (${shortcutHint('konami.redo')})`} onClick={redo} disabled={past.redo.length === 0} path="M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />
                                    <IconButton label={t('editor.zoomOut')} onClick={() => setZoom(ZOOMS.filter((z) => z < shownZoom).pop())} disabled={shownZoom <= Math.max(fitZoom, ZOOMS[0])} path="M5 12h14" />
                                    <IconButton label={t('editor.zoomIn')} onClick={() => setZoom(ZOOMS.find((z) => z > shownZoom))} disabled={shownZoom >= ZOOMS[ZOOMS.length - 1]} path="M5 12h14M12 5v14" />
                                </div>
                            </div>
                            <LevelCanvas
                                key={currentLevel.id}
                                level={currentLevel}
                                levelIndex={activeLevelIdx}
                                zoom={zoom}
                                onFit={setFitZoom}
                                tool={activeTool}
                                selection={selection}
                                playing={Boolean(playedLevel)}
                                onStrokeStart={remember}
                                onPaint={draw}
                                onSelect={setSelection}
                                onMove={moveSelection}
                                label={t('editor.canvasLabel', { name: levelName(currentLevel, activeLevelIdx) })}
                                formatNumber={formatNumber}
                            />
                            {/* Under the level, and always as high, so that it stays where it is */}
                            <div className="konami-stage-foot">
                                {selection ? (
                                    <div className="konami-stage-group" role="group" aria-label={t('editor.selectGroup')}>
                                        <span className="konami-stage-note" role="status">
                                            {t('editor.groupSelectedCount', {
                                                w: formatNumber(selection.cMax - selection.cMin + 1),
                                                h: formatNumber(selection.rMax - selection.rMin + 1)
                                            })}
                                        </span>
                                        <button type="button" className="konami-bulk-btn" title={t('editor.fillSelectionTitle')} onClick={() => change((l) => fillBox(l, selection, lastBlock.current))}>
                                            {t('editor.fillGroup')}
                                        </button>
                                        <button type="button" className="konami-bulk-btn" title={shortcutHint('konami.duplicate')} onClick={duplicate}>{t('editor.duplicate')}</button>
                                        <button type="button" className="konami-bulk-btn konami-bulk-btn-danger" title={t('editor.clearSelectionTitle')} onClick={eraseSelection}>{t('editor.clearGroup')}</button>
                                        <button type="button" className="konami-bulk-btn" title={shortcutHint('konami.deselect')} onClick={() => setSelection(null)}>{t('editor.deselect')}</button>
                                    </div>
                                ) : <span className="konami-stage-note">{t(`editor.${mode.hintKey}`)}</span>}
                            </div>
                        </div>
                    </div>
                )}

                {playedLevel && createPortal(
                    <div className="konami-play-overlay" ref={playRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('editor.playLevel')}>
                        <Konami testLevel={playedLevel}>
                            <button type="button" className="konami-play-close" onClick={() => setPlayedLevel(null)}>
                                {t('editor.stopPlaying')}
                            </button>
                        </Konami>
                    </div>,
                    document.body
                )}
            </div>
        </AdminLayout>
    );
};

export default KonamiAdmin;
