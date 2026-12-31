import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import AdminLayout from './AdminLayout';
import { useContent } from '../../utils/ContentContext';
import LoadError from '../LoadError';
import { shortcutHint, useAdminShortcuts } from '../../utils/adminShortcuts';
import '../../konami-admin.css';
import { confirmAction, notify } from '../../utils/adminDialog';
import { CHASES, SCENERIES, TILE_GROUPS } from '../../platformer/tiles';
import { MAX_HEIGHT, MAX_WIDTH, MIN_HEIGHT, readLevel, saveLevel } from '../../platformer/world';
import LevelCanvas from './konami/LevelCanvas';
import { clearLevel, copyBox, eraseBox, fillBox, fillFloor, moveBox, newLevel, paint, pasteBox, resizeLevel } from './konami/levelEdits';
import Konami from '../Konami';

const ZOOMS = [12, 16, 20, 26, 32, 42];
const UNDO_STEPS = 80;

const PieceIcon = ({ children, filled }) => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
        {children}
    </svg>
);

const TOOL_DEFS = [
    { id: 'P', key: 'spawnPoint', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="7" r="4"/><path d="M5.5 21v-2a7 7 0 0 1 13 0v2"/></svg> },
    { id: '#', key: 'groundBlock', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="18" height="18" rx="2"/></svg> },
    { id: 'C', key: 'coin', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/></svg> },
    { id: 'E', key: 'enemy', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="18" height="14" x="3" y="6" rx="2"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/></svg> },
    { id: 'F', key: 'finishFlag', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg> },
    { id: 'K', key: 'checkpoint', icon: <PieceIcon><path d="M6 22V3h13v9H6"/></PieceIcon> },
    { id: '=', key: 'thinPlatform', icon: <PieceIcon filled><path d="M2 9h20v5H2z"/></PieceIcon> },
    { id: 'H', key: 'movingPlatform', icon: <PieceIcon><path d="M2 12h20M6 8l-4 4 4 4M18 8l4 4-4 4"/></PieceIcon> },
    { id: 'V', key: 'liftPlatform', icon: <PieceIcon><path d="M12 2v20M8 6l4-4 4 4M8 18l4 4 4-4"/></PieceIcon> },
    { id: 'B', key: 'crumblingPlatform', icon: <PieceIcon><path d="M2 7h20v5H2zM9 7l2 5M16 7l-2 5M6 17v3M12 16v5M18 17v3"/></PieceIcon> },
    { id: 'S', key: 'spring', icon: <PieceIcon><path d="M5 3h14M7 7l10 3-10 4 10 3-10 4"/></PieceIcon> },
    { id: 'X', key: 'crate', icon: <PieceIcon><path d="M3 3h18v18H3zM3 3l18 18M21 3L3 21"/></PieceIcon> },
    { id: '%', key: 'earth', icon: <PieceIcon><path d="M3 3h18v18H3zM7 8h2M14 7h3M10 13h3M6 17h2M16 16h2"/></PieceIcon> },
    { id: 'M', key: 'steel', icon: <PieceIcon><path d="M3 3h18v18H3zM7 7h.01M17 7h.01M7 17h.01M17 17h.01"/></PieceIcon> },
    { id: 'O', key: 'barrel', icon: <PieceIcon><path d="M5 3h14v18H5zM5 8h14M5 16h14"/></PieceIcon> },
    { id: '4', key: 'bombAbility', icon: <PieceIcon><path d="M10 22a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM14 9l4-4M18 5h3"/></PieceIcon> },
    { id: '5', key: 'spearAbility', icon: <PieceIcon><path d="M2 12h14M15 7l7 5-7 5z"/></PieceIcon> },
    { id: '6', key: 'drillAbility', icon: <PieceIcon><path d="M4 4l17 8-17 8zM9 7v10M14 9v6"/></PieceIcon> },
    { id: '^', key: 'spikes', icon: <PieceIcon filled><path d="M1 21L6 6l4 15zM9 21l4-15 4 15zM16 21l3-15 4 15z"/></PieceIcon> },
    { id: 'W', key: 'flyer', icon: <PieceIcon><path d="M8 9h8v9H8zM8 11L2 6v7zM16 11l6-5v7z"/></PieceIcon> },
    { id: 'R', key: 'charger', icon: <PieceIcon><path d="M11 6h10v12H11zM2 8h6M1 12h7M2 16h6"/></PieceIcon> },
    { id: 'Z', key: 'spikyEnemy', icon: <PieceIcon><path d="M3 12h18v8H3zM3 12l3-8 3 8 3-8 3 8 3-8 3 8"/></PieceIcon> },
    { id: 'G', key: 'gem', icon: <PieceIcon><path d="M6 3h12l4 6-10 13L2 9zM2 9h20"/></PieceIcon> },
    { id: '1', key: 'shieldPower', icon: <PieceIcon><path d="M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5z"/></PieceIcon> },
    { id: '2', key: 'magnetPower', icon: <PieceIcon><path d="M4 3h5v9a3 3 0 0 0 6 0V3h5v9a8 8 0 0 1-16 0zM4 8h5M15 8h5"/></PieceIcon> },
    { id: '3', key: 'rushPower', icon: <PieceIcon><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></PieceIcon> },
    { id: '.', key: 'eraser', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/></svg> },
];

