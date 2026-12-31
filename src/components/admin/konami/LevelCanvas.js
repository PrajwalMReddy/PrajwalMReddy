import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gameState, loadLevel, setView } from '../../../platformer/model';
import { settleBackground } from '../../../platformer/scenery';
import { drawWorld } from '../../../platformer/view';

const MOST = 64; // a cell is never blown up beyond this to fill the page

const boxOf = (a, b) => ({
    rMin: Math.min(a.r, b.r), rMax: Math.max(a.r, b.r), cMin: Math.min(a.c, b.c), cMax: Math.max(a.c, b.c)
});
const isIn = (box, { r, c }) => box && r >= box.rMin && r <= box.rMax && c >= box.cMin && c <= box.cMax;

/** The cells between two points, so a quick stroke has no gaps. */
function line(from, to) {
    const steps = Math.max(Math.abs(to.r - from.r), Math.abs(to.c - from.c), 1);
    return Array.from({ length: steps + 1 }, (_, i) => [
        Math.round(from.r + ((to.r - from.r) * i) / steps), Math.round(from.c + ((to.c - from.c) * i) / steps)
    ]);
}

/**
 * The level as the game draws it, with a grid over it to draw on. It shows the whole height, and a level
 * narrower than the page is drawn larger to fill it. A wide one scrolls sideways: the canvas is only as
 * big as the space it is seen through, and a spacer as big as the level gives the scrollbar.
 */
