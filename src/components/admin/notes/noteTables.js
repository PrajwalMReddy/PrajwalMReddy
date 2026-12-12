/**
 * Table widget helpers: how a column shows its numbers and lines up its text, cell colours, and
 * inserting, deleting and moving rows and columns.
 *
 * A table block keeps, beside its `rows` (row 0 is the header row):
 *   columnFormats: one entry per column, or null: { align, number, decimals, currency }
 *     align     'left' | 'center' | 'right'         (left when not set)
 *     number    'number' | 'currency' | 'percent'    (cells shown as typed when not set)
 *     decimals  0–4                                  (as typed, up to 6, when not set)
 *     currency  one of CURRENCY_SYMBOLS              ($ when not set)
 *   cellColors:  the same shape as rows, each a colour name or null
 *   headerColumn: true when the first column is styled as headers too
 *
 * Formats only change how a cell is shown: what is stored, and what formulas read, is the text
 * as typed. Moving a row or column carries its colours, formats and links with it, and formulas
 * that name its cells by address ({Hours}.B3) are rewritten to follow it.
 */

export const TABLE_ALIGNS = ['left', 'center', 'right'];
export const NUMBER_FORMATS = ['number', 'currency', 'percent'];
export const DECIMAL_PLACES = [0, 1, 2, 3, 4];
export const CURRENCY_SYMBOLS = ['$', '€', '£', '₹', '¥'];
export const CELL_COLORS = ['red', 'amber', 'green', 'blue', 'violet'];
export const MIN_TABLE_ROWS = 2;
export const MAX_TABLE_ROWS = 40;
export const MAX_TABLE_COLUMNS = 8;

const stripTags = (value) =>
    String(value ?? '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .trim();

/** A column's format, with only known values kept. */
export const columnFormat = (block, col) => {
    const raw = Array.isArray(block?.columnFormats) ? block.columnFormats[col] : null;
    if (!raw || typeof raw !== 'object') return {};
    const format = {};
    if (TABLE_ALIGNS.includes(raw.align) && raw.align !== 'left') format.align = raw.align;
    if (NUMBER_FORMATS.includes(raw.number)) format.number = raw.number;
    if (DECIMAL_PLACES.includes(raw.decimals)) format.decimals = raw.decimals;
    if (CURRENCY_SYMBOLS.includes(raw.currency)) format.currency = raw.currency;
    return format;
};

/** The block's columnFormats with one column's format changed (unset fields are dropped). */
export const withColumnFormat = (block, col, changes) => {
    const count = block?.rows?.[0]?.length || 0;
    const formats = Array.from({ length: count }, (_, idx) => {
        const format = columnFormat(block, idx);
        return Object.keys(format).length ? format : null;
    });
    const next = { ...(formats[col] || {}), ...changes };
    Object.keys(next).forEach((key) => {
        if (next[key] === undefined || next[key] === null || (key === 'align' && next[key] === 'left')) delete next[key];
    });
    formats[col] = Object.keys(next).length ? next : null;
    return formats.some(Boolean) ? formats : undefined;
};

/** A cell's text read as a plain number ("1,200.5", "-3"), or null when it is anything else. */
export const parseCellNumber = (cell) => {
    const text = stripTags(cell);
    if (!/^[-−]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?$/.test(text) || !/\d/.test(text)) return null;
    const value = Number(text.replace(/,/g, '').replace('−', '-'));
    return Number.isFinite(value) ? value : null;
};

/**
 * How a cell is shown under its column's number format: "1,200.00", "$40.00", "39.2%". Null when
 * the column has no number format or the cell isn't a plain number, so it shows as typed.
 */
export const formatCellNumber = (cell, format) => {
    if (!format?.number) return null;
    const value = parseCellNumber(cell);
    if (value === null) return null;
    const places = format.decimals ?? (format.number === 'currency' ? 2 : null);
    const shown = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: places ?? 0,
        maximumFractionDigits: places ?? 6,
        useGrouping: format.number !== 'percent' || Math.abs(value) >= 10000,
    }).format(Math.abs(value));
    const sign = value < 0 && Number(shown.replace(/,/g, '')) !== 0 ? '-' : '';
    if (format.number === 'currency') return `${sign}${format.currency || '$'}${shown}`;
    if (format.number === 'percent') return `${sign}${shown}%`;
    return `${sign}${shown}`;
};

/** The colour of a cell, or null. */
export const cellColor = (block, row, col) => {
    const color = Array.isArray(block?.cellColors) ? block.cellColors[row]?.[col] : null;
    return CELL_COLORS.includes(color) ? color : null;
};

/** The block's cellColors with some cells recoloured (null clears); undefined when none are left. */
export const withCellColors = (block, cells, color) => {
    const rows = block?.rows || [];
    const width = rows[0]?.length || 0;
    const grid = rows.map((_, r) => Array.from({ length: width }, (__, c) => cellColor(block, r, c)));
    cells.forEach(([r, c]) => {
        if (grid[r] && c < width) grid[r][c] = CELL_COLORS.includes(color) ? color : null;
    });
    return grid.some((row) => row.some(Boolean)) ? grid : undefined;
};

/* ---------- inserting, deleting and moving rows and columns ---------- */

const columnLetters = (index) => {
    let out = '';
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) out = String.fromCharCode(65 + ((n - 1) % 26)) + out;
    return out;
};
const addressOf = (row, col) => `${columnLetters(col)}${row + 1}`;
const parseAddress = (name) => {
    const match = /^([A-Za-z]{1,2})([1-9][0-9]{0,2})$/.exec(String(name ?? ''));
    if (!match) return null;
    const col = [...match[1].toUpperCase()].reduce((total, ch) => total * 26 + (ch.charCodeAt(0) - 64), 0) - 1;
    return { row: Number(match[2]) - 1, col };
};

