import { BLOCK_TYPES, MAX_GRID_ROWS, MIN_GRID_ROWS, blocksFromNote, createBlock, findFreePosition } from './noteUtils';

const CHANNEL = 'note-additions';
const LINE_LENGTH = 90; // characters that fit on a line of a text widget as wide as the note
const MAX_HEIGHT = 20;

/** Rows a full-width text widget needs to show `text`. */
const heightOf = (text) => {
    const lines = text.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / LINE_LENGTH)), 0);
    return Math.min(MAX_HEIGHT, Math.max(BLOCK_TYPES.text.height, Math.ceil(lines * 0.7) + 1));
};

const lastRowOf = (blocks) => blocks.reduce(
    (last, block) => Math.max(last, (block.position?.row || 1) + (block.height || BLOCK_TYPES[block.type]?.height || 4) - 1),
    0,
);

/** The note's (or an open draft's) widgets with `block` below them all, and the rows that takes. */
export const withBlockBelow = ({ blocks, canvasRows }, block) => {
    const last = lastRowOf(blocks);
    const position = last + block.height <= MAX_GRID_ROWS
        ? { col: 1, row: last + 1 }
        : findFreePosition(blocks, block, canvasRows);
    const next = [...blocks, { ...block, position }];
    return { blocks: next, canvasRows: Math.max(MIN_GRID_ROWS, canvasRows || 0, lastRowOf(next)) };
};

export const textBlock = (text) => ({ ...createBlock('text'), text, span: 12, height: heightOf(text) });

/** The note's widgets, each with a place: a note that is only text gets one widget for it. */
export const placedBlocks = (note) => blocksFromNote(note).map((block) => (block.position
    ? block
    : { ...block, span: 12, height: heightOf(block.text), position: { col: 1, row: 1 } }));

/** Tells the site's other windows, where the note may be open with changes of its own. */
export const announceAddition = (note, block) => {
    const channel = new BroadcastChannel(CHANNEL);
    channel.postMessage({ note, block });
    channel.close();
};

export const onAddition = (listener) => {
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = ({ data }) => listener(data);
    return () => channel.close();
};
