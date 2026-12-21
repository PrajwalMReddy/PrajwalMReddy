/**
 * A note's address: /admin/notes/<title as a slug>-<the last 6 characters of its id>, such as
 * /admin/notes/course-scheduling-f544cc. The id's end makes it unique and keeps a link working
 * after the note is renamed; the title only makes it readable. Older addresses still open the
 * note and are replaced by this one: the whole id, and the title alone (from when a unique title
 * went without the id's end).
 */

const MAX_SLUG = 60;
const ID_TAIL = 6;

/** The title as a slug: lower case, letters and digits (any script) joined by single hyphens. */
export const slugifyTitle = (title) => {
    const slug = String(title ?? '')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '') // accents on Latin letters
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, MAX_SLUG)
        .replace(/-+$/g, '');
    return slug || 'note';
};

const idOf = (note) => String(note?.id ?? note?._id ?? '');

/** The last part of a note's address: its slug and the end of its id. */
export const noteSlug = (note) => {
    const slug = slugifyTitle(note?.title);
    const id = idOf(note);
    return id ? `${slug}-${id.slice(-ID_TAIL).toLowerCase()}` : slug;
};

export const notePath = (note) => `/admin/notes/${encodeURIComponent(noteSlug(note))}`;

/**
 * The note an address names: a slug with the end of an id (the title part may be out of date),
 * a whole id, or a title alone. A title several notes share opens the first of them.
 */
export const findNoteBySlug = (param, notes = []) => {
    const wanted = String(param ?? '').trim();
    if (!wanted) return null;
    const byId = notes.find((note) => idOf(note) === wanted);
    if (byId) return byId;
    const lower = wanted.toLowerCase();
    const tail = new RegExp(`^(.*)-([0-9a-f]{${ID_TAIL}})$`).exec(lower);
    if (tail) {
        const byTail = notes.filter((note) => idOf(note).toLowerCase().endsWith(tail[2]));
        // Two ids with the same end: the title tells them apart.
        const match = byTail.length > 1 ? byTail.find((note) => slugifyTitle(note?.title) === tail[1]) : byTail[0];
        if (match) return match;
    }
    return notes.find((note) => slugifyTitle(note?.title) === lower) || null;
};
