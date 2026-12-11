/*
 * Charts for the notes editor and its exports (Markdown, PDF). One builder draws the chart as an
 * SVG string so the widget and the export look the same. Colours come from CSS classes
 * (.nchart-*), which read the theme's tokens, so the chart follows light and dark mode.
 *
 * A chart stores its data as two comma-separated strings, chartValues and chartLabels; value N
 * goes with label N. Entries that are not numbers are skipped (their label goes with them).
 */

export const CHART_MAX_POINTS = 24;
export const CHART_STYLES = ['bar', 'hbar', 'line', 'area', 'pie'];
const PIE_COLOURS = 8;

export const splitChartList = (text) => String(text ?? '').split(',').map((item) => item.trim());

/** The points drawn: [{ label, value }], at most CHART_MAX_POINTS. */
export const chartPoints = (block) => {
    const labels = splitChartList(block?.chartLabels);
    const points = [];
    splitChartList(block?.chartValues).forEach((raw, index) => {
        if (raw === '') return;
        const value = Number(raw);
        if (!Number.isFinite(value)) return;
        points.push({ label: labels[index] || '', value });
    });
    return points.slice(0, CHART_MAX_POINTS);
};

/** The target line's value, or null when none is set. */
export const chartTarget = (block) => {
    const raw = String(block?.chartTarget ?? '').trim();
    if (raw === '') return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
};

export const chartStyle = (block) => (CHART_STYLES.includes(block?.chartStyle) ? block.chartStyle : 'bar');

/** Total, average, lowest and highest of the points; null when there are none. */
export const chartSummary = (points) => {
    if (!points.length) return null;
    const total = points.reduce((sum, p) => sum + p.value, 0);
    const lowest = points.reduce((a, b) => (b.value < a.value ? b : a));
    const highest = points.reduce((a, b) => (b.value > a.value ? b : a));
    return { total, average: total / points.length, lowest, highest, count: points.length };
};

const round = (n) => Math.round(n * 100) / 100;
const plainNumber = (n) => String(round(n));

export const escapeChartText = (text) =>
    String(text ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

const clip = (text, chars) => {
    const s = String(text);
    if (chars < 2) return '';
    return s.length > chars ? `${s.slice(0, Math.max(1, chars - 1))}…` : s;
};

// A tidy scale that covers lo..hi and 0: steps of 1, 2, 2.5 or 5 times a power of ten.
export const niceScale = (lo, hi, steps = 5) => {
    let min = Math.min(lo, 0);
    let max = Math.max(hi, 0);
    if (min === max) max = min + 1;
    const rough = (max - min) / steps;
    const power = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) || 10 * power;
    min = Math.floor(min / step + 1e-9) * step;
    max = Math.ceil(max / step - 1e-9) * step;
    const ticks = [];
    for (let v = min; v <= max + step / 2; v += step) ticks.push(round(v));
    return { min, max, ticks };
};

const tag = (name, attrs, inner = '') => {
    const list = Object.entries(attrs)
        .filter(([, v]) => v !== undefined && v !== null && v !== false)
        .map(([k, v]) => ` ${k}="${typeof v === 'number' ? round(v) : escapeChartText(v)}"`)
        .join('');
    return `<${name}${list}>${inner}</${name}>`;
};

const pointTip = (p, index, fmt) => `${p.label || fmt(index + 1)}: ${fmt(p.value)}`;

// Sizes are in pixels when the widget passes its measured size; text is drawn at 10px, and
// CH is the room one character takes.
const CH = 5.8;

