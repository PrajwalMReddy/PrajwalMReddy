// Checks the table widget helpers: number formats, colours, and row/column changes.
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const load = (file) => import(pathToFileURL(path.resolve(file)).href);
const { columnFormat, withColumnFormat, parseCellNumber, formatCellNumber, cellColor, withCellColors, changeTableShape } = await load('src/components/admin/notes/noteTables.js');

let passed = 0;
let failed = 0;
const check = (name, ok, detail = '') => {
    if (ok) passed += 1;
    else {
        failed += 1;
        console.log(`  FAIL ${name}${detail ? `\n       ${detail}` : ''}`);
    }
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* numbers */
check('reads plain numbers', parseCellNumber('1,200.5') === 1200.5 && parseCellNumber('-3') === -3 && parseCellNumber('.5') === 0.5 && parseCellNumber('<b>40</b>') === 40);
check('leaves other text alone', [' ', 'n/a', '$40', '3.5 h', '1,20', '1.2.3', '-', ''].every((text) => parseCellNumber(text) === null));
check('number format groups thousands', formatCellNumber('1234567.891', { number: 'number' }) === '1,234,567.891');
check('number format with decimals', formatCellNumber('3.14159', { number: 'number', decimals: 2 }) === '3.14' && formatCellNumber('3', { number: 'number', decimals: 1 }) === '3.0');
check('currency defaults to 2 places and $', formatCellNumber('40', { number: 'currency' }) === '$40.00' && formatCellNumber('-1200.5', { number: 'currency', currency: '₹' }) === '-₹1,200.50');
check('percent shows the number with %', formatCellNumber('39.2', { number: 'percent' }) === '39.2%' && formatCellNumber('39.25', { number: 'percent', decimals: 0 }) === '39%');
check('no format, or not a number, shows as typed', formatCellNumber('40', {}) === null && formatCellNumber('soon', { number: 'currency' }) === null);
check('a tiny negative rounded to 0 has no sign', formatCellNumber('-0.001', { number: 'number', decimals: 1 }) === '0.0');

/* formats */
const t = { id: 't', type: 'table', rows: [['Item', 'Cost', 'Note'], ['A', '2', 'x'], ['B', '3', 'y']] };
check('a column without a format has none', same(columnFormat(t, 0), {}));
const f1 = withColumnFormat(t, 1, { align: 'right', number: 'currency' });
check('a column format is set', same(f1, [null, { align: 'right', number: 'currency' }, null]));
check('left align and cleared fields are dropped', withColumnFormat({ ...t, columnFormats: f1 }, 1, { align: 'left', number: null }) === undefined);
check('unknown values are ignored', same(columnFormat({ columnFormats: [{ align: 'top', number: 'date', decimals: 9, currency: 'X' }] }, 0), {}));

/* colours */
const c1 = withCellColors(t, [[1, 0], [1, 1], [1, 2]], 'green');
check('a row is coloured', same(c1, [[null, null, null], ['green', 'green', 'green'], [null, null, null]]));
check('a cell colour is read', cellColor({ ...t, cellColors: c1 }, 1, 2) === 'green' && cellColor({ ...t, cellColors: c1 }, 0, 0) === null);
check('clearing the last colour leaves none', withCellColors({ ...t, cellColors: c1 }, [[1, 0], [1, 1], [1, 2]], null) === undefined);

/* shape */
const linked = {
    ...t,
    cellColors: c1,
    columnFormats: f1,
    links: { B3: 'number({#t}.B2) * 2', C1: '"Notes"', color: '{#t}.B2' },
};
const counter = { id: 'k', type: 'counter', links: { value: 'number({#t}.B3) + number({#t}."B2") + sum(numbers({#t}.Cost)) + {#t}.B22' } };
const other = { id: 'o', type: 'counter', links: { value: '1' } };
const ins = changeTableShape(linked, [linked, counter, other], { axis: 'row', kind: 'insert', at: 1 });
check('a row is inserted', same(ins.changes.rows.map((r) => r[0]), ['Item', '', 'A', 'B']));
check('colours move with their row', same(ins.changes.cellColors[2], ['green', 'green', 'green']) && same(ins.changes.cellColors[1], [null, null, null]));
check('the table\'s links follow their cells', same(ins.changes.links, { B4: 'number({#t}.B3) * 2', C1: '"Notes"', color: '{#t}.B3' }));
check('other widgets\' addresses follow their cells', ins.others.k.links.value === 'number({#t}.B4) + number({#t}."B3") + sum(numbers({#t}.Cost)) + {#t}.B22' && !ins.others.o);
check('no row above the header', changeTableShape(t, [], { axis: 'row', kind: 'insert', at: 0 }) === null);

const del = changeTableShape(linked, [linked, counter], { axis: 'row', kind: 'delete', at: 1 });
check('a row is deleted', same(del.changes.rows, [['Item', 'Cost', 'Note'], ['B', '3', 'y']]) && del.changes.cellColors === undefined);
check('a deleted cell\'s link goes, the rest move up', same(del.changes.links, { B2: 'number({#t}.B2) * 2', C1: '"Notes"', color: '{#t}.B2' }));
check('the header row stays', changeTableShape(t, [], { axis: 'row', kind: 'delete', at: 0 }) === null);
check('a table keeps two rows', changeTableShape({ ...t, rows: t.rows.slice(0, 2) }, [], { axis: 'row', kind: 'delete', at: 1 }) === null);

const mv = changeTableShape(linked, [linked, counter], { axis: 'row', kind: 'move', from: 2, to: 1 });
check('a row moves up', same(mv.changes.rows.map((r) => r[0]), ['Item', 'B', 'A']) && same(mv.changes.links.B2, 'number({#t}.B3) * 2'));
check('the header row can\'t move', changeTableShape(t, [], { axis: 'row', kind: 'move', from: 1, to: 0 }) === null);

const colIns = changeTableShape(linked, [linked, counter], { axis: 'column', kind: 'insert', at: 1 });
check('a column is inserted', same(colIns.changes.rows[0], ['Item', '', 'Cost', 'Note']) && same(colIns.changes.columnFormats, [null, null, { align: 'right', number: 'currency' }, null]));
check('links follow their column', same(colIns.changes.links, { C3: 'number({#t}.C2) * 2', D1: '"Notes"', color: '{#t}.C2' }));
const colMove = changeTableShape(linked, [linked, counter], { axis: 'column', kind: 'move', from: 0, to: 2 });
check('a column moves', same(colMove.changes.rows[1], ['2', 'x', 'A']) && same(colMove.changes.cellColors[1], ['green', 'green', 'green']) && same(colMove.changes.columnFormats, [{ align: 'right', number: 'currency' }, null, null]));
check('other formulas follow a moved column', colMove.others.k.links.value.startsWith('number({#t}.A3) + number({#t}."A2")'));
const colDel = changeTableShape(linked, [linked], { axis: 'column', kind: 'delete', at: 1 });
check('a column is deleted with its format and links', same(colDel.changes.rows[0], ['Item', 'Note']) && colDel.changes.columnFormats === undefined && same(colDel.changes.links, { B1: '"Notes"', color: '{#t}.B2' }));
check('a table keeps one column', changeTableShape({ ...t, rows: [['a'], ['b']] }, [], { axis: 'column', kind: 'delete', at: 0 }) === null);
check('at most 8 columns', changeTableShape({ ...t, rows: [Array(8).fill('h'), Array(8).fill('')] }, [], { axis: 'column', kind: 'insert', at: 0 }) === null);

console.log(`tables: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
