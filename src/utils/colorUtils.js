// Utility functions for color switching and interpolation

// The hover cycle on the home heading walks through the site palette (see site.css):
// ink, forest, moss, brass, laterite, mute, and back to ink.
export const colorStopsLight = [
    {pct: 0, color: '#1C2A2A'}, {pct: 0.16, color: '#2D6A2B'}, {pct: 0.33, color: '#3B7A2C'},
    {pct: 0.5, color: '#8F6410'}, {pct: 0.66, color: '#8C2A1E'}, {pct: 0.83, color: '#55625F'},
    {pct: 1, color: '#1C2A2A'},
];

export const colorStopsDark = [
    {pct: 0, color: '#E4ECE7'}, {pct: 0.16, color: '#B9C8C4'}, {pct: 0.33, color: '#8DB07A'},
    {pct: 0.5, color: '#E0B04E'}, {pct: 0.66, color: '#C9644B'}, {pct: 0.83, color: '#9AB2AD'},
    {pct: 1, color: '#E4ECE7'},
];

export const isDarkMode = () => document.body.classList.contains('dark-mode');

export function interpolateColor(color1, color2, t) {
    // Remove # and parse
    const c1 = color1.substring(1);
    const c2 = color2.substring(1);
    const r1 = parseInt(c1.substring(0, 2), 16), g1 = parseInt(c1.substring(2, 4), 16),
        b1 = parseInt(c1.substring(4, 6), 16);
    const r2 = parseInt(c2.substring(0, 2), 16), g2 = parseInt(c2.substring(2, 4), 16),
        b2 = parseInt(c2.substring(4, 6), 16);
    const r = Math.round(r1 + (r2 - r1) * t);
    const g = Math.round(g1 + (g2 - g1) * t);
    const b = Math.round(b1 + (b2 - b1) * t);
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function getInterpolatedColorAtPercent(pct, stops) {
    for (let i = 1; i < stops.length; i++) {
        if (pct <= stops[i].pct) {
            const prev = stops[i - 1];
            const next = stops[i];
            const localT = (pct - prev.pct) / (next.pct - prev.pct);
            return interpolateColor(prev.color, next.color, localT);
        }
    }
    return stops[stops.length - 1].color;
} 