const IconButton = ({ label, path, ...rest }) => (
    <button type="button" className="konami-icon-btn" aria-label={label} title={label} {...rest}>
        <PieceIcon><path d={path} strokeLinecap="round"/></PieceIcon>
    </button>
);

// Selects and moves existing cells instead of drawing one, so it is not a cell type
const SELECT_TOOL = { id: 'SELECT', key: 'selectGroup', titleKey: 'selectGroupTitle', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" strokeDasharray="3 3"/><path d="m14 14 5-5m-4 0h4v4"/></svg> };

// Moves the view instead of drawing; the first choice on touch screens
const PAN_TOOL = { id: 'PAN', key: 'panTool', titleKey: 'panToolTitle', icon: <PieceIcon><path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/></PieceIcon> };

const TOOL_BY_ID = Object.fromEntries(TOOL_DEFS.map((tool) => [tool.id, tool]));
const isDrawingTool = (id) => id in TOOL_BY_ID;

// A number that can be typed freely and counts once it is in range
const SizeInput = ({ value, min, max, onChange, ...rest }) => {
    const [text, setText] = useState(String(value));
    useEffect(() => setText(String(value)), [value]);
    const commit = () => {
        const size = Math.round(Number(text));
        if (!Number.isFinite(size) || text.trim() === '') return setText(String(value));
        const fitted = Math.max(min, Math.min(max, size));
        setText(String(fitted));
        if (fitted !== value) onChange(fitted);
        return undefined;
    };
    return (
        <input type="number" min={min} max={max} value={text} {...rest}
            onChange={(e) => setText(e.target.value)} onBlur={commit}
            onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />
    );
};

const KonamiAdmin = () => {
    const { t, formatNumber } = useContent();
    const [levels, setLevels] = useState([]);
    const [activeLevelIdx, setActiveLevelIdx] = useState(0);
    const [activeTool, setActiveTool] = useState(() => (window.matchMedia?.('(pointer: coarse)').matches ? 'PAN' : '#'));
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [selection, setSelection] = useState(null); // { rMin, rMax, cMin, cMax }
    const [zoom, setZoom] = useState(26);
    const lastBlock = useRef('#');
    const clipboard = useRef(null);
    // Undo and redo, for each level by its id
    const history = useRef({});
    const [, showHistory] = useState(0);

    const currentLevel = levels[activeLevelIdx] || levels[0] || null;
    const past = history.current[currentLevel?.id] || { undo: [], redo: [] };

    useEffect(() => setSelection(null), [activeLevelIdx]);

    const chooseTool = (id) => {
        if (isDrawingTool(id) && id !== '.') lastBlock.current = id;
        setActiveTool(id);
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
            setLevels(saved.map((lvl, idx) => readLevel({
                ...lvl,
                id: lvl.id || `level-${idx + 1}`,
                name: lvl.name || t('editor.levelNumber', { n: formatNumber(idx + 1) })
            })));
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

    // Settings of the level: name, scenery, chase
    const handleSettingChange = (field, value) => {
        const level = { ...currentLevel, [field]: value };
        if (!value && field !== 'name') delete level[field];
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

    const levelName = (level, idx) => level.name || t('editor.levelNumber', { n: formatNumber(idx + 1) });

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
                {/* Level Navigation Tabs & Actions */}
                <div className="konami-admin-topbar">
                    <div className="konami-levels-nav">
                        {levels.map((lvl, idx) => (
                            <div key={lvl.id || idx} className={`konami-tab-item ${idx === activeLevelIdx ? 'active' : ''}`}>
                                <button
                                    type="button"
                                    className="konami-level-tab"
                                    onClick={() => setActiveLevelIdx(idx)}
                                >
                                    {lvl.name || t('editor.levelNumber', { n: formatNumber(idx + 1) })}
                                </button>
                                <button
                                    type="button"
                                    className="konami-tab-delete"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteLevel(idx);
                                    }}
                                    title={t('editor.deleteLevelTitle').replace('{name}', lvl.name || t('editor.levelNumber', { n: formatNumber(idx + 1) }))}
                                >
                                    ×
                                </button>
                            </div>
                        ))}
                        <button
                            type="button"
                            className="konami-add-level-btn"
                            onClick={handleAddLevel}
                            title={t('editor.addNewLevelTitle')}
                        >
                            {t('editor.addLevel')}
                        </button>
                    </div>

                    <div className="konami-topbar-actions">
                        <button
                            type="button"
                            className="konami-bulk-btn konami-play-btn"
                            onClick={() => setPlayedLevel(currentLevel)}
                            disabled={!currentLevel}
                            title={t('editor.playLevelTitle')}
                        >
                            <PieceIcon filled><path d="M6 3l15 9-15 9z"/></PieceIcon>
                            <span>{t('editor.playLevel')}</span>
                        </button>
                        <button
                            type="button"
                            className="konami-delete-btn"
                            onClick={() => handleDeleteLevel(activeLevelIdx)}
                            disabled={saving || !currentLevel}
                            title={currentLevel ? t('editor.deleteLevelTitle').replace('{name}', levelName(currentLevel, activeLevelIdx)) : t('editor.noLevelSelected')}
                        >
                            {t('editor.deleteLevel')}
                        </button>
                        <button
                            type="button"
                            className="konami-save-btn"
                            data-shortcut="save"
                            onClick={handleSave}
                            disabled={saving || !currentLevel}
                            title={currentLevel ? t('editor.saveLevelTitle').replace('{name}', levelName(currentLevel, activeLevelIdx)) : t('editor.noLevelSelected')}
                        >
                            {saving ? t('editor.saving') : t('editor.saveLevel')}
                        </button>
                    </div>
                </div>

                {/* Empty State when no custom levels exist */}
                {levels.length === 0 && (
                    <p className="admin-empty">{t('admin.noCustomLevels')}</p>
                )}

                {/* Level Metadata & Tools Panel */}
                {currentLevel && (
                    <div className="konami-toolbar-panel">
                        {/* Level settings, with the actions that change the whole level */}
                        <div className="konami-toolbar-row">
                            <div className="konami-meta-controls">
                                <label className="konami-input-group">
                                    <span>{t('editor.nameLabel')}</span>
                                    <input
                                        type="text"
                                        value={currentLevel.name || ''}
                                        onChange={(e) => handleSettingChange('name', e.target.value)}
                                        style={{ width: '130px' }}
                                    />
                                </label>

                                <label className="konami-input-group">
                                    <span>{t('editor.widthLabel')}</span>
                                    <SizeInput
                                        value={currentLevel.width}
                                        min={10}
                                        max={MAX_WIDTH}
                                        onChange={(width) => change((l) => resizeLevel(l, width, l.height))}
                                        style={{ width: '85px' }}
                                        title={t('editor.widthTitle')}
                                    />
                                </label>

                                <label className="konami-input-group">
                                    <span>{t('editor.heightLabel')}</span>
                                    <SizeInput
                                        value={currentLevel.height}
                                        min={MIN_HEIGHT}
                                        max={MAX_HEIGHT}
                                        onChange={(height) => change((l) => resizeLevel(l, l.width, height))}
                                        style={{ width: '75px' }}
                                        title={t('editor.heightTitle')}
                                    />
                                </label>

                                <label className="konami-input-group">
                                    <span>{t('editor.sceneryLabel')}</span>
                                    <select value={currentLevel.scenery || ''} onChange={(e) => handleSettingChange('scenery', e.target.value)}>
                                        <option value="">{t('editor.sceneryAuto')}</option>
                                        {SCENERIES.map((name) => (
                                            <option key={name} value={name}>{t(`editor.scenery_${name}`)}</option>
                                        ))}
                                    </select>
                                </label>

                                <label className="konami-input-group" title={t('editor.chaseTitle')}>
                                    <span>{t('editor.chaseLabel')}</span>
                                    <select value={currentLevel.chase || 'off'} onChange={(e) => handleSettingChange('chase', e.target.value === 'off' ? '' : e.target.value)}>
                                        {CHASES.map((name) => (
                                            <option key={name} value={name}>{t(`editor.chase_${name}`)}</option>
                                        ))}
                                    </select>
                                </label>

                            </div>

                            <div className="konami-level-actions" role="group" aria-label={t('editor.bulkActions')}>
                                <button
                                    type="button"
                                    className="konami-bulk-btn"
                                    onClick={() => change(fillFloor)}
                                    title={t('editor.fillBottomTitle')}
                                >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M4 19h16M4 15h16M4 11h16"/>
                                    </svg>
                                    <span>{t('editor.fillFloor')}</span>
                                </button>
                                <button
                                    type="button"
                                    className="konami-bulk-btn konami-bulk-btn-danger"
                                    onClick={handleClearLevel}
                                    title={t('editor.clearAllTitle')}
                                >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                                    </svg>
                                    <span>{t('editor.clear')}</span>
                                </button>
                            </div>
                        </div>

                        {/* Drawing tools: one is always active */}
                        <div className="konami-palettes" role="group" aria-label={t('editor.tools')}>
                            {TILE_GROUPS.map((group, i) => (
                                <div key={group.key} className="konami-palette-group" role="group" aria-label={t(`editor.${group.key}`)}>
                                    <span className="konami-palette-label" aria-hidden="true">{t(`editor.${group.key}`)}</span>
                                    <div className="konami-palette">
                                        {[...(i === 0 ? [SELECT_TOOL, PAN_TOOL] : []), ...group.tiles.map((id) => TOOL_BY_ID[id])].map((tool) => (
                                            <button
                                                key={tool.id}
                                                type="button"
                                                className={`konami-tool-btn ${activeTool === tool.id ? 'active' : ''}`}
                                                aria-pressed={activeTool === tool.id}
                                                onClick={() => chooseTool(tool.id)}
                                                title={tool.titleKey ? t(`editor.${tool.titleKey}`) : undefined}
                                            >
                                                {tool.icon}
                                                <span>{t(`editor.${tool.key}`)}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {currentLevel && (
                    <div className="konami-stage">
                        <div className="konami-stage-bar">
                            <div className="konami-stage-group">
                                <IconButton label={`${t('editor.undo')} (${shortcutHint('konami.undo')})`} onClick={undo} disabled={past.undo.length === 0} path="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
                                <IconButton label={`${t('editor.redo')} (${shortcutHint('konami.redo')})`} onClick={redo} disabled={past.redo.length === 0} path="M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />
                                <IconButton label={t('editor.zoomOut')} onClick={() => setZoom(ZOOMS[ZOOMS.indexOf(zoom) - 1])} disabled={zoom === ZOOMS[0]} path="M5 12h14" />
                                <IconButton label={t('editor.zoomIn')} onClick={() => setZoom(ZOOMS[ZOOMS.indexOf(zoom) + 1])} disabled={zoom === ZOOMS[ZOOMS.length - 1]} path="M5 12h14M12 5v14" />
                            </div>
                            {selection ? (
                                <div className="konami-stage-group" role="group" aria-label={t('editor.selectGroup')}>
                                    <span className="konami-stage-note" role="status">
                                        {t('editor.groupSelectedCount', {
                                            w: formatNumber(selection.cMax - selection.cMin + 1),
                                            h: formatNumber(selection.rMax - selection.rMin + 1)
                                        })}
                                    </span>
                                    <button type="button" className="konami-bulk-btn" title={t('editor.fillSelectionTitle')} onClick={() => change((l) => fillBox(l, selection, lastBlock.current))}>
                                        {TOOL_BY_ID[lastBlock.current].icon}<span>{t('editor.fillGroup')}</span>
                                    </button>
                                    <button type="button" className="konami-bulk-btn" title={shortcutHint('konami.duplicate')} onClick={duplicate}>{t('editor.duplicate')}</button>
                                    <button type="button" className="konami-bulk-btn konami-bulk-btn-danger" title={t('editor.clearSelectionTitle')} onClick={eraseSelection}>{t('editor.clearGroup')}</button>
                                    <button type="button" className="konami-bulk-btn" title={shortcutHint('konami.deselect')} onClick={() => setSelection(null)}>{t('editor.deselect')}</button>
                                </div>
                            ) : <span className="konami-stage-note">{t(activeTool === 'SELECT' ? 'editor.selectHint' : activeTool === 'PAN' ? 'editor.panHint' : 'editor.drawHint')}</span>}
                        </div>
                        <LevelCanvas
                            key={currentLevel.id}
                            level={currentLevel}
                            levelIndex={activeLevelIdx}
                            zoom={zoom}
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
                    </div>
                )}

                {playedLevel && createPortal(
                    <div className="konami-play-overlay" ref={playRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('editor.playLevel')}>
                        <Konami testLevel={playedLevel} />
                        <button type="button" className="konami-play-close" onClick={() => setPlayedLevel(null)}>
                            {t('editor.stopPlaying')}
                        </button>
                    </div>,
                    document.body
                )}
            </div>
        </AdminLayout>
    );
};

export default KonamiAdmin;
