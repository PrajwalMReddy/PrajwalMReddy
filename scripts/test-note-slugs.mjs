// Note addresses: a title's slug, unique among the notes, and old id links still found.
import { findNoteBySlug, noteLinkPath, notePath, noteSlug, slugifyTitle } from '../src/utils/noteSlug.js';

let passed = 0;
let failed = 0;
const check = (name, ok, detail = '') => {
    if (ok) passed += 1;
    else {
        failed += 1;
        console.log(`  FAIL ${name}${detail ? `\n       ${detail}` : ''}`);
    }
};

const notes = [
    { id: '6b1d7db0a2147c2d16f544cc', title: 'Course Scheduling' },
    { id: 'aaaa7db0a2147c2d16f5abcd', title: 'Plan' },
    { id: 'bbbb7db0a2147c2d16f50001', title: 'Plan!' },
    { id: 'cccc7db0a2147c2d16f50002', title: 'ಕನ್ನಡ ಟಿಪ್ಪಣಿ' },
    { id: 'dddd7db0a2147c2d16f50003', title: 'Café – Ideas' },
    { id: 'eeee7db0a2147c2d16f50004', title: '   ' },
];

check('a title becomes a slug', slugifyTitle('Course Scheduling') === 'course-scheduling');
check('accents and punctuation go', slugifyTitle('Café – Ideas') === 'cafe-ideas');
check('Kannada letters and vowel signs stay', slugifyTitle('ಕನ್ನಡ ಟಿಪ್ಪಣಿ') === 'ಕನ್ನಡ-ಟಿಪ್ಪಣಿ');
check('an empty title is "note"', slugifyTitle('  ') === 'note');
check('a long title is cut without a trailing hyphen', slugifyTitle('a '.repeat(80)).length <= 60 && !slugifyTitle('a '.repeat(80)).endsWith('-'));
check('a unique title is its address', notePath(notes[0], notes) === '/admin/notes/course-scheduling');
check('a shared slug gets the end of the id', noteSlug(notes[1], notes) === 'plan-f5abcd' && noteSlug(notes[2], notes) === 'plan-f50001');
check('every address finds its note', notes.every((note) => findNoteBySlug(noteSlug(note, notes), notes) === note));
check('an old id link finds its note', findNoteBySlug('6b1d7db0a2147c2d16f544cc', notes) === notes[0]);
check('a link from outside the notes page finds its note', notes.every((note) => findNoteBySlug(decodeURIComponent(noteLinkPath(note).split('/').pop()), notes) === note));
check('a renamed note is still found by the end of its id', findNoteBySlug('old-title-f544cc', notes) === notes[0]);
check('an unknown address finds nothing', findNoteBySlug('nothing-here', notes) === null);
check('a slug that only looks like it ends in an id still matches its title', findNoteBySlug('cafe-facade', [...notes, { id: 'ffff7db0a2147c2d16f50005', title: 'Cafe facade' }])?.title === 'Cafe facade');

console.log(`note slugs: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