// The new place of each old index after an operation on a list of `count` items: an array whose
// entry i is the new index of old item i, or null when it was deleted.
const placesAfter = (count, op) => {
    const order = Array.from({ length: count }, (_, idx) => idx);
    if (op.kind === 'insert') order.splice(op.at, 0, null);
    else if (op.kind === 'delete') order.splice(op.at, 1);
    else if (op.kind === 'move') order.splice(op.to, 0, order.splice(op.from, 1)[0]);
    const places = Array(count).fill(null);
    order.forEach((old, idx) => {
        if (old !== null) places[old] = idx;
    });
    return { order, places };
};

const reorder = (list, order, blank) => order.map((old) => (old === null ? blank() : list[old]));

// Rewrites addresses of this table ({#id}.B3) in a stored expression to their new places. An
// address whose cell was deleted is left as it was.
const rewriteAddresses = (expression, tableId, move) => {
    if (typeof expression !== 'string' || !expression.includes(`{#${tableId}}`)) return expression;
    const escaped = tableId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(\\{#${escaped}\\}\\.)("?)([A-Za-z]{1,2}[1-9][0-9]{0,2})\\2(?![A-Za-z0-9_])`, 'g');
    return expression.replace(pattern, (whole, ref, quote, name) => {
        const cell = parseAddress(name);
        const moved = cell && move(cell.row, cell.col);
        return moved ? `${ref}${quote}${addressOf(moved[0], moved[1])}${quote}` : whole;
    });
};

const rewriteLinks = (links, tableId, move) => {
    if (!links || typeof links !== 'object') return links;
    let changed = false;
    const next = {};
    Object.entries(links).forEach(([input, expression]) => {
        const rewritten = rewriteAddresses(expression, tableId, move);
        if (rewritten !== expression) changed = true;
        next[input] = rewritten;
    });
    return changed ? next : links;
};

/**
 * Inserts, deletes or moves a row or column of a table. `op` is { axis: 'row' | 'column', kind:
 * 'insert' | 'delete' | 'move', at, from, to }. Returns { changes, others }: the table's new
 * fields, and { [blockId]: changes } for other blocks whose formulas named a moved cell. Returns
 * null when the operation isn't allowed (the header row stays first; sizes stay in bounds).
 */
export const changeTableShape = (block, blocks, op) => {
    const rows = Array.isArray(block?.rows) && block.rows.length ? block.rows : [['', ''], ['', '']];
    const height = rows.length;
    const width = rows[0]?.length || 0;
    const isRow = op.axis === 'row';
    const count = isRow ? height : width;
    const inRange = (idx, max = count - 1) => Number.isInteger(idx) && idx >= 0 && idx <= max;
    if (op.kind === 'insert' && (!inRange(op.at, count) || (isRow ? height >= MAX_TABLE_ROWS || op.at < 1 : width >= MAX_TABLE_COLUMNS))) return null;
    if (op.kind === 'delete' && (!inRange(op.at) || (isRow ? height <= MIN_TABLE_ROWS || op.at < 1 : width <= 1))) return null;
    if (op.kind === 'move' && (!inRange(op.from) || !inRange(op.to) || op.from === op.to || (isRow && (op.from < 1 || op.to < 1)))) return null;
    if (!['insert', 'delete', 'move'].includes(op.kind)) return null;

    const { order, places } = placesAfter(count, op);
    const move = (r, c) => {
        if (r >= height || c >= width) return null;
        const placed = places[isRow ? r : c];
        if (placed === null) return null;
        return isRow ? [placed, c] : [r, placed];
    };

    const newWidth = isRow ? width : order.length;
    const blankRow = () => Array.from({ length: newWidth }, () => '');
    const nextRows = isRow ? reorder(rows, order, blankRow) : rows.map((row) => reorder(row, order, () => ''));
    const changes = { rows: nextRows };

    if (Array.isArray(block.cellColors)) {
        const grid = rows.map((_, r) => Array.from({ length: width }, (__, c) => cellColor(block, r, c)));
        const next = isRow ? reorder(grid, order, () => Array(newWidth).fill(null)) : grid.map((row) => reorder(row, order, () => null));
        changes.cellColors = next.some((row) => row.some(Boolean)) ? next : undefined;
    }
    if (!isRow && Array.isArray(block.columnFormats)) {
        const formats = Array.from({ length: width }, (_, c) => {
            const format = columnFormat(block, c);
            return Object.keys(format).length ? format : null;
        });
        const next = reorder(formats, order, () => null);
        changes.columnFormats = next.some(Boolean) ? next : undefined;
    }
    // The table's own links follow their cells; a deleted cell's link goes with it.
    if (block.links) {
        const links = {};
        Object.entries(block.links).forEach(([input, expression]) => {
            const cell = parseAddress(input);
            const rewritten = rewriteAddresses(expression, block.id, move);
            if (!cell || input === 'color') {
                links[input] = rewritten;
                return;
            }
            const moved = move(cell.row, cell.col);
            if (moved) links[addressOf(moved[0], moved[1])] = rewritten;
        });
        changes.links = Object.keys(links).length ? links : undefined;
    }

    const others = {};
    (blocks || []).forEach((other) => {
        if (!other || other.id === block.id) return;
        const links = rewriteLinks(other.links, block.id, move);
        if (links !== other.links) others[other.id] = { links };
    });
    return { changes, others };
};