const cartesian = (points, { style, target, xAxis, yAxis, fmt, labels, W, H }) => {
    const values = points.map((p) => p.value);
    const scale = niceScale(Math.min(...values, target ?? Infinity), Math.max(...values, target ?? -Infinity));
    const tickText = scale.ticks.map(fmt);
    const horizontal = style === 'hbar';
    const n = points.length;
    const labelOf = (p, i) => p.label || fmt(i + 1);

    const top = 10 + (yAxis && !horizontal ? 14 : 0);
    const bottom = H - (horizontal ? 18 : 20) - (xAxis ? 14 : 0);
    const longestLabel = Math.max(...points.map((p, i) => labelOf(p, i).length));
    const left = horizontal ? Math.min(W * 0.38, 8 + longestLabel * CH) : Math.max(22, 8 + Math.max(...tickText.map((s) => s.length)) * CH);
    const right = W - 8;
    const out = [];

    if (horizontal) {
        // Values run left to right; one row per point.
        const x = (v) => left + ((v - scale.min) / (scale.max - scale.min)) * (right - left);
        const band = (bottom - top) / n;
        const thick = Math.max(2, Math.min(22, band * 0.66));
        const font = Math.max(7, Math.min(10, band * 0.8));
        scale.ticks.forEach((v, i) => {
            out.push(tag('line', { class: v === 0 ? 'nchart-axis' : 'nchart-grid', x1: x(v), y1: top, x2: x(v), y2: bottom }));
            out.push(tag('text', { class: 'nchart-tick', x: x(v), y: bottom + 12, 'text-anchor': 'middle' }, escapeChartText(tickText[i])));
        });
        points.forEach((p, i) => {
            const cy = top + band * (i + 0.5);
            const x0 = x(0);
            const x1 = x(p.value);
            out.push(
                tag(
                    'g',
                    { class: 'nchart-mark' },
                    tag('title', {}, escapeChartText(pointTip(p, i, fmt))) +
                        tag('rect', { class: 'nchart-bar', x: Math.min(x0, x1), y: cy - thick / 2, width: Math.max(1, Math.abs(x1 - x0)), height: thick, rx: 2 }) +
                        tag('text', { class: 'nchart-label', x: left - 4, y: cy + font * 0.35, 'text-anchor': 'end', 'font-size': font }, escapeChartText(clip(labelOf(p, i), Math.floor((left - 8) / CH)))) +
                        (n <= 12 ? tag('text', { class: 'nchart-value', x: x1 + (p.value < 0 ? -3 : 3), y: cy + font * 0.35, 'text-anchor': p.value < 0 ? 'end' : 'start', 'font-size': font }, escapeChartText(fmt(p.value))) : '')
                )
            );
        });
        if (target !== null) {
            out.push(tag('line', { class: 'nchart-target', x1: x(target), y1: top - 2, x2: x(target), y2: bottom }));
            out.push(tag('text', { class: 'nchart-target-text', x: x(target), y: top - 3, 'text-anchor': 'middle' }, escapeChartText(fmt(target))));
        }
        if (xAxis) out.push(tag('text', { class: 'nchart-axis-title', x: (left + right) / 2, y: H - 3, 'text-anchor': 'middle' }, escapeChartText(xAxis)));
        return out.join('');
    }

    const y = (v) => bottom - ((v - scale.min) / (scale.max - scale.min)) * (bottom - top);
    const band = (right - left) / n;
    const cx = (i) => left + band * (i + 0.5);
    scale.ticks.forEach((v, i) => {
        out.push(tag('line', { class: v === 0 ? 'nchart-axis' : 'nchart-grid', x1: left, y1: y(v), x2: right, y2: y(v) }));
        out.push(tag('text', { class: 'nchart-tick', x: left - 4, y: y(v) + 3, 'text-anchor': 'end' }, escapeChartText(tickText[i])));
    });
    const showValues = n <= 12;
    if (style === 'bar') {
        const width = Math.max(2, Math.min(36, band * 0.62));
        points.forEach((p, i) => {
            const y0 = y(0);
            const y1 = y(p.value);
            out.push(
                tag(
                    'g',
                    { class: 'nchart-mark' },
                    tag('title', {}, escapeChartText(pointTip(p, i, fmt))) +
                        tag('rect', { class: 'nchart-bar', x: cx(i) - width / 2, y: Math.min(y0, y1), width, height: Math.max(1, Math.abs(y1 - y0)), rx: 2 }) +
                        (showValues ? tag('text', { class: 'nchart-value', x: cx(i), y: p.value < 0 ? y1 + 11 : y1 - 4, 'text-anchor': 'middle' }, escapeChartText(fmt(p.value))) : '')
                )
            );
        });
    } else {
        const line = points.map((p, i) => `${i ? 'L' : 'M'}${round(cx(i))} ${round(y(p.value))}`).join(' ');
        if (style === 'area') {
            const base = y(Math.min(Math.max(0, scale.min), scale.max));
            out.push(tag('path', { class: 'nchart-area', d: `${line} L${round(cx(n - 1))} ${round(base)} L${round(cx(0))} ${round(base)} Z` }));
        }
        out.push(tag('path', { class: 'nchart-line', d: line }));
        points.forEach((p, i) => {
            out.push(
                tag(
                    'g',
                    { class: 'nchart-mark' },
                    tag('title', {}, escapeChartText(pointTip(p, i, fmt))) +
                        tag('circle', { class: 'nchart-dot', cx: cx(i), cy: y(p.value), r: n > 16 ? 2.2 : 3 }) +
                        (showValues ? tag('text', { class: 'nchart-value', x: cx(i), y: y(p.value) - 6, 'text-anchor': 'middle' }, escapeChartText(fmt(p.value))) : '')
                )
            );
        });
    }
    // Category labels: as many as fit, evenly spaced.
    const every = Math.max(1, Math.ceil((n * 34) / (right - left)));
    points.forEach((p, i) => {
        if (i % every) return;
        out.push(tag('text', { class: 'nchart-label', x: cx(i), y: bottom + 13, 'text-anchor': 'middle' }, escapeChartText(clip(labelOf(p, i), Math.floor((band * every - 4) / CH)))));
    });
    if (target !== null) {
        out.push(tag('line', { class: 'nchart-target', x1: left, y1: y(target), x2: right, y2: y(target) }));
        out.push(tag('text', { class: 'nchart-target-text', x: right, y: y(target) - 3, 'text-anchor': 'end' }, escapeChartText(`${labels.target} ${fmt(target)}`)));
    }
    if (yAxis) out.push(tag('text', { class: 'nchart-axis-title', x: 2, y: 10, 'text-anchor': 'start' }, escapeChartText(yAxis)));
    if (xAxis) out.push(tag('text', { class: 'nchart-axis-title', x: (left + right) / 2, y: H - 3, 'text-anchor': 'middle' }, escapeChartText(xAxis)));
    return out.join('');
};

