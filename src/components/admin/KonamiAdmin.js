import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import AdminLayout from './AdminLayout';
import { useContent } from '../../utils/ContentContext';
import LoadError from '../LoadError';
import { shortcutHint, useAdminShortcuts } from '../../utils/adminShortcuts';
import '../../konami-admin.css';
import { confirmAction, notify } from '../../utils/adminDialog';
import { CHASES, SCENERIES, TILE_GROUPS } from '../../platformer/tiles';
import { READY_LEVELS } from '../../platformer/setPieces';
import Konami from '../Konami';

const GRID_HEIGHT = 16;
const DEFAULT_WIDTH = 40;

const PieceIcon = ({ children, filled }) => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
        {children}
    </svg>
);

const TOOL_DEFS = [
    { id: 'P', key: 'spawnPoint', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="7" r="4"/><path d="M5.5 21v-2a7 7 0 0 1 13 0v2"/></svg>, className: 'konami-cell-spawn' },
    { id: '#', key: 'groundBlock', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>, className: 'konami-cell-block' },
    { id: 'C', key: 'coin', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/></svg>, className: 'konami-cell-coin' },
    { id: 'E', key: 'enemy', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="18" height="14" x="3" y="6" rx="2"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/></svg>, className: 'konami-cell-enemy' },
    { id: 'F', key: 'finishFlag', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>, className: 'konami-cell-flag' },
    // Drawn in the grid with their own icon (konami-cell-piece)
    { id: 'K', key: 'checkpoint', tone: 'success', icon: <PieceIcon><path d="M6 22V3h13v9H6"/></PieceIcon> },
    { id: '=', key: 'thinPlatform', tone: 'ground', icon: <PieceIcon filled><path d="M2 9h20v5H2z"/></PieceIcon> },
    { id: 'H', key: 'movingPlatform', tone: 'info', icon: <PieceIcon><path d="M2 12h20M6 8l-4 4 4 4M18 8l4 4-4 4"/></PieceIcon> },
    { id: 'V', key: 'liftPlatform', tone: 'info', icon: <PieceIcon><path d="M12 2v20M8 6l4-4 4 4M8 18l4 4 4-4"/></PieceIcon> },
    { id: 'B', key: 'crumblingPlatform', tone: 'ground', icon: <PieceIcon><path d="M2 7h20v5H2zM9 7l2 5M16 7l-2 5M6 17v3M12 16v5M18 17v3"/></PieceIcon> },
    { id: 'S', key: 'spring', tone: 'info', icon: <PieceIcon><path d="M5 3h14M7 7l10 3-10 4 10 3-10 4"/></PieceIcon> },
    { id: 'X', key: 'crate', tone: 'ground', icon: <PieceIcon><path d="M3 3h18v18H3zM3 3l18 18M21 3L3 21"/></PieceIcon> },
    { id: '^', key: 'spikes', tone: 'danger', icon: <PieceIcon filled><path d="M1 21L6 6l4 15zM9 21l4-15 4 15zM16 21l3-15 4 15z"/></PieceIcon> },
    { id: 'W', key: 'flyer', tone: 'danger', icon: <PieceIcon><path d="M8 9h8v9H8zM8 11L2 6v7zM16 11l6-5v7z"/></PieceIcon> },
    { id: 'R', key: 'charger', tone: 'danger', icon: <PieceIcon><path d="M11 6h10v12H11zM2 8h6M1 12h7M2 16h6"/></PieceIcon> },
    { id: 'Z', key: 'spikyEnemy', tone: 'danger', icon: <PieceIcon><path d="M3 12h18v8H3zM3 12l3-8 3 8 3-8 3 8 3-8 3 8"/></PieceIcon> },
    { id: 'G', key: 'gem', tone: 'violet', icon: <PieceIcon><path d="M6 3h12l4 6-10 13L2 9zM2 9h20"/></PieceIcon> },
    { id: '1', key: 'shieldPower', tone: 'violet', icon: <PieceIcon><path d="M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5z"/></PieceIcon> },
    { id: '2', key: 'magnetPower', tone: 'violet', icon: <PieceIcon><path d="M4 3h5v9a3 3 0 0 0 6 0V3h5v9a8 8 0 0 1-16 0zM4 8h5M15 8h5"/></PieceIcon> },
    { id: '3', key: 'rushPower', tone: 'violet', icon: <PieceIcon><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></PieceIcon> },
    { id: '.', key: 'eraser', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/></svg>, className: 'konami-cell-empty' },
];

