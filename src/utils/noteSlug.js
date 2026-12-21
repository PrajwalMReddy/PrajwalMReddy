/**
 * A note's address: /admin/notes/<title as a slug>, such as /admin/notes/course-scheduling.
 * When two notes' titles give the same slug, each gets the end of its id too
 * (course-scheduling-f544cc), so an address always names one note. Old addresses that use the
 * whole id still open the note and are replaced by the new one.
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

/** The last part of a note's address: its slug, with the end of its id when another note shares the slug. */
export const noteSlug = (note, notes = []) => {
    const slug = slugifyTitle(note?.title);
    const id = idOf(note);
    const shared = notes.some((other) => idOf(other) !== id && slugifyTitle(other?.title) === slug);
    return shared && id ? `${slug}-${id.slice(-ID_TAIL)}` : slug;
};

export const notePath = (note, notes = []) => `/admin/notes/${encodeURIComponent(noteSlug(note, notes))}`;

/**
 * A link to a note from outside the notes page, where the other notes aren't known: its slug with
 * the end of its id, which always finds it. The notes page then shows its usual address.
 */
export const noteLinkPath = (note) => {
    const id = idOf(note);
    return `/admin/notes/${encodeURIComponent(id ? `${slugifyTitle(note?.title)}-${id.slice(-ID_TAIL)}` : slugifyTitle(note?.title))}`;
};

/**
 * The note an address names: a whole id (old links), a slug only one note has, or a slug with the
 * end of an id. A slug several notes share, from before a second one took it, opens the first.
 */
export const findNoteBySlug = (param, notes = []) => {
    const wanted = String(param ?? '').trim();
    if (!wanted) return null;
    const byId = notes.find((note) => idOf(note) === wanted);
    if (byId) return byId;
    const lower = wanted.toLowerCase();
    const exact = notes.filter((note) => slugifyTitle(note?.title) === lower);
    if (exact.length === 1) return exact[0];
    const tail = new RegExp(`^(.*)-([0-9a-f]{${ID_TAIL}})$`).exec(lower);
    if (tail) {
        const match = notes.find((note) => idOf(note).toLowerCase().endsWith(tail[2]) && slugifyTitle(note?.title) === tail[1]);
        if (match) return match;
        const byTail = notes.filter((note) => idOf(note).toLowerCase().endsWith(tail[2]));
        if (byTail.length === 1) return byTail[0];
    }
    return exact[0] || null;
};
