/**
 * Project images are shown 64 pixels wide, but the originals are up to 7680. The build shrinks
 * them (public/projects and the logo); the originals stay as they are.
 */
const sharp = require('sharp');

const SIZE = 192; // three times the shown size, for sharp screens

const toPng = (content) => sharp(content, { unlimited: true })
    .resize(SIZE, SIZE, { fit: 'inside', withoutEnlargement: true })
    .png({ palette: true, quality: 90, effort: 10 })
    .toBuffer();

module.exports = async function smallProjectImage(content, file) {
    if (/\.png$/i.test(file)) {
        const small = await toPng(content);
        return small.length < content.length ? small : content;
    }
    // A drawing with a large picture inside it
    if (/\.svg$/i.test(file) && content.length > 100 * 1024) {
        const small = await toPng(content);
        const { width, height } = await sharp(small).metadata();
        return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
            + `<image width="${width}" height="${height}" xlink:href="data:image/png;base64,${small.toString('base64')}"/></svg>`;
    }
    return content;
};
