// The lines of words read from a scanned page, [top, height, [[word, left, width], …]] in parts of the page's
// size, made comfortable to select.

const leftOf = ([, , words]) => words[0][1];
const rightOf = ([, , words]) => words[words.length - 1][1] + words[words.length - 1][2];

/**
 * The same lines, each reaching halfway to the ones above and below it in its column. Tesseract's are as tall
 * as the letters in them, so a finger or the pointer fell between lines, and the highlight was ragged.
 */
export function evenLines(lines) {
    const next = (line, way) => {
        const middle = line[0] + line[1] / 2;
        return lines
            .filter((other) => other !== line && leftOf(other) < rightOf(line) && rightOf(other) > leftOf(line))
            .map((other) => ({ other, away: (other[0] + other[1] / 2 - middle) * way }))
            .filter(({ other, away }) => away > Math.min(line[1], other[1]) * 0.4)
            .sort((a, b) => a.away - b.away)[0]?.other;
    };
    return lines.map((line) => {
        const [top, height, words] = line;
        const above = next(line, -1);
        const below = next(line, 1);
        // Half the gap to a neighbour, the same seen from either side; a gap wider than both lines is between paragraphs
        const edge = (other, gap) => (other && gap < Math.max(height, other[1]) ? gap / 2 : height * 0.1);
        const start = Math.max(0, top - edge(above, above && top - above[0] - above[1]));
        const end = Math.min(1, top + height + edge(below, below && below[0] - top - height));
        return end - start > height * 0.4 ? [start, end - start, words] : line;
    });
}

/** How far the empty space beside each line belongs to it, left and right: to the next column or the page's edge. */
export function besideLines(lines) {
    return lines.map((line) => {
        const [top, height] = line;
        const beside = lines.filter((other) => other !== line && Math.min(top + height, other[0] + other[1]) - Math.max(top, other[0]) > Math.min(height, other[1]) * 0.3);
        const left = leftOf(line);
        const right = rightOf(line);
        const before = beside.map(rightOf).filter((edge) => edge <= left);
        const after = beside.map(leftOf).filter((edge) => edge >= right);
        return [before.length ? (left - Math.max(...before)) / 2 : left, after.length ? (Math.min(...after) - right) / 2 : 1 - right];
    });
}
