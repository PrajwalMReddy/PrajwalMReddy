/** Pictures uploaded in the CMS (/api/cms/upload). They are made small enough for a web page first. */
const API = '/api/cms/upload';
const MAX_BYTES = 2 * 1024 * 1024; // keep in step with lib/api-handlers/cms/upload.js
const SIDES = [2400, 1800, 1200]; // px on the longer side, tried in turn until the picture fits
const QUALITY = 0.86;

export const ACCEPTED_IMAGES = 'image/*';

const problem = (code) => Object.assign(new Error(code), { code });

const encode = (canvas, type) => new Promise((resolve) => { canvas.toBlob(resolve, type, QUALITY); });

/**
 * Drawn again, so whatever the camera wrote into the file, such as where the photo was taken, is left out:
 * anyone can open a picture on the site. GIFs stay as they are, to keep moving.
 */
async function prepare(file) {
    if (file.type === 'image/gif') {
        if (file.size > MAX_BYTES) throw problem('tooLarge');
        return file;
    }
    const address = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = address;
        await image.decode().catch(() => { throw problem('notImage'); });
        const { naturalWidth: width, naturalHeight: height } = image;
        if (!width || !height) throw problem('notImage');
        for (const side of SIDES) {
            const scale = Math.min(1, side / Math.max(width, height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(width * scale));
            canvas.height = Math.max(1, Math.round(height * scale));
            canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
            let blob = await encode(canvas, 'image/webp');
            // Safari can't make WebP and gives a PNG, which is far too big for a photo
            if (blob && blob.type !== 'image/webp' && file.type === 'image/jpeg') blob = await encode(canvas, 'image/jpeg');
            if (blob && blob.size <= MAX_BYTES) return blob;
        }
        throw problem('tooLarge');
    } finally {
        URL.revokeObjectURL(address);
    }
}

const toBase64 = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(problem('notImage'));
    reader.readAsDataURL(blob);
});

async function request(address, options) {
    const res = await fetch(address, { credentials: 'include', ...options });
    if (!res.ok) throw problem({ 413: 'tooLarge', 415: 'notImage', 507: 'noRoom' }[res.status] || 'failed');
    return res.json();
}

const replaced = new Set(); // ids of uploads that another picture took the place of

/** address: where the earlier picture is. One that came with the site, not from an upload, is left alone. */
export const pictureReplaced = (address) => {
    const [, id] = /^\/api\/cms\/images\/([a-f0-9]{24})/i.exec(address) || [];
    if (id) replaced.add(id);
};

/**
 * Deletes the replaced pictures from storage. Called once content is saved, as the site shows the earlier
 * picture until then. The server keeps any that are still used; those are tried again after the next save.
 */
export async function deleteReplaced() {
    await Promise.all([...replaced].map(async (id) => {
        replaced.delete(id);
        try {
            const res = await fetch(`${API}?id=${id}&unused=1`, { method: 'DELETE', credentials: 'include' });
            if (!res.ok && res.status !== 404) replaced.add(id);
        } catch (error) {
            replaced.add(id);
        }
    }));
}

/** Uploads a picture and resolves to its entry. A failure has a code: notImage, tooLarge, noRoom or failed. */
export async function uploadImage(file) {
    const data = await toBase64(await prepare(file));
    return request(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: file.name, data }),
    });
}