const pie = (points, { fmt, labels }) => {
    const slices = points.map((p, i) => ({ ...p, index: i })).filter((p) => p.value > 0);
    const total = slices.reduce((sum, p) => sum + p.value, 0);
    const R = 60;
    const r = 36;
    const c = 64;
    const at = (angle, radius) => [c + radius * Math.sin(angle), c - radius * Math.cos(angle)];
    let angle = 0;
    const paths = slices.map((p) => {
        const sweep = (p.value / total) * Math.PI * 2;
        const cls = `nchart-slice nchart-s${p.index % PIE_COLOURS}`;
        const tip = tag('title', {}, escapeChartText(`${pointTip(p, p.index, fmt)} (${Math.round((p.value / total) * 100)}%)`));
        let d;
        if (slices.length === 1) {
            d = `M${c} ${c - R} A${R} ${R} 0 1 1 ${c - 0.01} ${c - R} Z M${c} ${c - r} A${r} ${r} 0 1 0 ${c + 0.01} ${c - r} Z`;
        } else {
            const [x1, y1] = at(angle, R);
            const [x2, y2] = at(angle + sweep, R);
            const [x3, y3] = at(angle + sweep, r);
            const [x4, y4] = at(angle, r);
            const large = sweep > Math.PI ? 1 : 0;
            d = `M${round(x1)} ${round(y1)} A${R} ${R} 0 ${large} 1 ${round(x2)} ${round(y2)} L${round(x3)} ${round(y3)} A${r} ${r} 0 ${large} 0 ${round(x4)} ${round(y4)} Z`;
        }
        angle += sweep;
        return tag('g', { class: 'nchart-mark' }, tip + tag('path', { class: cls, d, 'fill-rule': 'evenodd' }));
    });
    const centre =
        tag('text', { class: 'nchart-pie-total', x: c, y: c + 2, 'text-anchor': 'middle' }, escapeChartText(fmt(total))) +
        tag('text', { class: 'nchart-pie-caption', x: c, y: c + 13, 'text-anchor': 'middle' }, escapeChartText(labels.total));
    const svg = `<svg class="nchart-svg nchart-pie" viewBox="0 0 128 128" role="img" aria-label="${escapeChartText(labels.aria)}">${paths.join('')}${total > 0 ? centre : ''}</svg>`;
    const legend = slices
        .map(
            (p) =>
                `<li class="nchart-legend-item"><span class="nchart-swatch nchart-s${p.index % PIE_COLOURS}"></span><span class="nchart-legend-label">${escapeChartText(p.label || fmt(p.index + 1))}</span><span class="nchart-legend-value">${escapeChartText(fmt(p.value))} · ${escapeChartText(fmt(Math.round((p.value / total) * 100)))}%</span></li>`
        )
        .join('');
    return `<div class="nchart-pie-wrap">${svg}${legend ? `<ul class="nchart-legend">${legend}</ul>` : ''}</div>`;
};

/**
 * The chart as HTML (an SVG, plus a legend for a pie), or '' when there is nothing to draw.
 * fmt formats numbers (the editor passes the language's); labels gives the words used inside:
 * { total, target, aria }.
 */
export const chartHtml = (block, { fmt = plainNumber, labels = {}, size = null } = {}) => {
    const points = chartPoints(block);
    if (!points.length) return '';
    const style = chartStyle(block);
    const words = { total: 'Total', target: 'Target', aria: 'Chart', ...labels };
    const format = (n) => fmt(round(n));
    // The widget passes the room it has; exports draw at 360 × 210 and scale with the page.
    const W = Math.round(Math.max(160, size?.width || 360));
    const H = Math.round(Math.max(110, size?.height || 210));
    if (style === 'pie') return `<div class="nchart">${pie(points, { fmt: format, labels: words })}</div>`;
    const body = cartesian(points, {
        style,
        target: chartTarget(block),
        xAxis: String(block.chartXAxis || '').trim(),
        yAxis: String(block.chartYAxis || '').trim(),
        fmt: format,
        labels: words,
        W,
        H,
    });
    return `<div class="nchart"><svg class="nchart-svg is-${style}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeChartText(words.aria)}">${body}</svg></div>`;
};