const LevelCanvas = ({ level, levelIndex, zoom: chosenZoom, onFit, tool, selection, playing, onStrokeStart, onPaint, onSelect, onMove, label, formatNumber }) => {
    const scrollRef = useRef(null);
    const canvasRef = useRef(null);
    const gesture = useRef(null); // { kind: 'draw' | 'select' | 'move', start, last, tool }
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [hover, setHover] = useState(null);
    const [preview, setPreview] = useState(null); // where a dragged box would land: { dr, dc }
    const redraw = useRef(() => {});

    const [room, setRoom] = useState(0);
    const fit = Math.min(MOST, room / level.width); // the least that leaves no gap beside it
    const zoom = Math.max(chosenZoom, fit);
    useEffect(() => onFit(fit), [fit]);

    const wide = level.width * zoom;
    const high = level.height * zoom;

    useLayoutEffect(() => {
        const box = scrollRef.current;
        const measure = () => {
            setRoom(box.clientWidth);
            setSize({ width: Math.min(box.clientWidth, wide), height: high });
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(box);
        return () => observer.disconnect();
    }, [wide, high]);

    // Zooming keeps the middle of the view in the middle
    const lastZoom = useRef(zoom);
    useLayoutEffect(() => {
        const box = scrollRef.current;
        const scale = zoom / lastZoom.current;
        lastZoom.current = zoom;
        if (scale === 1) return;
        box.scrollLeft = (box.scrollLeft + box.clientWidth / 2) * scale - box.clientWidth / 2;
    }, [zoom]);

    useEffect(() => {
        const canvas = canvasRef.current;
        // The game has one state for the whole page: while a level is played it is the game's
        if (playing || !size.width || !size.height) return undefined;
        const ratio = window.devicePixelRatio || 1;
        const ts = Math.round(zoom * ratio);
        const scale = ts / zoom;
        canvas.width = Math.round(size.width * scale);
        canvas.height = Math.round(size.height * scale);
        gameState.levels = [];
        gameState.levels[levelIndex] = level;
        gameState.isTest = true;
        setView(canvas.width, canvas.height, ts);
        loadLevel(levelIndex);
        Object.assign(gameState, { state: 'LOADING', wall: null, hint: null, intro: 0 });

        settleBackground();

        redraw.current = () => {
            const ctx = canvas.getContext('2d');
            const left = scrollRef.current.scrollLeft * scale;
            const top = scrollRef.current.scrollTop * scale;
            gameState.cameraX = left;
            gameState.cameraY = top;
            drawWorld(ctx, canvas.width, canvas.height);

            ctx.save();
            ctx.translate(-Math.floor(left), -Math.floor(top));
            const [c0, c1] = [Math.floor(left / ts), Math.ceil((left + canvas.width) / ts)];
            const [r0, r1] = [Math.floor(top / ts), Math.ceil((top + canvas.height) / ts)];
            ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
            for (let c = c0; c <= c1; c++) ctx.fillRect(c * ts, top, c % 5 ? 1 : 2, canvas.height);
            for (let r = r0; r <= r1; r++) ctx.fillRect(left, r * ts, canvas.width, 1);

            ctx.font = `${Math.round(11 * scale)}px sans-serif`;
            ctx.textBaseline = 'top';
            for (let c = Math.ceil(c0 / 5) * 5; c <= c1; c += 5) {
                const text = formatNumber(c);
                ctx.fillStyle = 'rgba(8, 12, 24, 0.75)';
                ctx.fillRect(c * ts, top, ctx.measureText(text).width + 6 * scale, 15 * scale);
                ctx.fillStyle = '#ffffff';
                ctx.fillText(text, c * ts + 3 * scale, top + 2 * scale);
            }

            const outline = (box, color, fill) => {
                const [x, y] = [box.cMin * ts, box.rMin * ts];
                const [w, h] = [(box.cMax - box.cMin + 1) * ts, (box.rMax - box.rMin + 1) * ts];
                ctx.fillStyle = fill;
                ctx.fillRect(x, y, w, h);
                ctx.lineWidth = 2 * scale;
                ctx.strokeStyle = '#0b1220';
                ctx.strokeRect(x, y, w, h);
                ctx.setLineDash([5 * scale, 4 * scale]);
                ctx.strokeStyle = color;
                ctx.strokeRect(x, y, w, h);
                ctx.setLineDash([]);
            };
            if (selection) outline(selection, '#ffffff', 'rgba(56, 189, 248, 0.2)');
            if (selection && preview) {
                outline({
                    rMin: selection.rMin + preview.dr, rMax: selection.rMax + preview.dr,
                    cMin: selection.cMin + preview.dc, cMax: selection.cMax + preview.dc
                }, '#86efac', 'rgba(34, 197, 94, 0.25)');
            }
            if (hover && !selection && tool !== 'PAN') {
                outline({ rMin: hover.r, rMax: hover.r, cMin: hover.c, cMax: hover.c }, '#ffffff', 'rgba(255, 255, 255, 0.15)');
            }
            ctx.restore();
        };
        redraw.current();
        return () => { redraw.current = () => {}; };
    }, [level, levelIndex, zoom, size, selection, preview, hover, tool, playing, formatNumber]);

    const cellAt = (e) => {
        const box = canvasRef.current.getBoundingClientRect();
        const { scrollLeft, scrollTop } = scrollRef.current;
        const clamp = (value, max) => Math.max(0, Math.min(max - 1, Math.floor(value / zoom)));
        return {
            r: clamp(e.clientY - box.top + scrollTop, level.height),
            c: clamp(e.clientX - box.left + scrollLeft, level.width)
        };
    };

    const handleDown = (e) => {
        if (e.button > 2 || e.button === 1) return;
        const cell = cellAt(e);
        const box = scrollRef.current;
        if (tool === 'PAN') {
            // A finger scrolls by itself
            if (e.pointerType === 'mouse') gesture.current = { kind: 'pan', x: e.clientX + box.scrollLeft, y: e.clientY + window.scrollY };
        } else if (isIn(selection, cell) && e.button === 0) {
            gesture.current = { kind: 'move', start: cell };
        } else if (tool === 'SELECT' || e.shiftKey) {
            gesture.current = { kind: 'select', start: cell };
            onSelect(boxOf(cell, cell));
        } else {
            const drawn = e.button === 2 ? '.' : tool;
            gesture.current = { kind: 'draw', last: cell, tool: drawn };
            onSelect(null);
            onStrokeStart();
            onPaint([[cell.r, cell.c]], drawn);
        }
        if (gesture.current) canvasRef.current.setPointerCapture(e.pointerId);
    };

    const handleMove = (e) => {
        const cell = cellAt(e);
        if (!hover || hover.r !== cell.r || hover.c !== cell.c) setHover(cell);
        const g = gesture.current;
        if (!g) return;
        if (g.kind === 'pan') {
            scrollRef.current.scrollLeft = g.x - e.clientX;
            window.scrollTo(window.scrollX, g.y - e.clientY);
        } else if (g.kind === 'select') {
            onSelect(boxOf(g.start, cell));
        } else if (g.kind === 'move') {
            const dr = Math.max(-selection.rMin, Math.min(level.height - 1 - selection.rMax, cell.r - g.start.r));
            const dc = Math.max(-selection.cMin, Math.min(level.width - 1 - selection.cMax, cell.c - g.start.c));
            g.by = { dr, dc };
            setPreview(g.by);
        } else if (cell.r !== g.last.r || cell.c !== g.last.c) {
            onPaint(line(g.last, cell), g.tool);
            g.last = cell;
        }
    };

    const handleUp = (e) => {
        const g = gesture.current;
        gesture.current = null;
        setPreview(null);
        if (e.pointerType !== 'mouse') setHover(null);
        if (g?.kind === 'move' && g.by && e.type === 'pointerup') onMove(g.by.dr, g.by.dc);
    };

    const cursor = tool === 'PAN' ? 'grab' : hover && isIn(selection, hover) ? 'move' : 'crosshair';
    return (
        <div className="konami-stage-scroll" ref={scrollRef} onScroll={() => redraw.current()} tabIndex={0} role="group" aria-label={label}>
            <div style={{ width: wide, height: high, margin: '0 auto' }}>
                <canvas
                    ref={canvasRef}
                    role="img"
                    aria-label={label}
                    style={{ width: size.width, height: size.height, cursor, touchAction: tool === 'PAN' ? 'auto' : 'none' }}
                    onPointerDown={handleDown}
                    onPointerMove={handleMove}
                    onPointerUp={handleUp}
                    onPointerCancel={handleUp}
                    onPointerLeave={() => setHover(null)}
                    onContextMenu={(e) => e.preventDefault()}
                />
            </div>
        </div>
    );
};

export default LevelCanvas;
