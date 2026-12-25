/**
 * A Library item's address: /admin/library/<name>-<the last 6 characters of its id>, made and found
 * the same way as a note's (see noteSlug.js), so it stays the same item after a rename, and older
 * addresses with the whole id still open it.
 */
import { findNoteBySlug, noteSlug } from './noteSlug.js';

const asNote = (item) => {
    const name = String(item.name || '').replace(/(\.(pdf|jpe?g|png|webp|gif|avif|mp3|m4a|aac|ogg|wav|weba|mp4|webm|mov))+$/i, '');
    return { id: item.id, title: /[\p{L}\p{N}]/u.test(name) ? name : 'item' };
};

export const librarySlug = (item) => noteSlug(asNote(item));

export const libraryPath = (item) => `/admin/library/${encodeURIComponent(librarySlug(item))}`;

export const findLibraryItem = (param, items) => {
    const found = findNoteBySlug(param, (items || []).map(asNote));
    return found ? items.find((item) => item.id === found.id) : null;
};