// Selects and moves existing cells instead of drawing one, so it is not a cell type
const SELECT_TOOL = { id: 'SELECT', key: 'selectGroup', titleKey: 'selectGroupTitle', icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" strokeDasharray="3 3"/><path d="m14 14 5-5m-4 0h4v4"/></svg> };

const TOOL_BY_ID = Object.fromEntries(TOOL_DEFS.map((tool) => [tool.id, tool]));

function createDefaultGrid(width = DEFAULT_WIDTH) {
    const grid = [];
    for (let r = 0; r < GRID_HEIGHT; r++) {
        const row = [];
        for (let c = 0; c < width; c++) {
            // Default bottom row is ground, spawn at (2, 14), flag at (width - 3, 14)
            if (r === GRID_HEIGHT - 1) {
                row.push('#');
            } else if (r === GRID_HEIGHT - 2 && c === 2) {
                row.push('P');
            } else if (r === GRID_HEIGHT - 2 && c === width - 3) {
                row.push('F');
            } else {
                row.push('.');
            }
        }
        grid.push(row);
    }
    return grid;
}

const KonamiAdmin = () => {
    const { t, formatNumber } = useContent();
    const [levels, setLevels] = useState([]);
    const [activeLevelIdx, setActiveLevelIdx] = useState(0);
    const [activeTool, setActiveTool] = useState(TOOL_DEFS[0].id);
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [widthInput, setWidthInput] = useState('');
    const [selectedGroup, setSelectedGroup] = useState(null);
    const [marqueeSelection, setMarqueeSelection] = useState(null);
    const [groupDragPreview, setGroupDragPreview] = useState(null);

    const currentLevel = levels.length > 0 ? (levels[activeLevelIdx] || levels[0] || null) : null;

    const marqueeStartCell = useRef(null);
    const isMarqueeActive = useRef(false);
    const groupDragAnchor = useRef(null);
    const isDraggingGroup = useRef(false);
    const selectedGroupRef = useRef(null);
    const groupDragPreviewRef = useRef(null);
    const isMouseDown = useRef(false);

    useEffect(() => {
        selectedGroupRef.current = selectedGroup;
    }, [selectedGroup]);

    // Reset selection when switching levels
    useEffect(() => {
        setSelectedGroup(null);
        selectedGroupRef.current = null;
        setMarqueeSelection(null);
        setGroupDragPreview(null);
        groupDragPreviewRef.current = null;
    }, [activeLevelIdx]);

    const moveGroup = useCallback((group, deltaR, deltaC) => {
        if (!group || (deltaR === 0 && deltaC === 0)) return;

        setLevels((prevLevels) => {
            const updatedLevels = [...prevLevels];
            const level = { ...updatedLevels[activeLevelIdx] };
            if (!level) return prevLevels;
            const newGrid = level.grid.map((row) => [...row]);

            const elements = [];
            for (let r = group.rMin; r <= group.rMax; r++) {
                for (let c = group.cMin; c <= group.cMax; c++) {
                    const char = newGrid[r][c];
                    if (char && char !== '.') {
                        elements.push({ r, c, char });
                        newGrid[r][c] = '.';
                    }
                }
            }

            elements.forEach(({ r, c, char }) => {
                const targetR = r + deltaR;
                const targetC = c + deltaC;
                if (targetR >= 0 && targetR < GRID_HEIGHT && targetC >= 0 && targetC < level.width) {
                    newGrid[targetR][targetC] = char;
                }
            });

            level.grid = newGrid;
            updatedLevels[activeLevelIdx] = level;
            return updatedLevels;
        });

        const maxW = (levels[activeLevelIdx] ? levels[activeLevelIdx].width : DEFAULT_WIDTH);
        const minDeltaR = -group.rMin;
        const maxDeltaR = GRID_HEIGHT - 1 - group.rMax;
        const minDeltaC = -group.cMin;
        const maxDeltaC = maxW - 1 - group.cMax;

        const clampedDeltaR = Math.max(minDeltaR, Math.min(maxDeltaR, deltaR));
        const clampedDeltaC = Math.max(minDeltaC, Math.min(maxDeltaC, deltaC));

        const newGroup = {
            rMin: group.rMin + clampedDeltaR,
            rMax: group.rMax + clampedDeltaR,
            cMin: group.cMin + clampedDeltaC,
            cMax: group.cMax + clampedDeltaC,
        };
        setSelectedGroup(newGroup);
        selectedGroupRef.current = newGroup;
    }, [activeLevelIdx, levels]);

    const handleFillSelection = useCallback((fillChar = '#') => {
        const currGroup = selectedGroupRef.current || selectedGroup;
        if (!currentLevel || !currGroup) return;
        const tool = (activeTool && activeTool !== 'SELECT') ? activeTool : fillChar;
        setLevels(prevLevels => {
            const updated = [...prevLevels];
            const level = { ...updated[activeLevelIdx] };
            if (!level) return prevLevels;
            const newGrid = level.grid.map(row => [...row]);
            for (let r = currGroup.rMin; r <= currGroup.rMax; r++) {
                for (let c = currGroup.cMin; c <= currGroup.cMax; c++) {
                    if (tool === 'P' || tool === 'F') {
                        for (let gr = 0; gr < GRID_HEIGHT; gr++) {
                            for (let gc = 0; gc < level.width; gc++) {
                                if (newGrid[gr][gc] === tool) newGrid[gr][gc] = '.';
                            }
                        }
                    }
                    newGrid[r][c] = tool;
                }
            }
            level.grid = newGrid;
            updated[activeLevelIdx] = level;
            return updated;
        });
    }, [currentLevel, selectedGroup, activeTool, activeLevelIdx]);

    const handleClearSelection = useCallback(() => {
        const currGroup = selectedGroupRef.current || selectedGroup;
        if (!currentLevel || !currGroup) return;
        setLevels(prevLevels => {
            const updated = [...prevLevels];
            const level = { ...updated[activeLevelIdx] };
            if (!level) return prevLevels;
            const newGrid = level.grid.map(row => [...row]);
            for (let r = currGroup.rMin; r <= currGroup.rMax; r++) {
                for (let c = currGroup.cMin; c <= currGroup.cMax; c++) {
                    newGrid[r][c] = '.';
                }
            }
            level.grid = newGrid;
            updated[activeLevelIdx] = level;
            return updated;
        });
    }, [currentLevel, selectedGroup, activeLevelIdx]);

    // Global mouseup to commit marquee or group drag
    useEffect(() => {
        const handleMouseUp = () => {
            isMouseDown.current = false;
            if (isMarqueeActive.current) {
                isMarqueeActive.current = false;
                marqueeStartCell.current = null;
                setMarqueeSelection((curr) => {
                    if (curr) {
                        setSelectedGroup(curr);
                        selectedGroupRef.current = curr;
                    }
                    return null;
                });
            } else if (isDraggingGroup.current) {
                isDraggingGroup.current = false;
                groupDragAnchor.current = null;
                const preview = groupDragPreviewRef.current;
                const currGroup = selectedGroupRef.current;
                if (preview && currGroup && (preview.deltaR !== 0 || preview.deltaC !== 0)) {
                    moveGroup(currGroup, preview.deltaR, preview.deltaC);
                }
                groupDragPreviewRef.current = null;
                setGroupDragPreview(null);
            }
        };
        window.addEventListener('mouseup', handleMouseUp);
        return () => window.removeEventListener('mouseup', handleMouseUp);
    }, [moveGroup]);

    // Keyboard shortcuts for the selected group; keys live in src/utils/adminShortcuts.js.
    const KONAMI_NUDGE = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    useAdminShortcuts({
        'konami.deselect': () => {
            if (!selectedGroupRef.current) return false;
            setSelectedGroup(null);
            selectedGroupRef.current = null;
            setMarqueeSelection(null);
            return true;
        },
        'konami.delete': () => {
            if (!selectedGroupRef.current) return false;
            handleClearSelection();
            return true;
        },
        'konami.nudge': (event) => {
            const currGroup = selectedGroupRef.current;
            if (!currGroup || !KONAMI_NUDGE[event.key]) return false;
            const [deltaR, deltaC] = KONAMI_NUDGE[event.key];
            moveGroup(currGroup, deltaR, deltaC);
            return true;
        },
    });

    const showToast = (message, type = 'success') => notify(message, { type });

    // Load levels from API
    const fetchLevels = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/konami/levels', { credentials: 'include' });
            if (!res.ok) throw new Error('load failed');
            const data = await res.json();
            const saved = Array.isArray(data) ? data : [];
            setLevels(saved.map((lvl, idx) => {
                let g = lvl.grid || lvl.map;
                const w = lvl.width || (Array.isArray(g) && g[0] ? g[0].length : DEFAULT_WIDTH);
                if (Array.isArray(g) && g.length === GRID_HEIGHT) {
                    g = g.map(row => (typeof row === 'string' ? row.split('') : [...row]));
                } else {
                    g = createDefaultGrid(w);
                }
                return {
                    ...lvl,
                    id: lvl.id || `level-${idx + 1}`,
                    name: lvl.name || `${t('editor.nameLabel')} ${idx + 1}`,
                    width: w,
                    height: GRID_HEIGHT,
                    grid: g
                };
            }));
            setLoadFailed(false);
        } catch (err) {
            console.error(t('logs.levelsLoadError'), err);
            setLoadFailed(true);
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        fetchLevels();
    }, [fetchLevels]);

    // Sync input value when switching levels or on initial load
    useEffect(() => {
        if (currentLevel) {
            setWidthInput(String(currentLevel.width || DEFAULT_WIDTH));
        }
    }, [activeLevelIdx, currentLevel?.width]);

    // Apply cell change
    const setCell = (rowIdx, colIdx, toolId) => {
        if (!currentLevel) return;

        setLevels(prevLevels => {
            const updatedLevels = [...prevLevels];
            const level = { ...updatedLevels[activeLevelIdx] };
            const newGrid = level.grid.map(row => [...row]);

            if (toolId === 'P' || toolId === 'F') {
                for (let r = 0; r < GRID_HEIGHT; r++) {
                    for (let c = 0; c < level.width; c++) {
                        if (newGrid[r][c] === toolId) {
                            newGrid[r][c] = '.';
                        }
                    }
                }
            }

            newGrid[rowIdx][colIdx] = toolId;
            level.grid = newGrid;
            updatedLevels[activeLevelIdx] = level;
            return updatedLevels;
        });
    };

    // Cell interactions
    const handleCellMouseDown = (r, c, e) => {
        e.preventDefault();
        isMouseDown.current = true;

        const currGroup = selectedGroupRef.current;

        // 1. If clicking inside existing selection, ALWAYS initiate group drag
        if (
            currGroup &&
            r >= currGroup.rMin &&
            r <= currGroup.rMax &&
            c >= currGroup.cMin &&
            c <= currGroup.cMax
        ) {
            isDraggingGroup.current = true;
            groupDragAnchor.current = { r, c };
            const initialPreview = { deltaR: 0, deltaC: 0 };
            groupDragPreviewRef.current = initialPreview;
            setGroupDragPreview(initialPreview);
            return;
        }

        // 2. If SELECT tool or shiftKey, start new marquee selection box
        if (activeTool === 'SELECT' || e.shiftKey) {
            isMarqueeActive.current = true;
            marqueeStartCell.current = { r, c };
            setMarqueeSelection({ rMin: r, rMax: r, cMin: c, cMax: c });
            setSelectedGroup(null);
            selectedGroupRef.current = null;
            return;
        }

        // 3. Otherwise normal painting: deselect group if any, and set cell
        if (currGroup) {
            setSelectedGroup(null);
            selectedGroupRef.current = null;
        }
        const tool = e.button === 2 ? '.' : activeTool; // Right-click erases
        setCell(r, c, tool);
    };

    const handleCellMouseEnter = (r, c, e) => {
        if (!isMouseDown.current) return;

        if (isDraggingGroup.current && groupDragAnchor.current) {
            const currGroup = selectedGroupRef.current;
            if (currGroup) {
                const maxW = (currentLevel ? currentLevel.width : DEFAULT_WIDTH);
                const desiredDeltaR = r - groupDragAnchor.current.r;
                const desiredDeltaC = c - groupDragAnchor.current.c;

                const minDeltaR = -currGroup.rMin;
                const maxDeltaR = GRID_HEIGHT - 1 - currGroup.rMax;
                const minDeltaC = -currGroup.cMin;
                const maxDeltaC = maxW - 1 - currGroup.cMax;

                const deltaR = Math.max(minDeltaR, Math.min(maxDeltaR, desiredDeltaR));
                const deltaC = Math.max(minDeltaC, Math.min(maxDeltaC, desiredDeltaC));

                const nextPreview = { deltaR, deltaC };
                groupDragPreviewRef.current = nextPreview;
                setGroupDragPreview(nextPreview);
            }
            return;
        }

        if (isMarqueeActive.current && marqueeStartCell.current) {
            const rMin = Math.min(marqueeStartCell.current.r, r);
            const rMax = Math.max(marqueeStartCell.current.r, r);
            const cMin = Math.min(marqueeStartCell.current.c, c);
            const cMax = Math.max(marqueeStartCell.current.c, c);
            setMarqueeSelection({ rMin, rMax, cMin, cMax });
            return;
        }

        if (activeTool === 'SELECT') {
            return;
        }

        const tool = e.buttons === 2 ? '.' : activeTool;
        setCell(r, c, tool);
    };

    // Width changer: allows any custom width
    const applyWidth = (newWidth) => {
        const width = Math.max(1, parseInt(newWidth, 10) || 1);
        setLevels(prevLevels => {
            const updated = [...prevLevels];
            const level = { ...updated[activeLevelIdx] };
            if (!level) return prevLevels;
            const oldWidth = level.width;
            const newGrid = [];

            for (let r = 0; r < GRID_HEIGHT; r++) {
                const oldRow = level.grid[r] || [];
                const newRow = [];
                for (let c = 0; c < width; c++) {
                    if (c < oldWidth) {
                        newRow.push(oldRow[c] || '.');
                    } else {
                        // Pad with ground on bottom row, empty on other rows
                        newRow.push(r === GRID_HEIGHT - 1 ? '#' : '.');
                    }
                }
                newGrid.push(newRow);
            }

            // Ensure spawn P and flag F exist within the new boundary
            let hasSpawn = false;
            let hasFlag = false;
            for (let r = 0; r < GRID_HEIGHT; r++) {
                for (let c = 0; c < width; c++) {
                    if (newGrid[r][c] === 'P') hasSpawn = true;
                    if (newGrid[r][c] === 'F') hasFlag = true;
                }
            }
            if (!hasSpawn && GRID_HEIGHT >= 2) {
                const spawnCol = Math.min(2, width - 1);
                newGrid[GRID_HEIGHT - 2][spawnCol] = 'P';
            }
            if (!hasFlag && width > 1 && GRID_HEIGHT >= 2) {
                const flagCol = width - 1;
                newGrid[GRID_HEIGHT - 2][flagCol] = 'F';
            }

            level.width = width;
            level.grid = newGrid;
            updated[activeLevelIdx] = level;
            return updated;
        });
    };

    const handleWidthInputChange = (e) => {
        const val = e.target.value;
        setWidthInput(val);
        const parsed = parseInt(val, 10);
        if (!isNaN(parsed) && parsed >= 1) {
            applyWidth(parsed);
        }
    };

    const handleWidthInputBlur = () => {
        const parsed = parseInt(widthInput, 10);
        if (isNaN(parsed) || parsed < 1) {
            setWidthInput(String(currentLevel ? currentLevel.width : DEFAULT_WIDTH));
        } else {
            applyWidth(parsed);
            setWidthInput(String(parsed));
        }
    };

    const handleWidthInputKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.target.blur();
        }
    };

    // Settings of the level: scenery, chase, pits
    const handleSettingChange = (field, value) => {
        setLevels(prev => {
            const updated = [...prev];
            const level = { ...updated[activeLevelIdx], [field]: value };
            if (!value) delete level[field];
            updated[activeLevelIdx] = level;
            return updated;
        });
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

    // Rename level
    const handleNameChange = (name) => {
        setLevels(prev => {
            const updated = [...prev];
            updated[activeLevelIdx] = { ...updated[activeLevelIdx], name };
            return updated;
        });
    };

    // Quick helpers
    const handleFillBottomRow = () => {
        if (!currentLevel) return;
        setLevels(prev => {
            const updated = [...prev];
            const level = { ...updated[activeLevelIdx] };
            const newGrid = level.grid.map((row, r) =>
                r === GRID_HEIGHT - 1 ? Array(level.width).fill('#') : [...row]
            );
            level.grid = newGrid;
            updated[activeLevelIdx] = level;
            return updated;
        });
    };

    const handleClearLevel = async () => {
        if (!(await confirmAction(t('editor.confirmClearObstacles'), { confirmLabel: t('admin.dialog.clear') }))) return;
        setLevels(prev => {
            const updated = [...prev];
            const level = { ...updated[activeLevelIdx] };
            const newGrid = [];
            for (let r = 0; r < GRID_HEIGHT; r++) {
                if (r === GRID_HEIGHT - 1) {
                    newGrid.push(Array(level.width).fill('#'));
                } else if (r === GRID_HEIGHT - 2) {
                    const row = Array(level.width).fill('.');
                    row[2] = 'P';
                    row[Math.max(3, level.width - 3)] = 'F';
                    newGrid.push(row);
                } else {
                    newGrid.push(Array(level.width).fill('.'));
                }
            }
            level.grid = newGrid;
            updated[activeLevelIdx] = level;
            return updated;
        });
    };

    // Add Level
    const handleAddLevel = () => {
        const nextNum = levels.length + 1;
        const newLevel = {
            id: `level-${Date.now()}`,
            name: `${t('editor.nameLabel')} ${nextNum}`,
            width: DEFAULT_WIDTH,
            height: GRID_HEIGHT,
            pits: true,
            grid: createDefaultGrid(DEFAULT_WIDTH)
        };
        setLevels(prev => [...prev, newLevel]);
        setActiveLevelIdx(levels.length);
    };

    const handleAddReadyLevel = (key) => {
        const ready = READY_LEVELS.find((level) => level.key === key);
        if (!ready) return;
        const { key: _, ...level } = ready;
        setLevels(prev => [...prev, {
            ...level,
            id: `level-${Date.now()}`,
            name: t(`editor.ready_${key}`),
            grid: level.grid.map((row) => [...row])
        }]);
        setActiveLevelIdx(levels.length);
    };

    // Delete Level (auto-persists only the selected level)
    const handleDeleteLevel = async (idx = activeLevelIdx) => {
        const levelToDelete = levels[idx] || currentLevel;
        if (!levelToDelete) return;

        const levelName = levelToDelete.name || `${t('editor.nameLabel')} ${idx + 1}`;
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
                persisted = levels;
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
                persisted = levels;
            }

            let updated = [...persisted];
            const targetId = currentLevel.id;
            const existingIdx = updated.findIndex((lvl, i) => (targetId && lvl.id === targetId) || i === activeLevelIdx);

            if (existingIdx >= 0) {
                updated[existingIdx] = currentLevel;
            } else if (activeLevelIdx < updated.length) {
                updated[activeLevelIdx] = currentLevel;
            } else {
                updated.push(currentLevel);
            }

            const res = await fetch('/api/konami/levels', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ levels: updated })
            });

            if (res.ok) {
                const levelName = currentLevel.name || `${t('editor.nameLabel')} ${activeLevelIdx + 1}`;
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
                                    {lvl.name || `${t('editor.nameLabel')} ${idx + 1}`}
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
                        <select
                            className="konami-add-level-btn"
                            value=""
                            onChange={(e) => handleAddReadyLevel(e.target.value)}
                            aria-label={t('editor.addReadyLevel')}
                        >
                            <option value="" disabled>{t('editor.addReadyLevel')}</option>
                            {READY_LEVELS.map(({ key }) => (
                                <option key={key} value={key}>{t(`editor.ready_${key}`)}</option>
                            ))}
                        </select>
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
                            title={currentLevel ? t('editor.deleteLevelTitle').replace('{name}', currentLevel.name || 'this level') : t('editor.noLevelSelected')}
                        >
                            {t('editor.deleteLevel')}
                        </button>
                        <button
                            type="button"
                            className="konami-save-btn"
                            data-shortcut="save"
                            onClick={handleSave}
                            disabled={saving || !currentLevel}
                            title={currentLevel ? t('editor.saveLevelTitle').replace('{name}', currentLevel.name || 'this level') : t('editor.noLevelSelected')}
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
                                        onChange={(e) => handleNameChange(e.target.value)}
                                        style={{ width: '130px' }}
                                    />
                                </label>

                                <label className="konami-input-group">
                                    <span>{t('editor.widthLabel')}</span>
                                    <input
                                        type="number"
                                        min="1"
                                        value={widthInput}
                                        onChange={handleWidthInputChange}
                                        onBlur={handleWidthInputBlur}
                                        onKeyDown={handleWidthInputKeyDown}
                                        style={{ width: '85px' }}
                                        title={t('editor.widthTitle')}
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

                                <label className="konami-input-group" title={t('editor.pitsTitle')}>
                                    <input
                                        type="checkbox"
                                        checked={Boolean(currentLevel.pits)}
                                        onChange={(e) => handleSettingChange('pits', e.target.checked)}
                                    />
                                    <span>{t('editor.pitsLabel')}</span>
                                </label>
                            </div>

                            <div className="konami-level-actions" role="group" aria-label={t('editor.bulkActions')}>
                                <button
                                    type="button"
                                    className="konami-bulk-btn"
                                    onClick={handleFillBottomRow}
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
                                        {[...(i === 0 ? [SELECT_TOOL] : []), ...group.tiles.map((id) => TOOL_BY_ID[id])].map((tool) => (
                                            <button
                                                key={tool.id}
                                                type="button"
                                                className={`konami-tool-btn ${activeTool === tool.id ? 'active' : ''}`}
                                                aria-pressed={activeTool === tool.id}
                                                onClick={() => setActiveTool(tool.id)}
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

                {/* Interactive 16-Row Grid */}
                {currentLevel && (
                    <>
                        {selectedGroup && (
                            <div className="konami-group-floating-container">
                                <div className="konami-group-floating-bar" role="status">
                                    <span className="konami-group-pill-badge">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: '4px' }}>
                                            <rect x="3" y="3" width="18" height="18" rx="2" strokeDasharray="3 3"/>
                                        </svg>
                                        <span>
                                            {t('editor.groupSelectedCount')
                                                .replace('{w}', formatNumber ? formatNumber(selectedGroup.cMax - selectedGroup.cMin + 1) : (selectedGroup.cMax - selectedGroup.cMin + 1))
                                                .replace('{h}', formatNumber ? formatNumber(selectedGroup.rMax - selectedGroup.rMin + 1) : (selectedGroup.rMax - selectedGroup.rMin + 1))}
                                        </span>
                                    </span>
                                    <div className="konami-group-nudge-cluster" aria-label={t('editor.nudgeGroup')}>
                                        <button
                                            type="button"
                                            className="konami-group-nudge-btn"
                                            onClick={() => moveGroup(selectedGroup, 0, -1)}
                                            disabled={selectedGroup.cMin <= 0}
                                            title={t('editor.nudgeLeft')}
                                        >
                                            ◀
                                        </button>
                                        <button
                                            type="button"
                                            className="konami-group-nudge-btn"
                                            onClick={() => moveGroup(selectedGroup, -1, 0)}
                                            disabled={selectedGroup.rMin <= 0}
                                            title={t('editor.nudgeUp')}
                                        >
                                            ▲
                                        </button>
                                        <button
                                            type="button"
                                            className="konami-group-nudge-btn"
                                            onClick={() => moveGroup(selectedGroup, 1, 0)}
                                            disabled={selectedGroup.rMax >= GRID_HEIGHT - 1}
                                            title={t('editor.nudgeDown')}
                                        >
                                            ▼
                                        </button>
                                        <button
                                            type="button"
                                            className="konami-group-nudge-btn"
                                            onClick={() => moveGroup(selectedGroup, 0, 1)}
                                            disabled={selectedGroup.cMax >= (currentLevel ? currentLevel.width - 1 : DEFAULT_WIDTH - 1)}
                                            title={t('editor.nudgeRight')}
                                        >
                                            ▶
                                        </button>
                                    </div>
                                    <span className="konami-group-pill-hint">
                                        {t('editor.groupMoveHint')}
                                    </span>
                                    <div className="konami-group-pill-divider" aria-hidden="true" />
                                    <div className="konami-group-pill-actions">
                                        <button
                                            type="button"
                                            className="konami-group-action-btn"
                                            onClick={() => handleFillSelection('#')}
                                            title={t('editor.fillSelectionTitle')}
                                        >
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                                                <rect x="3" y="3" width="18" height="18" rx="2"/>
                                            </svg>
                                            <span>{t('editor.fillGroup')}</span>
                                        </button>
                                        <button
                                            type="button"
                                            className="konami-group-action-btn konami-group-action-danger"
                                            onClick={handleClearSelection}
                                            title={t('editor.clearSelectionTitle')}
                                        >
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/>
                                                <path d="M22 21H7"/>
                                            </svg>
                                            <span>{t('editor.clearGroup')}</span>
                                        </button>
                                        <button
                                            type="button"
                                            className="konami-group-action-btn konami-group-action-close"
                                            onClick={() => {
                                                setSelectedGroup(null);
                                                setMarqueeSelection(null);
                                                setGroupDragPreview(null);
                                            }}
                                            title={`${t('editor.deselectGroup')} (${shortcutHint('konami.deselect')})`}
                                        >
                                            ✕ <span>{t('editor.deselect')}</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    <div
                        className={`konami-grid-viewport${groupDragPreview ? ' is-dragging-group' : ''}`}
                        onContextMenu={(e) => e.preventDefault()}
                    >
                        <div className="konami-grid-table">
                            {/* Column numbers header */}
                            <div className="konami-grid-header-row">
                                {Array.from({ length: currentLevel.width }).map((_, c) => (
                                    <div key={c} className="konami-grid-col-num">
                                        {c % 5 === 0 ? formatNumber(c) : ''}
                                    </div>
                                ))}
                            </div>

                            {/* 16 Rows */}
                            {currentLevel.grid.map((row, r) => (
                                <div key={r} className="konami-grid-row">
                                    {row.map((cellChar, c) => {
                                        const toolDef = TOOL_BY_ID[cellChar];
                                        const cellClass = toolDef?.tone
                                            ? `konami-cell-piece konami-tone-${toolDef.tone}`
                                            : toolDef?.className || 'konami-cell-empty';

                                        const activeBox = marqueeSelection || selectedGroup;
                                        const isInGroup = activeBox && r >= activeBox.rMin && r <= activeBox.rMax && c >= activeBox.cMin && c <= activeBox.cMax;
                                        const isPreviewTarget = groupDragPreview && selectedGroup &&
                                            r >= selectedGroup.rMin + groupDragPreview.deltaR &&
                                            r <= selectedGroup.rMax + groupDragPreview.deltaR &&
                                            c >= selectedGroup.cMin + groupDragPreview.deltaC &&
                                            c <= selectedGroup.cMax + groupDragPreview.deltaC;

                                        const typeName = toolDef ? t(`editor.${toolDef.key}`) : cellChar;

                                        return (
                                            <div
                                                key={c}
                                                className={`konami-grid-cell ${cellClass}${isInGroup ? ' is-group-selected' : ''}${isPreviewTarget ? ' is-preview-target' : ''}`}
                                                onMouseDown={(e) => handleCellMouseDown(r, c, e)}
                                                onMouseEnter={(e) => handleCellMouseEnter(r, c, e)}
                                                title={t('editor.cellTooltip').replace('{row}', formatNumber(r)).replace('{col}', formatNumber(c)).replace('{type}', typeName)}
                                            >
                                                {toolDef?.tone && toolDef.icon}
                                            </div>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>
                    </div>
                    </>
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
