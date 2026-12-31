/**
 * Website changelog shown at /admin/changelog, grouped by date (newest first).
 *
 * Add an entry for every change that ships, at the top of the list:
 *   { date: 'YYYY-MM-DD', area: '<one of CHANGELOG_AREAS>', en: '...', kn: '...' }
 * Several entries can share a date; they show together under that day.
 * Kannada follows src/locales/KANNADA_STYLE.md (Kannada numerals in running text).
 */

export const CHANGELOG_AREAS = [
    'site',
    'admin',
    'dashboard',
    'todo',
    'notes',
    'budget',
    'networking',
    'library',
    'screenTime',
    'cms',
    'konami',
    'data',
    'mcp',
];

export const CHANGELOG = [
    // 2026-12-31
    { date: '2026-12-31', area: 'cms', en: 'Skills, contact links, updates and collections share one tidy look. Skills and links open with a click and are dragged into order.', kn: 'ಕಲಿಕೆಗಳು, ಕೊಂಡಿಗಳು, ಸುದ್ದಿಗಳು ಮತ್ತು ಸಂಗ್ರಹಗಳು ಈಗ ಒಂದೇ ರೀತಿ ಅಚ್ಚುಕಟ್ಟಾಗಿ ಕಾಣುತ್ತವೆ. ಕಲಿಕೆಗಳನ್ನು ಮತ್ತು ಕೊಂಡಿಗಳನ್ನು ಒತ್ತಿ ಮಾರ್ಪಾಡಿಸಿ, ಎಳೆದು ಸರದಿ ಬದಲಿಸಿ.' },
    { date: '2026-12-31', area: 'site', en: 'The public pages open much faster: visitors no longer download the admin, pictures are as small as they are shown, and the page doesn\'t jump while it loads.', kn: 'ಸಾರ್ವಜನಿಕ ಪುಟಗಳು ಈಗ ಬಹಳ ಬೇಗ ತೆರೆಯುತ್ತವೆ: ನೋಡುಗರಿಗೆ ಆಡಳಿತದ ಸಂಕೇತ ಬರುವುದಿಲ್ಲ, ಚಿತ್ರಗಳು ಬೇಕಾದಶ್ಟೇ ಸಣ್ಣದಾಗಿವೆ, ಮತ್ತು ತುಂಬುವಾಗ ಪುಟ ಜಿಗಿಯುವುದಿಲ್ಲ.' },
    { date: '2026-12-31', area: 'site', en: 'A new Updates page tells what is happening in your life, as a timeline. The three newest updates also show on the home page.', kn: 'ನಿಮ್ಮ ಬದುಕಿನಲ್ಲಿ ನಡೆಯುತ್ತಿರುವುದನ್ನು ಕಾಲರೇಕೆಯಾಗಿ ಹೇಳುವ ಹೊಸ ಸುದ್ದಿಯ ಪುಟ ಬಂದಿದೆ. ಅದರ ಹೊಸ ಮೂರು ಸುದ್ದಿಗಳು ಮನೆಪುಟದಲ್ಲೂ ಕಾಣುತ್ತವೆ.' },
    { date: '2026-12-31', area: 'site', en: 'Collection items you feature show together on the home page, each with the section it is from.', kn: 'ನೀವು ಬೆಳಗಿಸಿದ ಸಂಗ್ರಹದ ಅಂಶಗಳು ಮನೆಪುಟದಲ್ಲಿ ಒಟ್ಟಿಗೆ ಕಾಣುತ್ತವೆ; ಪ್ರತಿಯೊಂದೂ ಯಾವ ಬಾಗದ್ದು ಎಂದು ತೋರಿಸುತ್ತದೆ.' },
    { date: '2026-12-31', area: 'site', en: 'The KannadaDisco pages are in standard Kannada.', kn: 'ಕನ್ನಡ ಡಿಸ್ಕೋ ಪುಟಗಳು ಈಗ ರೂಡಿಯ ಬರಹದ ಕನ್ನಡದಲ್ಲಿವೆ.' },
    { date: '2026-12-31', area: 'cms', en: 'Every section saves on its own as you type, and says when it has. If saving fails, it tries again. Only adding something new needs a button.', kn: 'ಎಲ್ಲ ಬಾಗಗಳೂ ನೀವು ಬರೆಯುತ್ತಿದ್ದಂತೆ ತಾವಾಗಿಯೇ ಉಳಿಯುತ್ತವೆ, ಮತ್ತು ಉಳಿದಾಗ ತಿಳಿಸುತ್ತವೆ. ಉಳಿಸಲು ಆಗದಿದ್ದರೆ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುತ್ತವೆ. ಹೊಸದನ್ನು ಸೇರಿಸಲು ಮಾತ್ರ ಗುಂಡಿ ಒತ್ತಬೇಕು.' },
    { date: '2026-12-31', area: 'cms', en: 'The skills and the About page\'s links take much less room, the feature button is the same everywhere, and a new section no longer asks for an ID.', kn: 'ಕಲಿಕೆಗಳು ಮತ್ತು ನನ್ನ ಬಗ್ಗೆ ಪುಟದ ಕೊಂಡಿಗಳು ಈಗ ಕಡಿಮೆ ಜಾಗ ತೆಗೆದುಕೊಳ್ಳುತ್ತವೆ, ಬೆಳಗಿಸುವ ಗುಂಡಿ ಎಲ್ಲೆಡೆ ಒಂದೇ ರೀತಿ ಇದೆ, ಮತ್ತು ಹೊಸ ಬಾಗಕ್ಕೆ ಗುರುತನ್ನು ಬರೆಯಬೇಕಿಲ್ಲ.' },
    { date: '2026-12-31', area: 'konami', en: 'The Konami level editor draws levels just as the game shows them. Levels can be up to 48 rows high, rewards can be buried in the ground, and there is undo, zoom, copy and duplicate. It works by touch too. The six levels are redrawn to use all this.', kn: 'ಕೊನಮಿ ಹಂತ ಸಂಪಾದಕದಲ್ಲಿ ಹಂತಗಳು ಈಗ ಆಟದಲ್ಲಿ ಕಾಣುವಂತೆಯೇ ಕಾಣುತ್ತವೆ. ಹಂತಗಳು ೪೮ ಸಾಲುಗಳಷ್ಟು ಎತ್ತರ ಇರಬಹುದು, ಬಹುಮಾನಗಳನ್ನು ನೆಲದೊಳಗೆ ಹುದುಗಿಸಬಹುದು, ಮಾಡಿದ್ದನ್ನು ಹಿಂದಕ್ಕೆ ಪಡೆಯಬಹುದು, ಹಿಗ್ಗಿಸಬಹುದು, ನಕಲು ಮಾಡಬಹುದು. ಬೆರಳಿನಿಂದಲೂ ಬಿಡಿಸಬಹುದು. ಆರು ಹಂತಗಳನ್ನೂ ಹೊಸದಾಗಿ ಬಿಡಿಸಲಾಗಿದೆ.' },
    { date: '2026-12-31', area: 'konami', en: 'The world of the Konami game can be broken: blasts crack and carve stone, ground that nothing holds up comes down in one piece, crates and loose earth fall, and barrels set each other off (a dash kicks one along). There are three abilities to find and use with C: a bomb, a spear that sticks in walls as a step, and a drill. The infinite run has rooms under the ground, with coins and gems buried in the stone.', kn: 'ಕೊನಮಿ ಆಟದ ನೆಲವನ್ನು ಈಗ ಒಡೆಯಬಹುದು: ಸಿಡಿತ ಕಲ್ಲನ್ನು ಬಿರುಕುಗೊಳಿಸಿ ಕೊರೆಯುತ್ತದೆ, ಆದಾರ ಕಳೆದುಕೊಂಡ ನೆಲ ಒಟ್ಟಿಗೆ ಕುಸಿಯುತ್ತದೆ, ಪೆಟ್ಟಿಗೆ ಮತ್ತು ಸಡಿಲ ಮಣ್ಣು ಬೀಳುತ್ತವೆ, ಒಂದು ಪೀಪಾಯಿ ಸಿಡಿದರೆ ಪಕ್ಕದವೂ ಸಿಡಿಯುತ್ತವೆ (ನುಗ್ಗಿದರೆ ಪೀಪಾಯಿ ಉರುಳುತ್ತದೆ). C ಒತ್ತಿ ಬಳಸುವ ಮೂರು ಸಾದನಗಳಿವೆ: ಸಿಡಿಗುಂಡು, ಗೋಡೆಗೆ ನೆಟ್ಟು ಮೆಟ್ಟಿಲಾಗುವ ಈಟಿ, ಕೊರೆಗ. ಕೊನೆಯಿಲ್ಲದ ಓಟದಲ್ಲಿ ನೆಲದ ಕೆಳಗೆ ಕೋಣೆಗಳಿವೆ, ಕಲ್ಲಿನೊಳಗೆ ನಾಣ್ಯ ಮತ್ತು ಹರಳುಗಳು ಹುದುಗಿವೆ.' },
    { date: '2026-12-31', area: 'konami', en: 'Six new levels replace the four old ones in the Konami game, and the level editor\'s tools are one tidy list.', kn: 'ಕೊನಮಿ ಆಟದ ನಾಲ್ಕು ಹಳೆಯ ಹಂತಗಳ ಬದಲು ಆರು ಹೊಸ ಹಂತಗಳಿವೆ. ಹಂತ ಸಂಪಾದಕದ ಸಾದನಗಳು ಈಗ ಒಂದೇ ಅಚ್ಚುಕಟ್ಟಾದ ಪಟ್ಟಿಯಲ್ಲಿವೆ.' },
    { date: '2026-12-31', area: 'konami', en: 'The Konami code only works on the public site; typed on an admin page it does nothing.', kn: 'ಕೊನಮಿ ಆಟ ತೆರೆಯುವ ಕೀಲಿಗಳು ಈಗ ಸಾರ್ವಜನಿಕ ಪುಟಗಳಲ್ಲಿ ಮಾತ್ರ ಕೆಲಸ ಮಾಡುತ್ತವೆ, ಆಡಳಿತ ಪುಟಗಳಲ್ಲಿ ಅಲ್ಲ.' },
    { date: '2026-12-31', area: 'konami', en: 'The Konami game is faster and has much more to do: dash (X), pound the ground (S in the air) and kick off walls; springs, moving, falling and rising platforms, crates, spikes and gems off the main path; bugs that fly, charge or are covered in spikes; a shield, a magnet and a rush. In the infinite run the ground collapses behind you and each stage brings something new in new scenery. Coins and bugs in a row multiply the score, the best score is kept, and there is music (M turns the sound off, P pauses).', kn: 'ಕೊನಮಿ ಆಟ ಈಗ ಹೆಚ್ಚು ವೇಗವಾಗಿದೆ, ಮಾಡಲು ಬಹಳಶ್ಟಿದೆ: ನುಗ್ಗಬಹುದು (X), ಗಾಳಿಯಿಂದ ನೆಲ ಕುಟ್ಟಬಹುದು (S), ಗೋಡೆಯಿಂದ ಚಿಮ್ಮಬಹುದು. ಸುರುಳಿಗಳು, ಚಲಿಸುವ, ಬೀಳುವ ಮತ್ತು ಏರಿಳಿಯುವ ಹಲಗೆಗಳು, ಪೆಟ್ಟಿಗೆಗಳು, ಮುಳ್ಳುಗಳು, ಅಡಗಿದ ಹರಳುಗಳಿವೆ. ಹಾರುವ, ನುಗ್ಗುವ, ಮುಳ್ಳಿನ ಹುಳಗಳಿವೆ. ಗುರಾಣಿ, ಅಯಸ್ಕಾಂತ, ಮಿಂಚಿನ ಓಟ ಸಿಗುತ್ತವೆ. ಕೊನೆಯಿಲ್ಲದ ಓಟದಲ್ಲಿ ಹಿಂದೆ ನೆಲ ಕುಸಿಯುತ್ತದೆ, ಪ್ರತಿ ಹಂತದಲ್ಲೂ ಹೊಸ ನೋಟ, ಹೊಸ ಸವಾಲು. ಸತತವಾಗಿ ನಾಣ್ಯ, ಹುಳ ಹಿಡಿದರೆ ಅಂಕ ಹೆಚ್ಚುತ್ತದೆ, ಅತಿ ಹೆಚ್ಚು ಅಂಕ ಉಳಿಯುತ್ತದೆ. ಸಂಗೀತವೂ ಇದೆ (ದನಿಗೆ M, ನಿಲ್ಲಿಸಲು P).' },
    { date: '2026-12-31', area: 'konami', en: 'The level editor has all the new pieces, grouped by kind, and settings for each level: its scenery, whether the ground collapses behind the player, and whether gaps in the floor are pits. "Play level" tries the level at once, without saving it. Connected AI apps know the new pieces too.', kn: 'ಹಂತ ಸಂಪಾದಕದಲ್ಲಿ ಹೊಸ ತುಣುಕುಗಳೆಲ್ಲ ಇವೆ, ಬಗೆಯಂತೆ ಗುಂಪಾಗಿವೆ. ಪ್ರತಿ ಹಂತಕ್ಕೂ ಅಳವಡಿಕೆಗಳಿವೆ: ಅದರ ನೋಟ, ಹಿಂದೆ ನೆಲ ಕುಸಿಯಬೇಕೇ, ನೆಲದ ತೆರಪುಗಳು ಹಳ್ಳಗಳೇ. "ಹಂತ ಆಡಿ" ಒತ್ತಿದರೆ ಉಳಿಸದೆಯೇ ಹಂತವನ್ನು ಆಡಿ ನೋಡಬಹುದು. AI ಸಹಾಯಕಗಳಿಗೂ ಹೊಸ ತುಣುಕುಗಳು ಗೊತ್ತು.' },
    // 2026-12-29
    { date: '2026-12-29', area: 'budget', en: 'Expenses and income are tidier on a phone: the date box stays inside its card, the filters open with a button, and each entry is shorter, with pictures for editing and deleting.', kn: 'ಚಿಕ್ಕ ಪರದೆಯಲ್ಲಿ ಕರ್ಚು ಮತ್ತು ವರಮಾನದ ಪುಟಗಳು ಈಗ ಅಚ್ಚುಕಟ್ಟಾಗಿವೆ: ದಿನಾಂಕದ ಚೌಕ ತನ್ನ ಜಾಗದಿಂದ ಹೊರಗೆ ಹೋಗುವುದಿಲ್ಲ, ಸೋಸುವಿಕೆ ಗುಂಡಿ ಒತ್ತಿದಾಗ ಮಾತ್ರ ತೆರೆಯುತ್ತದೆ, ಪ್ರತಿ ದಾಕಲೆಯೂ ಚಿಕ್ಕದಾಗಿದೆ.' },
    { date: '2026-12-29', area: 'notes', en: 'Full screen on a phone gives the room to the note: the widgets to add are one row to swipe along, the widgets of the note keep their height, and their corner buttons no longer cover what is in them.', kn: 'ಚಿಕ್ಕ ಪರದೆಯಲ್ಲಿ ಪೂರ್ತಿ ಪರದೆಗೆ ಹೋದಾಗ ಟಿಪ್ಪಣಿಗೇ ಹೆಚ್ಚು ಜಾಗ ಸಿಗುತ್ತದೆ: ಸೇರಿಸುವ ತುಣುಕುಗಳು ಒಂದೇ ಸಾಲಿನಲ್ಲಿವೆ, ಟಿಪ್ಪಣಿಯ ತುಣುಕುಗಳು ತಮ್ಮ ಎತ್ತರವನ್ನು ಉಳಿಸಿಕೊಳ್ಳುತ್ತವೆ, ಮೂಲೆಯ ಗುಂಡಿಗಳು ಬರಹವನ್ನು ಮುಚ್ಚುವುದಿಲ್ಲ.' },
    { date: '2026-12-29', area: 'library', en: 'Without internet, the page of books saved to listen says what can be used, and shows for each book which pages are saved and how long they are.', kn: 'ಅಂತರ್ಜಾಲ ಇಲ್ಲದಾಗ, ಕೇಳಲು ಉಳಿಸಿದ ಪುಸ್ತಕಗಳ ಪುಟ ಈಗ ಏನನ್ನು ಬಳಸಬಹುದು ಎಂದು ಹೇಳುತ್ತದೆ. ಪ್ರತಿ ಪುಸ್ತಕದ ಯಾವ ಪುಟಗಳು ಉಳಿದಿವೆ, ಅವು ಎಶ್ಟು ಹೊತ್ತಿನವು ಎಂಬುದನ್ನೂ ತೋರಿಸುತ್ತದೆ.' },
    // 2026-12-28
    { date: '2026-12-28', area: 'library', en: 'Text in Hindi, Tamil, Telugu, Malayalam and other Indian scripts is read aloud too, by the Kannada voice, instead of being skipped.', kn: 'ಹಿಂದಿ, ತಮಿಳು, ತೆಲುಗು, ಮಲಯಾಳಂ ಮುಂತಾದ ನುಡಿಗಳ ಬರಹವನ್ನೂ ಈಗ ಕನ್ನಡದ ದನಿ ಓದಿ ಹೇಳುತ್ತದೆ. ಮೊದಲು ಅದನ್ನು ಬಿಡಲಾಗುತ್ತಿತ್ತು.' },
    { date: '2026-12-28', area: 'library', en: 'When a PDF is read aloud, its cover and title pages are read from top to bottom, and a title is no longer taken for a running header.', kn: 'PDF ಓದಿ ಹೇಳುವಾಗ ಹೊದಿಕೆ ಮತ್ತು ತಲೆಬರಹದ ಪುಟಗಳನ್ನು ಮೇಲಿನಿಂದ ಕೆಳಗೆ ಓದಲಾಗುತ್ತದೆ. ಪುಸ್ತಕದ ಹೆಸರು ಈಗ ಬಿಟ್ಟುಹೋಗುವುದಿಲ್ಲ.' },
    { date: '2026-12-28', area: 'library', en: 'The speed of listening is chosen from a small panel in the colours of the site, with all speeds in view.', kn: 'ಕೇಳುವ ವೇಗವನ್ನು ಈಗ ಜಾಲತಾಣದ ಬಣ್ಣಗಳ ಚಿಕ್ಕ ಪಟ್ಟಿಯಿಂದ ಆರಿಸಬಹುದು. ಎಲ್ಲಾ ವೇಗಗಳು ಒಟ್ಟಿಗೆ ಕಾಣುತ್ತವೆ.' },
    { date: '2026-12-28', area: 'library', en: 'PDFs are read aloud like an audiobook: only the text and its headings. Page numbers, running headers, footnotes and their marks, citations, web addresses, tables, captions, equations and lists of sources are left out.', kn: 'PDFಗಳನ್ನು ಈಗ ಪುಸ್ತಕ ಓದಿ ಹೇಳುವಂತೆಯೇ ಓದಲಾಗುತ್ತದೆ: ಬರಹ ಮತ್ತು ಅದರ ತಲೆಬರಹಗಳನ್ನು ಮಾತ್ರ. ಪುಟದ ಸಂಕ್ಯೆ, ಪುಟದ ಮೇಲಿನ ಹೆಸರು, ಅಡಿ ಟಿಪ್ಪಣಿ, ಆಕರಗಳು, ಜಾಲತಾಣದ ವಿಳಾಸ, ಕೋಶ್ಟಕ, ಚಿತ್ರದ ವಿವರ ಮತ್ತು ಸಮೀಕರಣಗಳನ್ನು ಬಿಡಲಾಗುತ್ತದೆ.' },
    { date: '2026-12-28', area: 'library', en: 'The listening bar has all its buttons in view, without a menu, and English is always read by Michael.', kn: 'ಕೇಳುವ ಪಟ್ಟಿಯ ಎಲ್ಲಾ ಗುಂಡಿಗಳು ಈಗ ನೇರವಾಗಿ ಕಾಣುತ್ತವೆ. ಇಂಗ್ಲಿಶ್ ಬರಹಕ್ಕೆ ಈಗ ಒಂದೇ ದನಿ ಇದೆ.' },
    { date: '2026-12-28', area: 'library', en: 'Listening takes less space: the computer prepares one to two hours ahead of your place, and more as you listen. What you heard is kept, books saved on a device get the new pages on their own, and you can prepare from any page.', kn: 'ಕೇಳುವ ಪುಸ್ತಕಗಳಿಗೆ ಈಗ ಕಡಿಮೆ ಜಾಗ ಸಾಕು: ನೀವಿರುವಲ್ಲಿಂದ ಮುಂದಿನ ಒಂದೆರಡು ಗಂಟೆಯಶ್ಟನ್ನು ಗಣಕ ಸಿದ್ದಪಡಿಸುತ್ತದೆ, ಕೇಳಿದಂತೆ ಇನ್ನಶ್ಟನ್ನು ಸೇರಿಸುತ್ತದೆ. ಕೇಳಿದ್ದು ಅಳಿಯುವುದಿಲ್ಲ, ಸಾದನದಲ್ಲಿ ಉಳಿಸಿದ ಪುಸ್ತಕಗಳಿಗೆ ಹೊಸ ಪುಟಗಳು ತಾವಾಗಿಯೇ ಸೇರುತ್ತವೆ, ಯಾವ ಪುಟದಿಂದ ಬೇಕಾದರೂ ಸಿದ್ದಪಡಿಸಬಹುದು.' },
    { date: '2026-12-28', area: 'library', en: 'PDFs read aloud can be heard: the audio made at first was silent. Those pages are prepared again on their own.', kn: 'PDFಗಳನ್ನು ಓದಿ ಹೇಳುವ ದನಿ ಈಗ ಕೇಳಿಸುತ್ತದೆ: ಮೊದಲು ಸಿದ್ದಪಡಿಸಿದ ಪುಟಗಳಲ್ಲಿ ದನಿ ಇರಲಿಲ್ಲ. ಆ ಪುಟಗಳು ತಾವಾಗಿಯೇ ಮತ್ತೆ ಸಿದ್ದವಾಗುತ್ತವೆ.' },
    { date: '2026-12-28', area: 'library', en: 'The bar for preparing a PDF to listen to is one short row, with the voice and the button side by side.', kn: 'ಕೇಳಲು PDFಅನ್ನು ಸಿದ್ದಪಡಿಸುವ ಪಟ್ಟಿ ಈಗ ಚಿಕ್ಕದಾಗಿದೆ: ದನಿಯ ಆಯ್ಕೆ ಮತ್ತು ಗುಂಡಿ ಒಂದೇ ಸಾಲಿನಲ್ಲಿವೆ.' },
    { date: '2026-12-28', area: 'library', en: 'Listen to PDFs: press the headphones, and a natural voice reads the book aloud, also with the phone locked. The sentence being read is marked, and every device goes on from where you stopped. A computer prepares the audio while the site is open on it.', kn: 'PDFಗಳನ್ನು ಕೇಳಿ: ಪುಸ್ತಕವನ್ನು ಈಗ ಸಹಜವಾದ ದನಿಯಲ್ಲಿ ಓದಿ ಹೇಳಿಸಬಹುದು, ಪರದೆ ಆರಿದ್ದರೂ ಅದು ನಿಲ್ಲುವುದಿಲ್ಲ. ಓದುತ್ತಿರುವ ವಾಕ್ಯ ಎದ್ದು ಕಾಣುತ್ತದೆ, ನಿಲ್ಲಿಸಿದಲ್ಲಿಂದಲೇ ಎಲ್ಲಾ ಸಾದನಗಳಲ್ಲೂ ಮುಂದುವರಿಯಬಹುದು. ಜಾಲತಾಣ ತೆರೆದಿರುವ ಗಣಕ ದನಿಯನ್ನು ಸಿದ್ದಪಡಿಸುತ್ತದೆ.' },
    { date: '2026-12-28', area: 'library', en: 'Save a book on your phone to listen without internet: open ⋯ beside the player. Without internet the site shows your saved books.', kn: 'ಅಂತರ್ಜಾಲ ಇಲ್ಲದಿದ್ದರೂ ಕೇಳಲು ಪುಸ್ತಕವನ್ನು ಸಾದನದಲ್ಲಿ ಉಳಿಸಬಹುದು. ಅಂತರ್ಜಾಲ ಇಲ್ಲದಾಗ ಜಾಲತಾಣ ಉಳಿಸಿದ ಪುಸ್ತಕಗಳನ್ನು ತೋರಿಸುತ್ತದೆ.' },
    { date: '2026-12-28', area: 'data', en: 'The audio of PDFs is part of the storage list and of backups. When room runs out, the books you listened to longest ago lose their audio first.', kn: 'PDFಗಳ ದನಿ ಈಗ ಸಂಗ್ರಹದ ಪಟ್ಟಿಯಲ್ಲಿ ಮತ್ತು ಉಳಿಸಿಟ್ಟ ಪ್ರತಿಗಳಲ್ಲಿ ಸೇರಿದೆ. ಜಾಗ ಮುಗಿದಾಗ, ಬಹಳ ಹಿಂದೆ ಕೇಳಿದ ಪುಸ್ತಕಗಳ ದನಿ ಮೊದಲು ಅಳಿಯುತ್ತದೆ.' },
    { date: '2026-12-28', area: 'data', en: 'Deleting a note now removes its voice memos from the database at once. A memo taken out of a note goes a day later, so undo still works. Deleted reminders and contacts leave no “read” marks behind.', kn: 'ಟಿಪ್ಪಣಿಯನ್ನು ಅಳಿಸಿದರೆ ಅದರ ದನಿ ಟಿಪ್ಪಣಿಗಳೂ ಕೂಡಲೇ ಪೂರ್ತಿಯಾಗಿ ಅಳಿಯುತ್ತವೆ. ಟಿಪ್ಪಣಿಯಿಂದ ತೆಗೆದ ದನಿ ಒಂದು ದಿನದ ನಂತರ ಅಳಿಯುತ್ತದೆ, ಅಶ್ಟರೊಳಗೆ ಅದನ್ನು ಮರಳಿ ತರಬಹುದು. ಅಳಿಸಿದ ನೆನಪುಗಳ ಮತ್ತು ನಂಟುಗಳ “ಓದಿದೆ” ಗುರುತುಗಳೂ ಉಳಿಯುವುದಿಲ್ಲ.' },
    { date: '2026-12-28', area: 'library', en: 'Tags: add them to anything in the Library, see them in the list and filter by them, the same way as for tasks and contacts.', kn: 'ಹಣೆಪಟ್ಟಿಗಳು: ಪುಸ್ತಕಾಲಯದಲ್ಲಿ ಯಾವುದಕ್ಕಾದರೂ ಹಣೆಪಟ್ಟಿ ಸೇರಿಸಬಹುದು, ಪಟ್ಟಿಯಲ್ಲಿ ನೋಡಬಹುದು, ಅವುಗಳಿಂದ ಸೋಸಬಹುದು. ಕೆಲಸಗಳಲ್ಲಿ ಮತ್ತು ನಂಟುಗಳಲ್ಲಿ ಇರುವಂತೆಯೇ.' },
    { date: '2026-12-28', area: 'library', en: 'PDFs in full screen, now on phones too: the bars go when you scroll down and come back when you scroll up.', kn: 'ಪೂರ್ತಿ ಪರದೆಯಲ್ಲಿ PDF ಓದುವಾಗ, ಕೆಳಗೆ ಸರಿಸಿದರೆ ಮೇಲಿನ ಮತ್ತು ಕೆಳಗಿನ ಗುಂಡಿಗಳು ಮರೆಯಾಗುತ್ತವೆ, ಮೇಲೆ ಸರಿಸಿದರೆ ಮತ್ತೆ ಬರುತ್ತವೆ. ಪೂರ್ತಿ ಪರದೆ ಈಗ ಚಿಕ್ಕ ಪರದೆಗಳಲ್ಲೂ ಇದೆ.' },
    { date: '2026-12-28', area: 'library', en: 'An open item is as tall as the window, and nothing sits under the edges of a phone’s screen.', kn: 'ತೆರೆದದ್ದು ಈಗ ಕಿಟಕಿಯಶ್ಟೇ ಎತ್ತರ, ಚಿಕ್ಕ ಪರದೆಗಳ ಅಂಚಿನಲ್ಲಿ ಏನೂ ಮರೆಯಾಗುವುದಿಲ್ಲ.' },
    { date: '2026-12-28', area: 'dashboard', en: 'News: long publication names no longer run out of the card.', kn: 'ಸುದ್ದಿ: ಪತ್ರಿಕೆಯ ಉದ್ದ ಹೆಸರು ಈಗ ಚೌಕದಿಂದ ಹೊರಗೆ ಹೋಗುವುದಿಲ್ಲ.' },
    {
        date: '2026-12-28',
        area: 'admin',
        en: 'When something can’t be loaded, every page says so in the same way, with the same Retry button. Notes, tasks, contacts, the budget and the settings had no such button before.',
        kn: 'ಏನಾದರೂ ತುಂಬಿಸಲು ಆಗದಿದ್ದರೆ ಎಲ್ಲ ಪುಟಗಳೂ ಅದನ್ನು ಒಂದೇ ರೀತಿ ತಿಳಿಸುತ್ತವೆ, ಮತ್ತೊಮ್ಮೆ ಮಾಡಿನೋಡುವ ಗುಂಡಿಯೂ ಎಲ್ಲೆಡೆ ಒಂದೇ. ಟಿಪ್ಪಣಿಗಳು, ಕೆಲಸಗಳು, ನಂಟುಗಳು, ಮುಂಗಡಪತ್ರ ಮತ್ತು ಅಳವಡಿಕೆಗಳಲ್ಲಿ ಮೊದಲು ಈ ಗುಂಡಿ ಇರಲಿಲ್ಲ.',
    },
    {
        date: '2026-12-28',
        area: 'dashboard',
        en: 'Recent News takes less room: the publication, author and time of a story stay on one line. The weather no longer says that no place is set when it only failed to load.',
        kn: 'ಇತ್ತೀಚಿನ ಸುದ್ದಿಗಳು ಈಗ ಕಡಿಮೆ ಜಾಗ ತೆಗೆದುಕೊಳ್ಳುತ್ತವೆ: ಪತ್ರಿಕೆ, ಬರೆದವರು ಮತ್ತು ಹೊತ್ತು ಒಂದೇ ಸಾಲಿನಲ್ಲಿ ಇರುತ್ತವೆ. ಹವಾಮಾನ ಪಡೆಯಲು ಆಗದಿದ್ದಾಗ ಊರನ್ನು ಆರಿಸಿಲ್ಲ ಎಂದು ಇನ್ನು ಹೇಳುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-28',
        area: 'library',
        en: 'Library: Meaning shows one dictionary, the one that explains the word best, with its name under the word.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಪದದ ಅರ್ತವನ್ನು ಈಗ ಆ ಪದವನ್ನು ಚೆನ್ನಾಗಿ ವಿವರಿಸುವ ಒಂದೇ ನಿಗಂಟಿನಿಂದ ತೋರಿಸಲಾಗುತ್ತದೆ. ನಿಗಂಟಿನ ಹೆಸರು ಪದದ ಕೆಳಗೆ ಕಾಣುತ್ತದೆ.',
    },
    {
        date: '2026-12-28',
        area: 'library',
        en: 'Library: In Kannada, meanings now come from dictionaries written in Kannada, the University of Mysore’s for English words and the Kannada Sahitya Parishat’s for Kannada words. Only words they don’t have are translated from English.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಪದಗಳ ಅರ್ತಗಳು ಈಗ ಕನ್ನಡದಲ್ಲೇ ಬರೆದ ನಿಗಂಟುಗಳಿಂದ ಬರುತ್ತವೆ: ಆಂಗ್ಲ ಪದಗಳಿಗೆ ಮೈಸೂರು ವಿಶ್ವವಿದ್ಯಾಲಯದ್ದು, ಕನ್ನಡ ಪದಗಳಿಗೆ ಕನ್ನಡ ಸಾಹಿತ್ಯ ಪರಿಶತ್ತಿನದು. ಅವುಗಳಲ್ಲಿ ಇಲ್ಲದ ಪದಗಳ ಅರ್ತಗಳನ್ನು ಮಾತ್ರ ಆಂಗ್ಲದಿಂದ ಅನುವಾದಿಸಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-28',
        area: 'todo',
        en: 'Day planner: the red label for the current time is shorter and no longer overlaps the hours beside it.',
        kn: 'ದಿನದ ಹಮ್ಮುಗೆ: ಈಗಿನ ಹೊತ್ತನ್ನು ತೋರಿಸುವ ಕೆಂಪು ಗುರುತು ಈಗ ಚಿಕ್ಕದಾಗಿದೆ, ಪಕ್ಕದ ಗಂಟೆಗಳ ಮೇಲೆ ಬೀಳುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-28',
        area: 'site',
        en: 'Phones: tapping a field no longer zooms the page. Page titles start at the same height on every page.',
        kn: 'ಚಿಕ್ಕ ಪರದೆಗಳಲ್ಲಿ ಬರೆಯುವ ಜಾಗವನ್ನು ಒತ್ತಿದಾಗ ಪುಟ ಇನ್ನು ದೊಡ್ಡದಾಗುವುದಿಲ್ಲ. ಎಲ್ಲ ಪುಟಗಳ ತಲೆಬರಹಗಳು ಒಂದೇ ಎತ್ತರದಲ್ಲಿ ಶುರುವಾಗುತ್ತವೆ.',
    },
    {
        date: '2026-12-28',
        area: 'admin',
        en: 'Admin on phones and tablets: pages have even margins and no empty space at the top, the menu button and title share one line, and small buttons are easier to tap. Windows that are too narrow for all the links show the menu button instead of cutting off Log out.',
        kn: 'ಆಡಳಿತ ಪುಟಗಳು ಚಿಕ್ಕ ಪರದೆಗಳಲ್ಲಿ: ಎರಡೂ ಬದಿಗಳಲ್ಲಿ ಸಮನಾದ ಜಾಗವಿದೆ, ಮೇಲೆ ಕಾಲಿ ಜಾಗವಿಲ್ಲ, ಪಟ್ಟಿಯ ಗುಂಡಿ ಮತ್ತು ತಲೆಬರಹ ಒಂದೇ ಸಾಲಿನಲ್ಲಿವೆ, ಮತ್ತು ಚಿಕ್ಕ ಗುಂಡಿಗಳನ್ನು ಒತ್ತುವುದು ಸುಲಬ. ಎಲ್ಲ ಕೊಂಡಿಗಳಿಗೆ ಜಾಗ ಸಾಲದಿದ್ದಾಗ ಅವು ಪಟ್ಟಿಯ ಗುಂಡಿಯೊಳಗೆ ಸೇರುತ್ತವೆ.',
    },
    {
        date: '2026-12-28',
        area: 'budget',
        en: 'Budget on phones: each expense and income entry fits the screen, with its date on one line, and so does editing it.',
        kn: 'ಮುಂಗಡಪತ್ರ: ಚಿಕ್ಕ ಪರದೆಗಳಲ್ಲಿ ಪ್ರತಿ ಕರ್ಚು ಮತ್ತು ವರಮಾನ ಪರದೆಯ ಅಗಲದಲ್ಲೇ ಪೂರ್ತಿ ಕಾಣುತ್ತದೆ, ದಿನಾಂಕ ಒಂದೇ ಸಾಲಿನಲ್ಲಿರುತ್ತದೆ. ಅವುಗಳನ್ನು ತಿದ್ದುವಾಗಲೂ ಹಾಗೆಯೇ.',
    },
    {
        date: '2026-12-28',
        area: 'networking',
        en: 'Networking on phones: the window for editing a contact no longer runs off the side of the screen.',
        kn: 'ನಂಟುಗಳು: ಚಿಕ್ಕ ಪರದೆಗಳಲ್ಲಿ ಸಂಪರ್ಕವನ್ನು ತಿದ್ದುವ ಕಿಟಕಿ ಈಗ ಪೂರ್ತಿಯಾಗಿ ಕಾಣುತ್ತದೆ.',
    },
    {
        date: '2026-12-28',
        area: 'notes',
        en: 'Notes: folder names have more room, and on phones the buttons to rename or delete a folder are always shown.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಕೋಶಗಳ ಹೆಸರುಗಳಿಗೆ ಹೆಚ್ಚು ಜಾಗವಿದೆ. ಚಿಕ್ಕ ಪರದೆಗಳಲ್ಲಿ ಕೋಶದ ಹೆಸರನ್ನು ಬದಲಿಸುವ ಮತ್ತು ಕೋಶವನ್ನು ಅಳಿಸುವ ಗುಂಡಿಗಳು ಯಾವಾಗಲೂ ಕಾಣುತ್ತವೆ.',
    },
    {
        date: '2026-12-28',
        area: 'library',
        en: 'Library: Meaning shows what the dictionaries say about a word. Its translation is shown there only when they don’t have the word. It works the same way in English and Kannada, with the kind of word and the form it is in.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಅರ್ತ ಒತ್ತಿದಾಗ ನಿಗಂಟುಗಳಲ್ಲಿರುವ ಅರ್ತಗಳು ಮಾತ್ರ ಕಾಣುತ್ತವೆ. ಪದ ನಿಗಂಟುಗಳಲ್ಲಿ ಇಲ್ಲದಿದ್ದರೆ ಮಾತ್ರ ಅದರ ಅನುವಾದ ಕಾಣುತ್ತದೆ. ಆಂಗ್ಲ ಮತ್ತು ಕನ್ನಡ ಎರಡರಲ್ಲೂ ಇದು ಒಂದೇ ರೀತಿ ಕೆಲಸ ಮಾಡುತ್ತದೆ.',
    },
    {
        date: '2026-12-28',
        area: 'library',
        en: 'Library: the buttons for selected text in a PDF are all the same size, each with its name below its icon.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಕಡತದಲ್ಲಿ ಆಯ್ದ ಪದಗಳ ಸಲಕರಣೆಗಳೆಲ್ಲ ಈಗ ಒಂದೇ ಅಳತೆಯಲ್ಲಿವೆ, ಪ್ರತಿ ಚಿತ್ರದ ಕೆಳಗೆ ಅದರ ಹೆಸರಿದೆ.',
    },
    // 2026-12-27
    {
        date: '2026-12-27',
        area: 'screenTime',
        en: 'Screen Time: categories are managed from a menu at the top, which leaves more room on the page. A new category for an app or website is typed right in its row.',
        kn: 'ಪರದೆಯ ಹೊತ್ತು: ಬಗೆಗಳನ್ನು ಈಗ ಪುಟದ ಮೇಲ್ಬಾಗದಲ್ಲೇ ತೆರೆದು ಬದಲಿಸಬಹುದು, ಇದರಿಂದ ಪುಟದಲ್ಲಿ ಹೆಚ್ಚು ಜಾಗ ಉಳಿಯುತ್ತದೆ. ಒಂದು ತಂತ್ರಾಂಶ ಅಥವಾ ಜಾಲತಾಣದ ಹೊಸ ಬಗೆಯನ್ನು ಅದರ ಸಾಲಿನಲ್ಲೇ ಬರೆಯಬಹುದು.',
    },
    {
        date: '2026-12-27',
        area: 'screenTime',
        en: 'Screen Time: the period, a new search box, the categories and the dates share one row at the top. Search finds apps and websites by name or category.',
        kn: 'ಪರದೆಯ ಹೊತ್ತು: ದಿನ, ವಾರ, ತಿಂಗಳ ಆಯ್ಕೆ, ಹೊಸ ಹುಡುಕಾಟ, ಬಗೆಗಳು ಮತ್ತು ದಿನಾಂಕ ಈಗ ಮೇಲೆ ಒಂದೇ ಸಾಲಿನಲ್ಲಿವೆ. ತಂತ್ರಾಂಶ ಮತ್ತು ಜಾಲತಾಣಗಳನ್ನು ಹೆಸರು ಅಥವಾ ಬಗೆಯಿಂದ ಹುಡುಕಬಹುದು.',
    },
    {
        date: '2026-12-27',
        area: 'library',
        en: 'Library: the card for selected text in a PDF always sits right beside the text and centred on it, in windows of any size and above the site’s header. It steps aside while you select, and dragging takes whole words on scanned pages again. It is also clearer when a word is not in the dictionaries.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಕಡತದಲ್ಲಿ ಆಯ್ದ ಪದಗಳ ಸಲಕರಣೆಗಳು ಈಗ ಕಿಟಕಿ ಎಶ್ಟೇ ದೊಡ್ಡದಿದ್ದರೂ ಆ ಪದಗಳ ಪಕ್ಕದಲ್ಲೇ, ನಡುವಿಗೆ ಸರಿಯಾಗಿ ಕಾಣುತ್ತವೆ. ಆಯ್ಕೆ ಮಾಡುವಾಗ ಅವು ಮರೆಯಾಗುತ್ತವೆ, ಮತ್ತು ಎಳೆದು ಆಯ್ದಾಗ ಮತ್ತೆ ಇಡೀ ಪದಗಳು ಆಯ್ಕೆಯಾಗುತ್ತವೆ. ಪದ ನಿಗಂಟುಗಳಲ್ಲಿ ಇಲ್ಲದಿದ್ದರೆ ಅದನ್ನು ಸ್ಪಶ್ಟವಾಗಿ ತಿಳಿಸಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-27',
        area: 'todo',
        en: 'Desktop app 1.2.1: the quick capture window is larger, and grows to fit the options shown instead of scrolling. The title has a box of its own, with the details below it, the options are laid out like the rest of the admin site, and a note can be added to an existing one, found by searching.',
        kn: 'ಗಣಕದ ತಂತ್ರಾಂಶ ೧.೨.೧: Ctrl+Shift+Space ಒತ್ತಿದಾಗ ತೆರೆಯುವ ಕಿಟಕಿ ಈಗ ದೊಡ್ಡದಾಗಿದೆ. ಆಯ್ಕೆಗಳು ಹೆಚ್ಚಾದಂತೆ ಅದೇ ಬೆಳೆಯುತ್ತದೆ. ತಲೆಬರಹಕ್ಕೂ ವಿವರಗಳಿಗೂ ಈಗ ಬೇರೆ ಬೇರೆ ಜಾಗಗಳಿವೆ. ಈಗಾಗಲೇ ಇರುವ ಟಿಪ್ಪಣಿಯನ್ನು ಹುಡುಕಿ ಅದಕ್ಕೆ ಸೇರಿಸಬಹುದು.',
    },
    {
        date: '2026-12-27',
        area: 'todo',
        en: 'Desktop app: quick capture (Ctrl+Shift+Space) now has options. Tasks can have a due date, priority, repeats, a day to appear on, estimated time, link, tags and subtasks; notes a folder and a pin; and it can save reminders too.',
        kn: 'ಗಣಕದ ತಂತ್ರಾಂಶ: Ctrl+Shift+Space ಒತ್ತಿದಾಗ ತೆರೆಯುವ ಕಿಟಕಿಯಲ್ಲಿ ಈಗ ಆಯ್ಕೆಗಳಿವೆ. ಕೆಲಸಕ್ಕೆ ಕೊನೆಯ ದಿನಾಂಕ, ಆದ್ಯತೆ, ಮರುಕಳಿಕೆ, ಕೊಂಡಿ, ಹಣೆಪಟ್ಟಿಗಳು ಮತ್ತು ಸಣ್ಣ ಕೆಲಸಗಳನ್ನು, ಟಿಪ್ಪಣಿಗೆ ಕೋಶವನ್ನು ಅಲ್ಲೇ ಆರಿಸಬಹುದು. ನೆನಪುಗಳನ್ನೂ ಉಳಿಸಬಹುದು.',
    },
    {
        date: '2026-12-27',
        area: 'library',
        en: 'The tools for text selected in a PDF were rebuilt from scratch: one card with the meaning, translation, reading aloud, copying and searching. It stays still while an answer loads, keeps clear of the text, stays open for the next selection, and has Try again when something does not answer.',
        kn: 'ಪುಸ್ತಕದಲ್ಲಿ ಆಯ್ದ ಪದಗಳ ಸಲಕರಣೆಗಳನ್ನು ಹೊಸದಾಗಿ ಕಟ್ಟಲಾಗಿದೆ: ಅರ್ತ, ಅನುವಾದ, ಓದಿ ಹೇಳುವುದು, ನಕಲು, ಹುಡುಕಾಟ ಎಲ್ಲವೂ ಒಂದೇ ಕಡೆ ಇವೆ. ಉತ್ತರ ಬರುವಾಗ ಅದು ಅಲುಗಾಡುವುದಿಲ್ಲ, ಆಯ್ದ ಪದಗಳನ್ನು ಮುಚ್ಚುವುದಿಲ್ಲ. ಉತ್ತರ ಸಿಗದಿದ್ದರೆ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಬಹುದು.',
    },
    {
        date: '2026-12-27',
        area: 'site',
        en: 'Site: the public pages no longer have an Admin link in the menu, and no longer check whether you are signed in.',
        kn: 'ಜಾಲತಾಣ: ಮೇಲಿನ ಪಟ್ಟಿಯಲ್ಲಿ ಇನ್ನು ಆಡಳಿತದ ಕೊಂಡಿ ಇಲ್ಲ. ನೀವು ಪ್ರವೇಶಿಸಿದ್ದೀರಾ ಎಂದು ಈ ಪುಟಗಳು ಇನ್ನು ನೋಡುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-27',
        area: 'library',
        en: 'Dictionary: answers are in the language of the site. In Kannada, meanings come from the Kannada Wiktionary, and are translated when it lacks a word. Unrelated words that are only shortened the same way are left out. MCP can ask for either language.',
        kn: 'ನಿಗಂಟು: ಕನ್ನಡದಲ್ಲಿ ಬಳಸುವಾಗ ಅರ್ತಗಳೂ ಅನುವಾದವೂ ಕನ್ನಡದಲ್ಲೇ ಕಾಣುತ್ತವೆ. ಅರ್ತಗಳು ಕನ್ನಡ ವಿಕ್ಶನರಿಯಿಂದ ಬರುತ್ತವೆ, ಅಲ್ಲಿ ಇಲ್ಲದ ಪದಗಳ ಅರ್ತವನ್ನು ಅನುವಾದಿಸಿ ತೋರಿಸಲಾಗುತ್ತದೆ. ಸಂಬಂದವಿಲ್ಲದ ಪದಗಳು ಇನ್ನು ಬರುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-27',
        area: 'library',
        en: 'Library: on phones, the bar for selected text stays at the bottom of the screen, clear of the phone\'s own menu, and pressing its buttons no longer loses the selection. The Note button is gone.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಪದಗಳನ್ನು ಆಯ್ದಾಗ ಕಾಣುವ ಪಟ್ಟಿ ಈಗ ಚಿಕ್ಕ ಪರದೆಗಳಲ್ಲಿ ಕೆಳಗೇ ಇರುತ್ತದೆ. ಸಾದನದ ಸ್ವಂತ ಪಟ್ಟಿ ಅದನ್ನು ಮುಚ್ಚುವುದಿಲ್ಲ, ಗುಂಡಿ ಒತ್ತಿದಾಗ ಆಯ್ಕೆಯೂ ಹೋಗುವುದಿಲ್ಲ. ಟಿಪ್ಪಣಿ ಗುಂಡಿಯನ್ನು ತೆಗೆದಿದೆ.',
    },
    {
        date: '2026-12-27',
        area: 'library',
        en: 'Library: translation works again. When one of Google Translate\'s addresses turns a request away, another is asked.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಅನುವಾದ ಮತ್ತೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ. ಒಂದು ವಿಳಾಸ ಉತ್ತರಿಸದಿದ್ದರೆ ಇನ್ನೊಂದನ್ನು ಕೇಳಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-27',
        area: 'library',
        en: 'Dictionary: the translation of a word comes first, then its most common meanings, with the rest behind "More meanings". Plurals, past tenses and Kannada words with endings lead to the word itself, and unrelated meanings are kept apart. MCP gets the same answers.',
        kn: 'ನಿಗಂಟು: ಮೊದಲು ಪದದ ಅನುವಾದ, ಆಮೇಲೆ ಮುಕ್ಯ ಅರ್ತಗಳು ಕಾಣುತ್ತವೆ. ಉಳಿದವನ್ನು ಒಂದು ಗುಂಡಿಯಿಂದ ನೋಡಬಹುದು. ಮನೆಗಳು, ಮಾಡಬೇಕು, ಅವನಿಗೆ ಮುಂತಾದ ಪದಗಳಿಗೆ ಅವುಗಳ ಮೂಲ ಪದದ ಅರ್ತ ಸಿಗುತ್ತದೆ. ಒಂದಕ್ಕೊಂದು ಸಂಬಂದವಿಲ್ಲದ ಅರ್ತಗಳು ಬೇರೆ ಬೇರೆಯಾಗಿ ಕಾಣುತ್ತವೆ.',
    },
    {
        date: '2026-12-27',
        area: 'library',
        en: 'Library: selecting text on scanned pages is smoother. Lines meet without gaps, the space beside a line belongs to it, and a selection made with the mouse grows to whole words.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಚಿತ್ರದಂತಿರುವ ಪುಟಗಳಲ್ಲಿ ಪದಗಳನ್ನು ಆಯುವುದು ಈಗ ಸುಲಬ. ಸಾಲುಗಳ ನಡುವೆ ಬಿಡುವಿಲ್ಲ, ಸಾಲಿನ ಪಕ್ಕದ ಜಾಗವೂ ಆ ಸಾಲಿಗೇ ಸೇರುತ್ತದೆ, ಮತ್ತು ಆಯ್ಕೆ ಪೂರ್ತಿ ಪದಗಳನ್ನು ಹಿಡಿಯುತ್ತದೆ.',
    },
    {
        date: '2026-12-27',
        area: 'screenTime',
        en: 'Screen time: the summary has room for many categories. The total and the main facts are at the top, with a full-width bar and an even row of categories below, most time first.',
        kn: 'ಪರದೆಯ ಹೊತ್ತು: ಹಲವು ಬಗೆಗಳಿದ್ದರೂ ಸಾರಾಂಶ ಈಗ ಅಚ್ಚುಕಟ್ಟಾಗಿ ಕಾಣುತ್ತದೆ. ಮೇಲೆ ಒಟ್ಟು ಹೊತ್ತು ಮತ್ತು ಮುಕ್ಯ ವಿವರಗಳು, ಕೆಳಗೆ ಅಗಲವಾದ ಪಟ್ಟಿ ಮತ್ತು ಬಗೆಗಳು, ಹೆಚ್ಚು ಹೊತ್ತಿನದು ಮೊದಲು.',
    },
    {
        date: '2026-12-27',
        area: 'dashboard',
        en: 'Dashboard: the circles that mark notifications as read are round on phones again, and easier to press.',
        kn: 'ಹಲಗೆ: ಸೂಚನೆಗಳನ್ನು ಓದಿದ್ದು ಎಂದು ಗುರುತಿಸುವ ವೃತ್ತಗಳು ಚಿಕ್ಕ ಪರದೆಗಳಲ್ಲಿ ಮತ್ತೆ ದುಂಡಗಿವೆ, ಒತ್ತುವುದೂ ಸುಲಬ.',
    },
    // 2026-12-26
    {
        date: '2026-12-26',
        area: 'site',
        en: 'Photo Gallery: the photos show again. They had been left out of recent updates to the site. A photo that fails to load is now tried again before its title takes its place.',
        kn: 'ಚಿತ್ರಶಾಲೆ: ಚಿತ್ರಗಳು ಮತ್ತೆ ಕಾಣಿಸುತ್ತವೆ. ಜಾಲತಾಣದ ಇತ್ತೀಚಿನ ಮಾರ್ಪಾಡುಗಳಲ್ಲಿ ಅವು ಬಿಟ್ಟುಹೋಗಿದ್ದವು. ತೆರೆಯದ ಚಿತ್ರವನ್ನು ಈಗ ಮತ್ತೆ ತರಲು ನೋಡಲಾಗುತ್ತದೆ, ಆಗಲೂ ಬರದಿದ್ದರೆ ಮಾತ್ರ ಅದರ ಹೆಸರು ಕಾಣಿಸುತ್ತದೆ.',
    },
    // 2026-12-25
    {
        date: '2026-12-25',
        area: 'site',
        en: 'The About page has a clearer order: title, place and time, photo and bio, then the invitation to get in touch and the links. On the homepage the invitation also comes before the links. The CMS fields follow the same order.',
        kn: 'ನನ್ನ ಬಗ್ಗೆ ಪುಟದ ಸರದಿ ಈಗ ಸರಳವಾಗಿದೆ: ತಲೆಬರಹ, ಊರು ಮತ್ತು ಹೊತ್ತು, ಚಿತ್ರ ಮತ್ತು ಪರಿಚಯ, ಆಮೇಲೆ ಸಂಪರ್ಕಿಸಲು ಕರೆಯುವ ಮಾತು ಮತ್ತು ಕೊಂಡಿಗಳು. ಮನೆಪುಟದಲ್ಲೂ ಆ ಮಾತು ಕೊಂಡಿಗಳ ಮೊದಲು ಬರುತ್ತದೆ. ಒಳವಿಶಯದ ಜಾಗಗಳೂ ಇದೇ ಸರದಿಯಲ್ಲಿವೆ.',
    },
    {
        date: '2026-12-25',
        area: 'cms',
        en: 'CMS: pictures can be uploaded from your device for the About photo, Photography, Projects and Research. Choose a file or drop it on the field. Large photos are made smaller, and details the camera saved, such as the place, are left out.',
        kn: 'ಒಳವಿಶಯ: ಪರಿಚಯದ ಚಿತ್ರ, ಚಿತ್ರಶಾಲೆ, ಯೋಜನೆಗಳು ಮತ್ತು ಸಂಶೋದನೆಗೆ ನಿಮ್ಮ ಸಾದನದಿಂದ ಚಿತ್ರಗಳನ್ನು ಏರಿಸಬಹುದು. ಕಡತ ಆರಿಸಿ ಅಥವಾ ಎಳೆದು ತಂದು ಬಿಡಿ. ದೊಡ್ಡ ಚಿತ್ರಗಳನ್ನು ಚಿಕ್ಕದಾಗಿಸಲಾಗುತ್ತದೆ, ಮತ್ತು ಚಿತ್ರ ತೆಗೆದ ಜಾಗದಂತಹ ವಿವರಗಳನ್ನು ಬಿಡಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-25',
        area: 'mcp',
        en: 'MCP: the new list_cms_images tool lists the pictures the website can use.',
        kn: 'MCP: ಜಾಲತಾಣದಲ್ಲಿ ಬಳಸಬಹುದಾದ ಚಿತ್ರಗಳನ್ನು ತೋರಿಸುವ list_cms_images ಎಂಬ ಹೊಸ ಸಾದನ.',
    },
    {
        date: '2026-12-25',
        area: 'site',
        en: 'The sign-in check, error messages and the CMS image picker now follow the site\'s colours and font, in light and dark.',
        kn: 'ಪ್ರವೇಶ ಒರೆಹಚ್ಚುವ ಪುಟ, ತಪ್ಪು ತಿಳಿಸುವ ಸಂದೇಶಗಳು ಮತ್ತು ಚಿತ್ರ ಆರಿಸುವ ಜಾಗ ಈಗ ಜಾಲತಾಣದ ಬಣ್ಣ ಮತ್ತು ಅಕ್ಕರಗಳಲ್ಲಿವೆ, ಬೆಳಕು ಮತ್ತು ಕತ್ತಲೆ ಎರಡರಲ್ಲೂ.',
    },
    {
        date: '2026-12-25',
        area: 'screenTime',
        en: 'Screen Time: categories are small labels in one row, with the box for a new one at the end. Click a name to rename it.',
        kn: 'ಪರದೆಯ ಹೊತ್ತು: ಬಗೆಗಳು ಈಗ ಒಂದೇ ಸಾಲಿನಲ್ಲಿ ಚಿಕ್ಕದಾಗಿ ಕಾಣುತ್ತವೆ, ಹೊಸ ಬಗೆ ಸೇರಿಸುವ ಜಾಗ ಕೊನೆಯಲ್ಲಿದೆ. ಹೆಸರು ಬದಲಿಸಲು ಅದರ ಮೇಲೆ ಒತ್ತಿ.',
    },
    {
        date: '2026-12-25',
        area: 'library',
        en: 'Library: selecting text in a PDF opens a small bar beside it. It shows what a word means in Kannada or English and many other languages, translates between Kannada and English with Google Translate, reads the text aloud, copies it, saves it to a note with a link to the page it is from, and searches the web.',
        kn: 'ಪುಸ್ತಕಾಲಯ: PDFನಲ್ಲಿ ಪದಗಳನ್ನು ಆಯ್ದರೆ ಪಕ್ಕದಲ್ಲೇ ಒಂದು ಸಣ್ಣ ಪಟ್ಟಿ ತೆರೆಯುತ್ತದೆ. ಅದು ಕನ್ನಡ, ಆಂಗ್ಲ ಮತ್ತು ಇತರ ಹಲವು ನುಡಿಗಳ ಪದಗಳ ಅರ್ತ ತೋರಿಸುತ್ತದೆ, Google Translate ಬಳಸಿ ಕನ್ನಡ ಮತ್ತು ಆಂಗ್ಲದ ನಡುವೆ ಅನುವಾದಿಸುತ್ತದೆ, ಓದಿ ಹೇಳುತ್ತದೆ, ನಕಲಿಸುತ್ತದೆ, ಕಡತದ ಕೊಂಡಿಯೊಂದಿಗೆ ಟಿಪ್ಪಣಿಯಲ್ಲಿ ಉಳಿಸುತ್ತದೆ ಮತ್ತು ಅಂತರ್ಜಾಲದಲ್ಲಿ ಹುಡುಕುತ್ತದೆ.',
    },
    {
        date: '2026-12-25',
        area: 'library',
        en: 'Library: PDFs can be read two pages side by side, like an open book.',
        kn: 'ಪುಸ್ತಕಾಲಯ: PDFನ ಎರಡು ಪುಟಗಳನ್ನು ತೆರೆದ ಪುಸ್ತಕದಂತೆ ಅಕ್ಕಪಕ್ಕದಲ್ಲಿ ಓದಬಹುದು.',
    },
    {
        date: '2026-12-25',
        area: 'library',
        en: 'Library: files up to 200 MB can be uploaded (it was 50 MB). When a file can\'t be uploaded, the reason stays on the page until you dismiss it. Files added during an upload now wait their turn; they used to be ignored.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಈಗ ೨೦೦ MBವರೆಗಿನ ಕಡತಗಳನ್ನು ಏರಿಸಬಹುದು (ಮೊದಲು ೫೦ MB). ಕಡತ ಏರಿಸಲು ಆಗದಿದ್ದರೆ, ನೀವು ಮುಚ್ಚುವವರೆಗೆ ಕಾರಣ ಪುಟದಲ್ಲೇ ಇರುತ್ತದೆ. ಏರಿಸುತ್ತಿರುವಾಗ ಸೇರಿಸಿದ ಕಡತಗಳನ್ನು ಮೊದಲು ಕೈಬಿಡಲಾಗುತ್ತಿತ್ತು; ಈಗ ಅವು ಸರದಿಯಲ್ಲಿ ಕಾಯುತ್ತವೆ.',
    },
    {
        date: '2026-12-25',
        area: 'library',
        en: 'Library: an item\'s address now has its name, as notes do. Older addresses still work.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಟಿಪ್ಪಣಿಗಳಂತೆ, ಅಂಶದ ವಿಳಾಸದಲ್ಲಿ ಈಗ ಅದರ ಹೆಸರು ಇರುತ್ತದೆ. ಹಳೆಯ ವಿಳಾಸಗಳೂ ತೆರೆಯುತ್ತವೆ.',
    },
    {
        date: '2026-12-25',
        area: 'library',
        en: 'Library: the bar with the page and zoom buttons keeps the same size wherever the page is scrolled.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಪುಟ ಎಲ್ಲಿಗೆ ಸರಿಸಿದರೂ ಪುಟ ಮತ್ತು ಹಿಗ್ಗಿಸುವ ಗುಂಡಿಗಳ ಪಟ್ಟಿ ಒಂದೇ ಅಳತೆಯಲ್ಲಿರುತ್ತದೆ.',
    },
    {
        date: '2026-12-25',
        area: 'mcp',
        en: 'MCP: the new look_up_word tool gives the meaning of a word.',
        kn: 'MCP: ಪದದ ಅರ್ತ ತಿಳಿಸುವ look_up_word ಎಂಬ ಹೊಸ ಸಾದನ.',
    },
    {
        date: '2026-12-25',
        area: 'dashboard',
        en: 'Recent News: to follow a publication, its website is now enough. Its feed is found from there, so its latest 3 articles always show, however old they are.',
        kn: 'ಇತ್ತೀಚಿನ ಸುದ್ದಿಗಳು: ಪ್ರಕಟಣೆಯನ್ನು ಹಿಂಬಾಲಿಸಲು ಈಗ ಅದರ ಜಾಲತಾಣ ಕೊಟ್ಟರೆ ಸಾಕು. ಅದರ ಹರಿವನ್ನು ಅಲ್ಲಿಂದಲೇ ಹುಡುಕಲಾಗುತ್ತದೆ, ಆದ್ದರಿಂದ ಅದರ ಕೊನೆಯ ೩ ಲೇಖನಗಳು ಎಶ್ಟೇ ಹಳೆಯದಾದರೂ ಕಾಣುತ್ತವೆ.',
    },
    {
        date: '2026-12-25',
        area: 'library',
        en: 'Library: the words on scanned PDF pages can now be selected and copied, in Kannada and English. Each page is read in your browser the first time you open it, and kept for next time.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಚಿತ್ರವಾಗಿರುವ PDF ಪುಟಗಳ ಕನ್ನಡ ಮತ್ತು ಇಂಗ್ಲಿಶ್ ಪದಗಳನ್ನೂ ಈಗ ಆಯ್ದು ನಕಲಿಸಬಹುದು. ಪುಟವನ್ನು ಮೊದಲ ಬಾರಿ ತೆರೆದಾಗ ನಿಮ್ಮ ಗಣಕವೇ ಪದಗಳನ್ನು ಗುರುತಿಸಿ, ಮುಂದಿನ ಬಾರಿಗೆ ಉಳಿಸುತ್ತದೆ.',
    },
    {
        date: '2026-12-25',
        area: 'screenTime',
        en: 'Screen Time: you can now make your own categories of apps and websites. They replace Focus, Neutral and Distracting; whatever has no category is in Other. The "How to improve" card is gone.',
        kn: 'ಪರದೆಯ ಹೊತ್ತು: ತಂತ್ರಾಂಶಗಳು ಮತ್ತು ಜಾಲತಾಣಗಳಿಗೆ ಈಗ ನಿಮ್ಮದೇ ಬಗೆಗಳನ್ನು ಮಾಡಬಹುದು. ಗಮನ, ಸಾಮಾನ್ಯ ಮತ್ತು ಗಮನ ಸೆಳೆಯುವ ಎಂಬ ಹಳೆಯ ಬಗೆಗಳು ಈಗ ಇಲ್ಲ; ಬಗೆ ಆರಿಸದೆ ಬಿಟ್ಟಿದ್ದು ಇತರೆ ಬಗೆಯಲ್ಲಿರುತ್ತದೆ. "ಉತ್ತಮಗೊಳಿಸುವುದು ಹೇಗೆ" ಬಾಗವನ್ನು ತೆಗೆಯಲಾಗಿದೆ.',
    },
    {
        date: '2026-12-25',
        area: 'library',
        en: 'Library: the list now shows in full and scrolls with the page instead of in its own box. What you have open stays in view beside it.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಪಟ್ಟಿ ಈಗ ತನ್ನದೇ ಚೌಕಟ್ಟಿನಲ್ಲಿ ಸರಿಯುವ ಬದಲು ಪೂರ್ತಿಯಾಗಿ ಕಾಣುತ್ತದೆ ಮತ್ತು ಪುಟದೊಂದಿಗೆ ಸರಿಯುತ್ತದೆ. ತೆರೆದಿರುವುದು ಅದರ ಪಕ್ಕದಲ್ಲೇ ಕಾಣುತ್ತಿರುತ್ತದೆ.',
    },
    {
        date: '2026-12-25',
        area: 'dashboard',
        en: 'Recent News: Following now always shows the latest 3 articles from each publication you follow by feed address, however old they are.',
        kn: 'ಇತ್ತೀಚಿನ ಸುದ್ದಿಗಳು: ಹರಿವಿನ ವಿಳಾಸದಿಂದ ನೀವು ಹಿಂಬಾಲಿಸುವ ಪ್ರತಿ ಪ್ರಕಟಣೆಯ ಕೊನೆಯ ೩ ಲೇಖನಗಳು, ಎಶ್ಟೇ ಹಳೆಯದಾದರೂ, ಈಗ ಯಾವಾಗಲೂ ಕಾಣುತ್ತವೆ.',
    },
    {
        date: '2026-12-25',
        area: 'data',
        en: 'The desktop app now works without internet. Tasks, notes, reminders, budget, contacts and the Library list show what was last loaded, and what you add, change or delete is kept on your computer and uploaded once you are back online. If a note was also edited elsewhere, both versions are kept.',
        kn: 'ಗಣಕದ ತಂತ್ರಾಂಶ ಈಗ ಅಂತರ್ಜಾಲ ಇಲ್ಲದೆಯೂ ಕೆಲಸ ಮಾಡುತ್ತದೆ. ಕೆಲಸಗಳು, ಟಿಪ್ಪಣಿಗಳು, ನೆನಪುಗಳು, ಮುಂಗಡಪತ್ರ, ನಂಟುಗಳು ಮತ್ತು ಪುಸ್ತಕಾಲಯದ ಪಟ್ಟಿ ಕೊನೆಯ ಬಾರಿ ತುಂಬಿಸಿದಂತೆ ಕಾಣುತ್ತವೆ. ನೀವು ಸೇರಿಸಿದ್ದು, ಮಾರ್ಪಾಡಿಸಿದ್ದು ಮತ್ತು ಅಳಿಸಿದ್ದು ಗಣಕದಲ್ಲೇ ಉಳಿದು, ಅಂತರ್ಜಾಲ ಮರಳಿದಾಗ ಏರುತ್ತವೆ. ಒಂದು ಟಿಪ್ಪಣಿ ಬೇರೆಡೆಯೂ ಮಾರ್ಪಾಡಾಗಿದ್ದರೆ ಎರಡನ್ನೂ ಉಳಿಸಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-25',
        area: 'cms',
        en: 'CMS: the About page can now open with an introduction, your photo, where you live and your current time. Anything left blank stays off the page. Projects without an image show a default icon.',
        kn: 'ನನ್ನ ಬಗ್ಗೆ ಪುಟದ ಮೊದಲಲ್ಲಿ ಈಗ ಪರಿಚಯ, ನಿಮ್ಮ ಚಿತ್ರ, ನೀವು ಇರುವ ಊರು ಮತ್ತು ನಿಮ್ಮ ಈಗಿನ ಹೊತ್ತನ್ನು ತೋರಿಸಬಹುದು. ಬರೆಯದೆ ಬಿಟ್ಟಿದ್ದು ಪುಟದಲ್ಲಿ ಕಾಣಿಸುವುದಿಲ್ಲ. ಚಿತ್ರವಿಲ್ಲದ ಯೋಜನೆಗಳಿಗೆ ಈಗ ಒಂದು ಸಾಮಾನ್ಯ ಗುರುತು ಕಾಣಿಸುತ್ತದೆ.',
    },
    {
        date: '2026-12-25',
        area: 'screenTime',
        en: 'Screen Time: the Recording card is gone, along with pausing, deleting all recorded time and choosing apps or websites not to record. Anything you had left out is recorded again.',
        kn: 'ಪರದೆಯ ಹೊತ್ತು: ದಾಕಲಿಸುವಿಕೆಯ ಬಾಗವನ್ನು ತೆಗೆಯಲಾಗಿದೆ. ದಾಕಲಿಸುವುದನ್ನು ನಿಲ್ಲಿಸುವ, ದಾಕಲಾದ ಎಲ್ಲವನ್ನೂ ಅಳಿಸುವ, ಮತ್ತು ಕೆಲವು ತಂತ್ರಾಂಶ ಅಥವಾ ಜಾಲತಾಣಗಳನ್ನು ದಾಕಲಿಸದಿರುವ ಆಯ್ಕೆಗಳು ಈಗ ಇಲ್ಲ. ಹಿಂದೆ ಬಿಟ್ಟಿದ್ದವುಗಳೂ ಈಗ ಮತ್ತೆ ದಾಕಲಾಗುತ್ತವೆ.',
    },
    {
        date: '2026-12-25',
        area: 'screenTime',
        en: 'The page name "Screen Time" is now written with a capital T everywhere.',
        kn: 'ಪರದೆಯ ಹೊತ್ತು: ಈ ಪುಟದ ಇಂಗ್ಲಿಶ್ ಹೆಸರನ್ನು ಈಗ ಎಲ್ಲೆಡೆ ಒಂದೇ ರೀತಿ ಬರೆಯಲಾಗಿದೆ.',
    },
    {
        date: '2026-12-25',
        area: 'screenTime',
        en: 'Screen Time: weeks now run from Sunday to Saturday and months start on the 1st. Each one is compared with the week or month before it.',
        kn: 'ಪರದೆಯ ಹೊತ್ತು: ವಾರ ಈಗ ಬಾನುವಾರದಿಂದ ಶನಿವಾರದವರೆಗೆ ಇರುತ್ತದೆ, ತಿಂಗಳು ೧ನೇ ದಿನಾಂಕದಿಂದ ಶುರುವಾಗುತ್ತದೆ. ಪ್ರತಿಯೊಂದನ್ನೂ ಅದರ ಹಿಂದಿನ ವಾರ ಅಥವಾ ತಿಂಗಳೊಂದಿಗೆ ಹೋಲಿಸಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-25',
        area: 'library',
        en: 'Library: a link to an online PDF now downloads the PDF, up to 50 MB, so you can read it in the Library even if the website removes it. If it cannot be downloaded, the link is saved and you are told why.',
        kn: 'ಪುಸ್ತಕಾಲಯ: PDF ಇರುವ ಕೊಂಡಿಯನ್ನು ಸೇರಿಸಿದರೆ ಈಗ ಆ PDF ಅನ್ನೇ ಇಳಿಸಿಕೊಳ್ಳಲಾಗುತ್ತದೆ (೫೦ MB ವರೆಗೆ). ಜಾಲತಾಣ ಅದನ್ನು ತೆಗೆದುಹಾಕಿದರೂ ಅದನ್ನು ಪುಸ್ತಕಾಲಯದಲ್ಲೇ ಓದಬಹುದು. ಇಳಿಸಿಕೊಳ್ಳಲು ಆಗದಿದ್ದರೆ ಕೊಂಡಿಯನ್ನು ಉಳಿಸಿ, ಕಾರಣವನ್ನು ತಿಳಿಸಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-25',
        area: 'screenTime',
        en: 'Screen time: every app and website now starts as neutral. Once you choose focus or distracting for one, that choice is kept.',
        kn: 'ಪರದೆಯ ಹೊತ್ತು: ಎಲ್ಲಾ ತಂತ್ರಾಂಶಗಳು ಮತ್ತು ಜಾಲತಾಣಗಳು ಈಗ ಸಾಮಾನ್ಯ ಎಂದೇ ಶುರುವಾಗುತ್ತವೆ. ಯಾವುದಾದರೂ ಒಂದಕ್ಕೆ ನೀವು ಬೇರೆ ಬಗೆಯನ್ನು ಆರಿಸಿದರೆ, ಅದು ಹಾಗೆಯೇ ಉಳಿಯುತ್ತದೆ.',
    },
    {
        date: '2026-12-25',
        area: 'screenTime',
        en: 'Screen time: a new layout that opens on today. It compares your time with what is usual for you, shows what you used in each hour or day, and lets you open a day from the chart. Daily limits have their own card, and the list can show only apps or only websites.',
        kn: 'ಪರದೆಯ ಹೊತ್ತು: ಹೊಸ ವಿನ್ಯಾಸ, ಇಂದಿನ ದಿನದೊಂದಿಗೆ ತೆರೆಯುತ್ತದೆ. ನಿಮ್ಮ ಹೊತ್ತನ್ನು ಎಂದಿನದರೊಂದಿಗೆ ಹೋಲಿಸುತ್ತದೆ, ಪ್ರತಿ ಗಂಟೆ ಅಥವಾ ದಿನ ಏನನ್ನು ಬಳಸಿದಿರಿ ಎಂದು ತೋರಿಸುತ್ತದೆ, ಮತ್ತು ಚಿತ್ರದಿಂದಲೇ ಒಂದು ದಿನವನ್ನು ತೆರೆಯಬಹುದು. ದಿನದ ಮಿತಿಗಳಿಗೆ ತಮ್ಮದೇ ಜಾಗವಿದೆ, ಮತ್ತು ಪಟ್ಟಿಯಲ್ಲಿ ತಂತ್ರಾಂಶಗಳನ್ನು ಮಾತ್ರ ಅಥವಾ ಜಾಲತಾಣಗಳನ್ನು ಮಾತ್ರ ನೋಡಬಹುದು.',
    },
    {
        date: '2026-12-25',
        area: 'site',
        en: 'Desktop app: it starts by itself when you sign in to the computer, with only its tray icon showing. The system\'s own startup settings can turn that off.',
        kn: 'ಗಣಕದ ತಂತ್ರಾಂಶ: ಗಣಕಕ್ಕೆ ಒಳಬಂದಾಗ ಅದು ತಾನಾಗಿಯೇ ಶುರುವಾಗುತ್ತದೆ, ಮತ್ತು ಅದರ ಚಿಹ್ನೆ ಮಾತ್ರ ಕಾಣುತ್ತದೆ. ಬೇಡವಾದರೆ ಗಣಕದ ಅಳವಡಿಕೆಗಳಲ್ಲಿ ಇದನ್ನು ನಿಲ್ಲಿಸಬಹುದು.',
    },
    {
        date: '2026-12-25',
        area: 'library',
        en: 'Desktop app on Windows: Ctrl+Alt+Shift+S saves the page open in Chrome, Edge or Firefox to the Library, or the selected text to a note. Private windows are left alone.',
        kn: 'ವಿಂಡೋಸ್‌ನ ತಂತ್ರಾಂಶದಲ್ಲಿ Ctrl+Alt+Shift+S ಒತ್ತಿದರೆ Chrome, Edge ಅಥವಾ Firefox ನಲ್ಲಿ ತೆರೆದಿರುವ ಮಿಂಪುಟ ಪುಸ್ತಕಾಲಯದಲ್ಲಿ, ಇಲ್ಲವೇ ಆರಿಸಿದ ಬರಹ ಟಿಪ್ಪಣಿಯಲ್ಲಿ ಉಳಿಯುತ್ತದೆ. ಗುಟ್ಟಿನ ಕಿಟಕಿಗಳನ್ನು ಅದು ನೋಡುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-25',
        area: 'data',
        en: 'Desktop app: automatic weekly backups. Choose a folder in the dashboard\'s settings, under the database backup, and the app keeps the last 5 there.',
        kn: 'ಗಣಕದ ತಂತ್ರಾಂಶ: ಪ್ರತಿ ವಾರ ದತ್ತಸಂಚಯದ ಪ್ರತಿ ತಾನಾಗಿಯೇ ಉಳಿಯುತ್ತದೆ. ಹಲಗೆಯ ಅಳವಡಿಕೆಗಳಲ್ಲಿ ಕೋಶವೊಂದನ್ನು ಆರಿಸಿದರೆ, ಕೊನೆಯ ೫ ಪ್ರತಿಗಳು ಅಲ್ಲಿ ಇರುತ್ತವೆ.',
    },
    // 2026-12-24
    {
        date: '2026-12-24',
        area: 'screenTime',
        en: 'Screen time: a new page shows which apps and websites your time on the computer goes to, by hour, day, week or month. It points out what stands out and how to improve, and you can sort each one as focus, neutral or distracting, and set a daily limit that the desktop app reminds you of. The desktop app does the recording, and saves only names and site addresses. MCP can read it too.',
        kn: 'ಪರದೆಯ ಹೊತ್ತು: ಗಣಕದಲ್ಲಿ ನಿಮ್ಮ ಹೊತ್ತು ಯಾವ ತಂತ್ರಾಂಶಗಳಿಗೆ ಮತ್ತು ಜಾಲತಾಣಗಳಿಗೆ ಹೋಗುತ್ತದೆ ಎಂದು ಹೊಸ ಪುಟವೊಂದು ಗಂಟೆ, ದಿನ, ವಾರ ಮತ್ತು ತಿಂಗಳ ಲೆಕ್ಕದಲ್ಲಿ ತೋರಿಸುತ್ತದೆ. ಎದ್ದು ಕಾಣುವುದನ್ನೂ ಉತ್ತಮಗೊಳಿಸುವ ಬಗೆಯನ್ನೂ ಅದು ಹೇಳುತ್ತದೆ. ಪ್ರತಿಯೊಂದರ ಬಗೆಯನ್ನು ಆರಿಸಿ ದಿನದ ಮಿತಿಯನ್ನೂ ಇಡಬಹುದು; ಮಿತಿ ಮುಗಿದಾಗ ಗಣಕದ ತಂತ್ರಾಂಶ ತಿಳಿಸುತ್ತದೆ. ದಾಕಲಿಸುವುದು ಗಣಕದ ತಂತ್ರಾಂಶ, ಮತ್ತು ಹೆಸರು ಹಾಗೂ ಜಾಲತಾಣದ ವಿಳಾಸ ಮಾತ್ರ ಉಳಿಯುತ್ತವೆ. MCP ಮೂಲಕವೂ ಇದನ್ನು ನೋಡಬಹುದು.',
    },
    {
        date: '2026-12-24',
        area: 'site',
        en: 'Desktop app: it now keeps itself up to date. It downloads new versions by itself and accepts only signed ones. On Windows they are installed when you quit the app, or at once if you choose Update in the tray menu; Linux asks for your password first.',
        kn: 'ಗಣಕದ ತಂತ್ರಾಂಶ ಈಗ ತಾನಾಗಿಯೇ ಹೊಸದಾಗುತ್ತದೆ. ಹೊಸ ಆವೃತ್ತಿಗಳನ್ನು ತಾನೇ ಇಳಿಸಿಕೊಳ್ಳುತ್ತದೆ, ಮತ್ತು ಸಹಿ ಇರುವವನ್ನು ಮಾತ್ರ ಒಪ್ಪುತ್ತದೆ. ವಿಂಡೋಸ್‌ನಲ್ಲಿ ತಂತ್ರಾಂಶವನ್ನು ಮುಚ್ಚಿದಾಗ, ಅಥವಾ ಪಟ್ಟಿಯಲ್ಲಿ ಆರಿಸಿದರೆ ಕೂಡಲೇ, ಹೊಸ ಆವೃತ್ತಿಯನ್ನು ಹಾಕಲಾಗುತ್ತದೆ; ಲಿನಕ್ಸ್ ಮೊದಲು ಗುಪ್ತಪದವನ್ನು ಕೇಳುತ್ತದೆ.',
    },
    {
        date: '2026-12-24',
        area: 'library',
        en: 'Library: links and files are now added in one place, the search bar is always there, and the page is laid out like To-Do and Networking.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಕೊಂಡಿಗಳನ್ನೂ ಕಡತಗಳನ್ನೂ ಈಗ ಒಂದೇ ಕಡೆ ಸೇರಿಸಬಹುದು, ಹುಡುಕುವ ಜಾಗ ಯಾವಾಗಲೂ ಕಾಣುತ್ತದೆ, ಮತ್ತು ಪುಟವು ಕೆಲಸಗಳು ಮತ್ತು ನಂಟುಗಳು ಪುಟಗಳಂತೆಯೇ ಇದೆ.',
    },
    {
        date: '2026-12-24',
        area: 'site',
        en: 'Site: the KannadaDisco terms page is now short and plain, and says what the app and its pages really do. It replaces the long template from the old site.',
        kn: 'ಜಾಲತಾಣ: ಕನ್ನಡ ಡಿಸ್ಕೋದ ನಿಯಮಗಳ ಪುಟ ಈಗ ಚಿಕ್ಕದಾಗಿದೆ ಮತ್ತು ಸರಳವಾಗಿದೆ. ತಂತ್ರಾಂಶ ಮತ್ತು ಅದರ ಪುಟಗಳು ನಿಜವಾಗಿ ಏನು ಮಾಡುತ್ತವೆ ಎಂದು ಅದು ಹೇಳುತ್ತದೆ. ಹಳೆಯ ಜಾಲತಾಣದ ಉದ್ದದ ನಿಯಮಗಳ ಬದಲಿಗೆ ಇದು ಬಂದಿದೆ.',
    },
    // 2026-12-24
    {
        date: '2026-12-24',
        area: 'site',
        en: 'Site: the header of the KannadaDisco pages no longer links to Commendations & Partnerships. The page still opens from its own address, /kannadadisco/commendations-partnerships.',
        kn: 'ಜಾಲತಾಣ: ಕನ್ನಡ ಡಿಸ್ಕೋ ಪುಟಗಳ ಮೇಲಿನ ಪಟ್ಟಿಯಿಂದ ಮೆಚ್ಚುಗೆ ಮತ್ತು ಸಹಯೋಗ ಪುಟದ ಕೊಂಡಿಯನ್ನು ತೆಗೆದಿದೆ. ಆ ಪುಟ ತನ್ನ ವಿಳಾಸದಲ್ಲಿ ಈಗಲೂ ತೆರೆಯುತ್ತದೆ: /kannadadisco/commendations-partnerships.',
    },
    // 2026-12-24
    {
        date: '2026-12-24',
        area: 'admin',
        en: 'Admin: questions such as "Delete this file?" now open at the top of the window, where the browser\'s own would, instead of in the middle. On phones they stay at the bottom, within reach of your thumb.',
        kn: 'ಆಡಳಿತ: ಅಳಿಸುವ ಮುನ್ನ ಕೇಳುವಂತಹ ಪ್ರಶ್ನೆಗಳು ಈಗ ಪರದೆಯ ನಡುವೆ ಅಲ್ಲ, ಮೇಲೆ ಕಾಣುತ್ತವೆ, ಜಾಲವೀಕ್ಶಕದ ಪ್ರಶ್ನೆಗಳಂತೆಯೇ. ಚಿಕ್ಕ ಪರದೆಗಳಲ್ಲಿ ಅವು ಕೆಳಗೆ, ಬೆರಳಿಗೆ ಎಟುಕುವಲ್ಲೇ ಇರುತ್ತವೆ.',
    },
    // 2026-12-24
    {
        date: '2026-12-24',
        area: 'site',
        en: 'Site: the KannadaDisco privacy page now has the redesigned app\'s policy, dated 27 November 2026: the app collects nothing. The header of the KannadaDisco pages is now a single line that stays in reach while the page scrolls, without the link back to the main site.',
        kn: 'ಜಾಲತಾಣ: ಕನ್ನಡ ಡಿಸ್ಕೋದ ಗೋಪ್ಯತೆಯ ಪುಟದಲ್ಲಿ ಈಗ ಹೊಸ ರೂಪದ ತಂತ್ರಾಂಶದ ನೀತಿ ಇದೆ, ೨೭ ನವೆಂಬರ್ ೨೦೨೬ ರದ್ದು: ತಂತ್ರಾಂಶ ಯಾವ ಮಾಹಿತಿಯನ್ನೂ ಸಂಗ್ರಹಿಸುವುದಿಲ್ಲ. ಕನ್ನಡ ಡಿಸ್ಕೋ ಪುಟಗಳ ಮೇಲಿನ ಪಟ್ಟಿ ಈಗ ಒಂದೇ ಸಾಲಿನಲ್ಲಿದೆ ಮತ್ತು ಪುಟ ಸರಿಸಿದಾಗಲೂ ಮೇಲೆಯೇ ಇರುತ್ತದೆ. ಮುಖ್ಯ ಜಾಲತಾಣಕ್ಕೆ ಮರಳುವ ಕೊಂಡಿಯನ್ನು ತೆಗೆದಿದೆ.',
    },
    {
        date: '2026-12-24',
        area: 'library',
        en: 'Library: the Files page is now a reading list too. Paste one or many web addresses and each is saved with its title and picture, YouTube and Vimeo videos play in place, and pictures, sound and video can be uploaded beside PDFs. Mark things as read, search, and carry on reading a PDF at the same page on another device. Stories in Recent News on the dashboard have a button that saves them here.',
        kn: 'ಪುಸ್ತಕಾಲಯ: ಕಡತಗಳ ಪುಟ ಈಗ ಓದುವ ಪಟ್ಟಿಯೂ ಆಗಿದೆ. ಒಂದು ಅಥವಾ ಹಲವು ಕೊಂಡಿಗಳನ್ನು ಅಂಟಿಸಿದರೆ ಪ್ರತಿಯೊಂದೂ ತನ್ನ ತಲೆಬರಹ ಮತ್ತು ಚಿತ್ರದೊಂದಿಗೆ ಉಳಿಯುತ್ತದೆ, ಯೂಟ್ಯೂಬ್ ಮತ್ತು ವಿಮಿಯೋ ಚಿತ್ರಗಳು ಇಲ್ಲೇ ಓಡುತ್ತವೆ, ಮತ್ತು PDFಗಳ ಜೊತೆಗೆ ಚಿತ್ರ, ದನಿ ಹಾಗೂ ಓಡುವ ಚಿತ್ರಗಳನ್ನೂ ಏರಿಸಬಹುದು. ಓದಿದ್ದನ್ನು ಗುರುತಿಸಿ, ಹುಡುಕಿ, ಮತ್ತು ಒಂದು ಸಾದನದಲ್ಲಿ ಬಿಟ್ಟ PDF ಪುಟದಿಂದಲೇ ಇನ್ನೊಂದರಲ್ಲಿ ಮುಂದುವರಿಸಿ. ಹಲಗೆಯಲ್ಲಿರುವ ಇತ್ತೀಚಿನ ಸುದ್ದಿಗಳನ್ನೂ ಒಂದೇ ಒತ್ತಿಗೆ ಇಲ್ಲಿ ಉಳಿಸಬಹುದು.',
    },
    // 2026-12-24
    {
        date: '2026-12-24',
        area: 'site',
        en: 'Site: the KannadaDisco pages now use the colours and shapes of the redesigned app, light and dark, with its new screenshots. They have one header and one footer of their own in place of the site\'s, with a link back to the main site and the light/dark and language choices in the footer.',
        kn: 'ಜಾಲತಾಣ: ಕನ್ನಡ ಡಿಸ್ಕೋ ಪುಟಗಳು ಈಗ ಹೊಸ ರೂಪದ ತಂತ್ರಾಂಶದ ಬಣ್ಣಗಳನ್ನೇ ಬಳಸುತ್ತವೆ, ಬೆಳಕಿನಲ್ಲೂ ಕತ್ತಲಲ್ಲೂ, ಮತ್ತು ಅದರ ಹೊಸ ಚಿತ್ರಗಳನ್ನು ತೋರಿಸುತ್ತವೆ. ಜಾಲತಾಣದ ಪಟ್ಟಿ ಮತ್ತು ಅಡಿಬಾಗದ ಬದಲು ಈ ಪುಟಗಳಿಗೆ ತಮ್ಮದೇ ಒಂದು ಪಟ್ಟಿ ಮತ್ತು ಒಂದು ಅಡಿಬಾಗ ಇವೆ. ಮುಖ್ಯ ಜಾಲತಾಣಕ್ಕೆ ಮರಳುವ ಕೊಂಡಿ ಮೇಲೆ ಇದೆ, ಬಣ್ಣ ಮತ್ತು ನುಡಿಯ ಆಯ್ಕೆ ಕೆಳಗೆ ಇವೆ.',
    },
    // 2026-12-24
    {
        date: '2026-12-24',
        area: 'library',
        en: 'Files: a new admin page for PDFs. Upload them from any phone or computer (up to 50 MB each), read them on all your devices, and switch between them. The viewer remembers your page while you switch, zooms with a pinch, and opens PDFs that need a password. Files can be renamed, downloaded and deleted, and they are part of backups.',
        kn: 'ಕಡತಗಳು: PDFಗಳಿಗಾಗಿ ಆಡಳಿತದಲ್ಲಿ ಹೊಸ ಪುಟ. ಯಾವುದೇ ಸಾದನದಿಂದ ಅವನ್ನು ಏರಿಸಿ (ಒಂದೊಂದೂ ೫೦ MBವರೆಗೆ), ನಿಮ್ಮ ಎಲ್ಲಾ ಸಾದನಗಳಲ್ಲೂ ಓದಿ, ಮತ್ತು ಒಂದರಿಂದ ಇನ್ನೊಂದಕ್ಕೆ ಹೋಗಿ. ಬೇರೆ ಕಡತಕ್ಕೆ ಹೋಗಿ ಬಂದರೂ ನೀವು ಬಿಟ್ಟ ಪುಟವೇ ತೆರೆಯುತ್ತದೆ, ಎರಡು ಬೆರಳುಗಳಿಂದ ಹಿಗ್ಗಿಸಬಹುದು, ಮತ್ತು ಗುಪ್ತಪದ ಬೇಕಾದ PDFಗಳೂ ತೆರೆಯುತ್ತವೆ. ಕಡತಗಳ ಹೆಸರು ಮಾರ್ಪಾಡಿಸಬಹುದು, ಅವನ್ನು ಇಳಿಸಿಕೊಳ್ಳಬಹುದು ಮತ್ತು ಅಳಿಸಬಹುದು. ಉಳಿಸಿಟ್ಟ ಪ್ರತಿಯಲ್ಲೂ ಅವು ಸೇರಿರುತ್ತವೆ.',
    },
    // 2026-12-24
    {
        date: '2026-12-24',
        area: 'konami',
        en: 'Level editor: a tidier toolbar. All the tools, including Select & Move, now sit together in one bar, with the level\'s name, width, Fill Floor and Clear in a row above it.',
        kn: 'ಹಂತ ಸಂಪಾದಕ: ಸಾದನಗಳ ಪಟ್ಟಿ ಈಗ ಅಚ್ಚುಕಟ್ಟಾಗಿದೆ. ಆಯ್ಕೆ ಮತ್ತು ಸರಿಸುವ ಸಾದನವೂ ಸೇರಿ ಎಲ್ಲಾ ಸಾದನಗಳು ಒಂದೇ ಸಾಲಿನಲ್ಲಿವೆ. ಹಂತದ ಹೆಸರು, ಅಗಲ, ನೆಲ ತುಂಬಿಸುವ ಮತ್ತು ತೆರವುಗೊಳಿಸುವ ಗುಂಡಿಗಳು ಅದರ ಮೇಲಿನ ಸಾಲಿನಲ್ಲಿವೆ.',
    },
    // 2026-12-24
    {
        date: '2026-12-24',
        area: 'site',
        en: 'Site: the KannadaDisco pages have a look of their own, taken from the app: its blues, its curved sheet and its rounded panels, with the site\'s menu and footer around them. The photo gallery lines up and shows the flyer, letters and press cuttings sit beside their titles, and every page ends with the links to get the app.',
        kn: 'ಜಾಲತಾಣ: ಕನ್ನಡ ಡಿಸ್ಕೋ ಪುಟಗಳಿಗೆ ಈಗ ತಮ್ಮದೇ ನೋಟ ಇದೆ, ತಂತ್ರಾಂಶದಿಂದಲೇ ತೆಗೆದುಕೊಂಡದ್ದು: ಅದರ ನೀಲಿ ಬಣ್ಣಗಳು ಮತ್ತು ದುಂಡು ಮೂಲೆಗಳು. ಜಾಲತಾಣದ ಪಟ್ಟಿ ಮೇಲೆ ಮತ್ತು ಅಡಿಬಾಗ ಕೆಳಗೆ ಹಾಗೆಯೇ ಇವೆ. ಚಿತ್ರಶಾಲೆ ಅಚ್ಚುಕಟ್ಟಾಗಿದೆ ಮತ್ತು ಕರಪತ್ರವನ್ನೂ ತೋರಿಸುತ್ತದೆ, ಪತ್ರಗಳು ಮತ್ತು ಸುದ್ದಿಗಳು ತಮ್ಮ ಹೆಸರಿನ ಪಕ್ಕದಲ್ಲೇ ಇವೆ, ಮತ್ತು ತಂತ್ರಾಂಶವನ್ನು ಪಡೆಯುವ ಕೊಂಡಿಗಳು ಪ್ರತಿ ಪುಟದ ಕೊನೆಯಲ್ಲಿ ಇವೆ.',
    },
    // 2026-12-24
    {
        date: '2026-12-24',
        area: 'site',
        en: 'Site: KannadaDisco, the Kannada learning app, now has its pages here, at /kannadadisco: the app, testimonials, photo gallery, media coverage with the Radio Mirchi interview, commendations, contact, privacy policy and terms. They replace the old kannadadisco.com, which is no longer ours.',
        kn: 'ಜಾಲತಾಣ: ಕನ್ನಡ ಕಲಿಸುವ ತಂತ್ರಾಂಶವಾದ ಕನ್ನಡ ಡಿಸ್ಕೋದ ಪುಟಗಳು ಈಗ ಇಲ್ಲೇ ಇವೆ, /kannadadisco ನಲ್ಲಿ: ತಂತ್ರಾಂಶದ ಬಗ್ಗೆ, ಅನಿಸಿಕೆಗಳು, ಚಿತ್ರಶಾಲೆ, ರೇಡಿಯೊ ಮಿರ್ಚಿ ಸಂದರ್ಶನದೊಂದಿಗೆ ಸುದ್ದಿಗಳು, ಮೆಚ್ಚುಗೆಗಳು, ಸಂಪರ್ಕ, ಗೋಪ್ಯತೆಯ ನೀತಿ ಮತ್ತು ನಿಯಮಗಳು. ಹಳೆಯ kannadadisco.com ಈಗ ನಮ್ಮದಲ್ಲ, ಅದರ ಬದಲಿಗೆ ಇವು ಇವೆ.',
    },
    // 2026-12-24
    {
        date: '2026-12-24',
        area: 'admin',
        en: 'Admin: the admin pages now have their own address, admin.prajwalmreddy.com, with short addresses such as admin.prajwalmreddy.com/notes. The admin pages no longer open on the public site: prajwalmreddy.com/admin is now a page that does not exist. The new address asks you to sign in once. Theme and language are shared with the public site, and the choices admin had saved in the browser, such as note folders, today\'s day plan and filters, move over the first time it opens.',
        kn: 'ಆಡಳಿತ: ಆಡಳಿತದ ಪುಟಗಳಿಗೆ ಈಗ ತಮ್ಮದೇ ವಿಳಾಸ ಇದೆ, admin.prajwalmreddy.com, ಮತ್ತು ಅಲ್ಲಿನ ವಿಳಾಸಗಳು ಚಿಕ್ಕವು, ಉದಾಹರಣೆಗೆ admin.prajwalmreddy.com/notes. ಆಡಳಿತದ ಪುಟಗಳು ಇನ್ನು ಜಾಲತಾಣದಲ್ಲಿ ತೆರೆಯುವುದಿಲ್ಲ: prajwalmreddy.com/admin ಎಂಬ ಪುಟ ಈಗ ಇಲ್ಲ. ಹೊಸ ವಿಳಾಸದಲ್ಲಿ ಒಮ್ಮೆ ಒಳಬರಬೇಕು. ಬಣ್ಣ ಮತ್ತು ನುಡಿಯ ಆಯ್ಕೆ ಎರಡೂ ವಿಳಾಸಗಳಲ್ಲಿ ಒಂದೇ ಆಗಿರುತ್ತದೆ, ಮತ್ತು ಜಾಲವೀಕ್ಶಕದಲ್ಲಿ ಉಳಿದಿದ್ದ ಆಡಳಿತದ ಆಯ್ಕೆಗಳು, ಉದಾಹರಣೆಗೆ ಇಂದಿನ ಹಮ್ಮುಗೆ, ಮೊದಲ ಸಲ ತೆರೆದಾಗ ತಾವೇ ಅಲ್ಲಿಗೆ ಬರುತ್ತವೆ.',
    },
    // 2026-12-24
    {
        date: '2026-12-24',
        area: 'site',
        en: 'Desktop app: the website now has a small, fast app for Windows and Linux, written in Rust. It opens with the site and its public content already in place, then brings in anything new in the background, and reopens on the page you left. Notes, tasks and budget always come from the server, and links to other sites open in the browser. Closing the window keeps it in the tray, where it still notifies you of reminders and note countdowns; Ctrl+Shift+Space opens a small box to save a note or task from anywhere; and saving a backup or PDF asks where to put it.',
        kn: 'ಜಾಲತಾಣಕ್ಕೆ ಈಗ ವಿಂಡೋಸ್ ಮತ್ತು ಲಿನಕ್ಸ್‌ಗಾಗಿ ಒಂದು ಸಣ್ಣ, ವೇಗದ ತಂತ್ರಾಂಶ ಇದೆ, ರಸ್ಟ್‌ನಲ್ಲಿ ಬರೆದದ್ದು. ಜಾಲತಾಣ ಮತ್ತು ಅದರ ಎಲ್ಲರಿಗೂ ಕಾಣುವ ಒಳವಿಶಯದೊಂದಿಗೆ ಅದು ಕೂಡಲೇ ತೆರೆಯುತ್ತದೆ, ಹೊಸದೇನಾದರೂ ಇದ್ದರೆ ಹಿನ್ನೆಲೆಯಲ್ಲಿ ತರುತ್ತದೆ, ಮತ್ತು ನೀವು ಬಿಟ್ಟ ಪುಟದಲ್ಲೇ ಮತ್ತೆ ತೆರೆಯುತ್ತದೆ. ಟಿಪ್ಪಣಿಗಳು, ಕೆಲಸಗಳು ಮತ್ತು ಮುಂಗಡಪತ್ರ ಯಾವಾಗಲೂ ಪರಿಚಾರಕದಿಂದಲೇ ಬರುತ್ತವೆ, ಮತ್ತು ಬೇರೆ ಜಾಲತಾಣಗಳ ಕೊಂಡಿಗಳು ಜಾಲವೀಕ್ಶಕದಲ್ಲಿ ತೆರೆಯುತ್ತವೆ. ಕಿಟಕಿಯನ್ನು ಮುಚ್ಚಿದರೂ ಅದು ಹಿನ್ನೆಲೆಯಲ್ಲಿ ನಡೆಯುತ್ತಾ ನೆನಪುಗಳನ್ನೂ ಟಿಪ್ಪಣಿಗಳ ಎಣಿಕೆ ಮುಗಿದದ್ದನ್ನೂ ತಿಳಿಸುತ್ತದೆ; Ctrl+Shift+Space ಒತ್ತಿದರೆ ಎಲ್ಲಿಂದಲಾದರೂ ಟಿಪ್ಪಣಿ ಅತವಾ ಕೆಲಸವನ್ನು ಉಳಿಸಲು ಒಂದು ಸಣ್ಣ ಪೆಟ್ಟಿಗೆ ತೆರೆಯುತ್ತದೆ; ಮತ್ತು ಉಳಿಸಿಟ್ಟ ಪ್ರತಿ ಅತವಾ PDF ಎಲ್ಲಿ ಇಡಬೇಕೆಂದು ಕೇಳುತ್ತದೆ.',
    },
    // 2026-12-22
    {
        date: '2026-12-22',
        area: 'site',
        en: 'Site: the blog has an RSS feed at /rss.xml, for following new posts in a feed reader. The blog page links to it, and browsers and readers find it from any page.',
        kn: 'ಜಾಲತಾಣ: ಮಿಂಬರಹಕ್ಕೆ ಈಗ /rss.xml ನಲ್ಲಿ RSS ಇದೆ, ಹೊಸ ಮಿಂಬರಹಗಳನ್ನು ಓದುವ ತಂತ್ರಾಂಶದಲ್ಲಿ ಪಡೆಯಲು. ಮಿಂಬರಹದ ಪುಟದಲ್ಲಿ ಅದರ ಕೊಂಡಿ ಇದೆ, ಮತ್ತು ಓದುವ ತಂತ್ರಾಂಶಗಳು ಯಾವ ಪುಟದಿಂದಲೂ ಅದನ್ನು ತಾವೇ ಕಂಡುಕೊಳ್ಳುತ್ತವೆ.',
    },
    // 2026-12-21
    {
        date: '2026-12-21',
        area: 'notes',
        en: 'Notes: every note\'s address now ends with the end of its id (/admin/notes/course-scheduling-f544cc), so a link keeps working after the note is renamed and never opens a different note with the same title. Title-only addresses still open their note.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಪ್ರತಿ ಟಿಪ್ಪಣಿಯ ವಿಳಾಸವೂ ಈಗ ಅದರ ಗುರುತಿನ ಕೊನೆಯ ಬಾಗದಿಂದ ಮುಗಿಯುತ್ತದೆ (/admin/notes/course-scheduling-f544cc), ಹಾಗಾಗಿ ಟಿಪ್ಪಣಿಯ ಹೆಸರು ಬದಲಾದ ಮೇಲೂ ಕೊಂಡಿ ನಡೆಯುತ್ತದೆ, ಮತ್ತು ಅದೇ ತಲೆಬರಹದ ಬೇರೆ ಟಿಪ್ಪಣಿಯನ್ನು ಎಂದೂ ತೆರೆಯುವುದಿಲ್ಲ. ತಲೆಬರಹ ಮಾತ್ರ ಇರುವ ವಿಳಾಸಗಳೂ ಅವುಗಳ ಟಿಪ್ಪಣಿಯನ್ನು ತೆರೆಯುತ್ತವೆ.',
    },
    {
        date: '2026-12-21',
        area: 'notes',
        en: 'Notes: a note\'s address is now its title, such as /admin/notes/course-scheduling, and follows it when the title changes. When two notes\' titles would give the same address, each gets the end of its id (plan-f5abcd), so an address always opens one note. Old links with the whole id still work and change to the new address.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಟಿಪ್ಪಣಿಯ ವಿಳಾಸ ಈಗ ಅದರ ತಲೆಬರಹ, ಉದಾಹರಣೆಗೆ /admin/notes/course-scheduling, ಮತ್ತು ತಲೆಬರಹ ಬದಲಾದಾಗ ಅದೂ ಬದಲಾಗುತ್ತದೆ. ಎರಡು ಟಿಪ್ಪಣಿಗಳ ತಲೆಬರಹಗಳಿಂದ ಒಂದೇ ವಿಳಾಸ ಬರುವಂತಿದ್ದರೆ, ಪ್ರತಿಯೊಂದಕ್ಕೂ ಅದರ ಗುರುತಿನ ಕೊನೆಯ ಬಾಗ ಸೇರುತ್ತದೆ (plan-f5abcd), ಹಾಗಾಗಿ ಒಂದು ವಿಳಾಸ ಯಾವಾಗಲೂ ಒಂದೇ ಟಿಪ್ಪಣಿಯನ್ನು ತೆರೆಯುತ್ತದೆ. ಪೂರ್ತಿ ಗುರುತಿರುವ ಹಳೆಯ ಕೊಂಡಿಗಳೂ ನಡೆಯುತ್ತವೆ, ಮತ್ತು ಹೊಸ ವಿಳಾಸಕ್ಕೆ ಬದಲಾಗುತ್ತವೆ.',
    },
    // 2026-12-16
    {
        date: '2026-12-16',
        area: 'notes',
        en: 'Notes: the sketch can draw shapes. Hold Shift with the pen for a straight line; the Shapes button draws a line, arrow, rectangle or oval (Shift keeps a line to 45° steps and makes a square or circle), and rectangles and ovals can be filled. Undo now steps back through every change, the eraser included, with redo beside it, and keys pick tools while the sketch is selected: P pen, H highlighter, L line, A arrow, R rectangle, O oval, E eraser, Ctrl+Z and Ctrl+Shift+Z.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ರೇಕಾಚಿತ್ರದಲ್ಲಿ ಈಗ ಆಕಾರಗಳನ್ನು ಬಿಡಿಸಬಹುದು. ಬರೆಯುವಾಗ Shift ಒತ್ತಿ ಹಿಡಿದರೆ ನೇರ ಗೆರೆ ಬರುತ್ತದೆ; ಆಕಾರಗಳು ಎಂಬ ಗುಂಡಿಯಿಂದ ನೇರ ಗೆರೆ, ಬಾಣ, ಆಯತ ಅತವಾ ಅಂಡಾಕಾರ ಬಿಡಿಸಬಹುದು (Shift ಒತ್ತಿದರೆ ಗೆರೆ ೪೫° ಹೆಜ್ಜೆಗಳಲ್ಲಿ ನಿಲ್ಲುತ್ತದೆ, ಆಯತ ಚೌಕವಾಗುತ್ತದೆ, ಅಂಡಾಕಾರ ವೃತ್ತವಾಗುತ್ತದೆ), ಮತ್ತು ಆಯತ ಹಾಗೂ ಅಂಡಾಕಾರಗಳನ್ನು ತುಂಬಬಹುದು. ರದ್ದುಗೊಳಿಸಿ ಈಗ ಅಳಿಸಿದ್ದನ್ನೂ ಸೇರಿ ಪ್ರತಿ ಬದಲಾವಣೆಯನ್ನು ಹಿಂದಕ್ಕೆ ಒಯ್ಯುತ್ತದೆ, ಪಕ್ಕದಲ್ಲೇ ಮತ್ತೆ ಮಾಡಿ ಇದೆ; ರೇಕಾಚಿತ್ರವನ್ನು ಆರಿಸಿದಾಗ ಕೀಲಿಗಳು ಸಲಕರಣೆಗಳನ್ನು ಆರಿಸುತ್ತವೆ: P, H, L, A, R, O, E, Ctrl+Z ಮತ್ತು Ctrl+Shift+Z.',
    },
    // 2026-12-15
    {
        date: '2026-12-15',
        area: 'mcp',
        en: 'MCP server: back up. Two unescaped quotes in tool descriptions stopped it loading, so every request failed; the tests now load every server file, so a mistake like that can\'t ship again.',
        kn: 'MCP ಮತ್ತೆ ನಡೆಯುತ್ತಿದೆ. ಉಪಕರಣಗಳ ವಿವರಣೆಗಳಲ್ಲಿ ತಪ್ಪಾಗಿ ಬರೆದ ಎರಡು ಉದ್ದರಣ ಗುರುತುಗಳಿಂದ ಅದು ತೆರೆಯುತ್ತಲೇ ಇರಲಿಲ್ಲ, ಹಾಗಾಗಿ ಪ್ರತಿ ಕೋರಿಕೆಯೂ ಸೋಲುತ್ತಿತ್ತು; ಈಗ ಪರೀಕ್ಶೆಗಳು ಜಾಲತಾಣದ ಹಿನ್ನೆಲೆಯ ಪ್ರತಿ ಕಡತವನ್ನೂ ತೆರೆದು ನೋಡುತ್ತವೆ, ಹಾಗಾಗಿ ಅಂತಹ ತಪ್ಪು ಮತ್ತೆ ಹೊರಗೆ ಹೋಗದು.',
    },
    {
        date: '2026-12-15',
        area: 'notes',
        en: 'Notes: new FireScript functions for two lists at once. zip pairs them up by position, zip_with runs a function on each pair (zip_with (+) [1, 2] [3, 4] is [4, 6]), unzip splits pairs back into two lists, and intersect and difference keep the items the other list has, or doesn\'t.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಎರಡು ಪಟ್ಟಿಗಳ ಮೇಲೆ ಒಟ್ಟಿಗೆ ನಡೆಯುವ ಹೊಸ FireScript ಕಾರ್ಯಗಳು. zip ಅವುಗಳನ್ನು ಸ್ತಾನದಂತೆ ಜೋಡಿಸುತ್ತದೆ, zip_with ಪ್ರತಿ ಜೋಡಿಯ ಮೇಲೆ ಕಾರ್ಯವನ್ನು ನಡೆಸುತ್ತದೆ (zip_with (+) [1, 2] [3, 4] ಎಂದರೆ [4, 6]), unzip ಜೋಡಿಗಳನ್ನು ಮತ್ತೆ ಎರಡು ಪಟ್ಟಿಗಳಾಗಿ ಬಿಡಿಸುತ್ತದೆ, ಮತ್ತು intersect ಹಾಗೂ difference ಇನ್ನೊಂದು ಪಟ್ಟಿಯಲ್ಲಿ ಇರುವ, ಅತವಾ ಇಲ್ಲದ, ಅಂಶಗಳನ್ನು ಉಳಿಸುತ್ತವೆ.',
    },
    // 2026-12-15
    {
        date: '2026-12-15',
        area: 'notes',
        en: 'Notes: a struct written without a name takes on a named struct\'s name wherever it has to be one. Added to a deck\'s cards, (front = "g", back = "h") is a Card; given to a function that takes a Card, it is one too. On its own it stays a plain struct.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಹೆಸರಿಲ್ಲದೆ ಬರೆದ ರಚನೆಯು ಹೆಸರಿರುವ ರಚನೆಯೇ ಆಗಬೇಕಾದ ಎಡೆಯಲ್ಲಿ ಅದರ ಹೆಸರನ್ನು ತಾನೇ ಪಡೆಯುತ್ತದೆ. ಚೀಟಿಗಳ ಪಟ್ಟಿಗೆ ಸೇರಿಸಿದ (front = "g", back = "h") ಒಂದು Card; Card ಅನ್ನು ಪಡೆಯುವ ಕಾರ್ಯಕ್ಕೆ ಕೊಟ್ಟಾಗಲೂ ಅದು Card. ಒಂಟಿಯಾಗಿದ್ದರೆ ಅದು ಹೆಸರಿಲ್ಲದ ರಚನೆಯಾಗಿಯೇ ಉಳಿಯುತ್ತದೆ.',
    },
    {
        date: '2026-12-15',
        area: 'notes',
        en: 'Notes: the structs widgets give now have names. A checklist\'s progress is a Progress, a timeline\'s milestones a Milestone list, a map\'s pins a Pin list, and so on (Task, HabitDay, Session, LoggedDay, TimeOfDay, TimeLeft, ClockTime, Axes, Point, Card). Each name makes one, Card (front = "hola", back = "hello"), and is a type, (c : Card); the names are taken, so a note can\'t declare its own Card.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ತುಣುಕುಗಳು ಕೊಡುವ ರಚನೆಗಳಿಗೆ ಈಗ ಹೆಸರುಗಳಿವೆ. ಪರಿಶೀಲನಾ ಪಟ್ಟಿಯ ಪ್ರಗತಿ Progress, ಕಾಲರೇಕೆಯ ಮೈಲಿಗಲ್ಲುಗಳು Milestone ಗಳ ಪಟ್ಟಿ, ಬೂಪಟದ ಗುರುತುಗಳು Pin ಗಳ ಪಟ್ಟಿ, ಹೀಗೆಯೇ ಉಳಿದವು (Task, HabitDay, Session, LoggedDay, TimeOfDay, TimeLeft, ClockTime, Axes, Point, Card). ಪ್ರತಿ ಹೆಸರೂ ಒಂದನ್ನು ಕಟ್ಟುತ್ತದೆ, Card (front = "hola", back = "hello"), ಮತ್ತು ಅದು ಒಂದು ಬಗೆಯೂ ಹೌದು, (c : Card); ಈ ಹೆಸರುಗಳನ್ನು ಬೇರೆಯದಕ್ಕೆ ಇಡಲಾಗುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-15',
        area: 'notes',
        en: 'Notes: in a narrow widget, the controls in its top bar (a status, a code block\'s language, a callout\'s kind) move under the title instead of being squeezed until they can\'t be read.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಕಿರಿದಾದ ತುಣುಕಿನಲ್ಲಿ ಮೇಲಿನ ಪಟ್ಟಿಯ ಆಯ್ಕೆಗಳು (ಸ್ತಿತಿ, ಸಂಕೇತದ ನುಡಿ, ಸೂಚನಾ ಪೆಟ್ಟಿಗೆಯ ಬಗೆ) ಓದಲಾಗದಶ್ಟು ಕುಗ್ಗುವ ಬದಲು ತಲೆಬರಹದ ಕೆಳಗೆ ಸರಿಯುತ್ತವೆ.',
    },
    // 2026-12-14
    {
        date: '2026-12-14',
        area: 'notes',
        en: 'Notes: more widgets take values from elsewhere. A timeline\'s milestones can be linked to a list of (date, title) structs, with a description and status if you like; without a status, a milestone keeps the one you click, and one timeline can take another\'s {A}.milestones. A deck of flashcards, a map\'s pins, a quote\'s author, a callout\'s kind and a code block\'s language can be linked too. New values to read: every widget\'s colour ({Goal}.color == Color.GREEN), a timeline\'s upcoming milestone, the flashcard showing (index) and a sketch\'s strokes.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಇನ್ನಶ್ಟು ತುಣುಕುಗಳು ಬೇರೆಡೆಯಿಂದ ಬೆಲೆ ಪಡೆಯುತ್ತವೆ. ಕಾಲರೇಕೆಯ ಮೈಲಿಗಲ್ಲುಗಳನ್ನು (date, title) ರಚನೆಗಳ ಪಟ್ಟಿಗೆ ಕೊಂಡಿಸಬಹುದು, ಬೇಕಿದ್ದರೆ description ಮತ್ತು status ಜೊತೆಗೆ; status ಕೊಡದಿದ್ದರೆ ಮೈಲಿಗಲ್ಲು ನೀವು ಒತ್ತಿ ಇಟ್ಟ ಸ್ತಿತಿಯನ್ನೇ ಉಳಿಸಿಕೊಳ್ಳುತ್ತದೆ, ಮತ್ತು ಒಂದು ಕಾಲರೇಕೆ ಇನ್ನೊಂದರ {A}.milestones ಅನ್ನು ಪಡೆಯಬಹುದು. ನೆನಪಿನ ಚೀಟಿಗಳು, ಬೂಪಟದ ಗುರುತುಗಳು, ಉಲ್ಲೇಖವನ್ನು ಹೇಳಿದವರು, ಸೂಚನಾ ಪೆಟ್ಟಿಗೆಯ ಬಗೆ ಮತ್ತು ಸಂಕೇತದ ನುಡಿಯನ್ನೂ ಕೊಂಡಿಸಬಹುದು. ಓದಲು ಹೊಸ ಬೆಲೆಗಳು: ಪ್ರತಿ ತುಣುಕಿನ ಬಣ್ಣ ({Goal}.color == Color.GREEN), ಕಾಲರೇಕೆಯ ಮುಂದಿನ ಮೈಲಿಗಲ್ಲು (upcoming), ತೋರುತ್ತಿರುವ ಚೀಟಿ (index) ಮತ್ತು ಚಿತ್ರದ ಗೆರೆಗಳು (strokes).',
    },
    {
        date: '2026-12-14',
        area: 'notes',
        en: 'Notes formulas: FireScript has pattern matching, match value with | 0 -> "none" | n if n > 9 -> "lots" | _ -> "some", with value, enum, tuple, struct and list patterns ([first, *rest]). A note\'s definitions can declare Java-style enums, enum Priority { LOW, HIGH }, read as Priority.LOW with .name, .ordinal and Priority.values, and named types and unions, type Id = number | string; Scalar, Sequence and Ordered name the unions the built-ins use. Functions in the definitions may share a name as overloads, told apart by how many values they take or by their parameters\' types, (n : number). A widget\'s colour link now gives the built-in enum Color (Color.GREEN); saved links that gave "green" keep working. As in Python: range leaves out its end (range 1 5 is 1 to 4) and takes a step, count counts a value\'s copies (count xs 1), find, starts_with and ends_with care about case, and xs[-1] is the last item. join without a separator writes the items straight after each other. A formula can no longer give its own value a built-in\'s name (let sum = …, fun day -> …), so a built-in means the same everywhere; saved formulas that did are renamed (day becomes the_day). Case is a convention, never an error: snake_case values, CamelCase types, capital enum constants. concat, append, pow and last are gone in favour of f-strings, +, ** and xs[-1]; saved formulas are rewritten to them. random, random_int, pick and shuffle draw once per visit, so values hold still while a note is edited.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: FireScript ನಲ್ಲಿ ಈಗ ಮಾದರಿ ಹೊಂದಿಸುವಿಕೆ ಇದೆ, match value with | 0 -> "none" | n if n > 9 -> "lots" | _ -> "some", ಬೆಲೆ, ಆಯ್ಕೆ, ಜೋಡಿ, ರಚನೆ ಮತ್ತು ಪಟ್ಟಿಯ ([first, *rest]) ಮಾದರಿಗಳೊಂದಿಗೆ. ಟಿಪ್ಪಣಿಯ ಹೆಸರುಗಳಲ್ಲಿ Java ನಲ್ಲಿರುವಂತೆ ಆಯ್ಕೆಗಳ ಬಗೆಗಳನ್ನು ಬರೆಯಬಹುದು, enum Priority { LOW, HIGH }, ಅವನ್ನು Priority.LOW ಎಂದು ಓದಿ, .name, .ordinal ಮತ್ತು Priority.values ಇವೆ; ಬಗೆಗಳಿಗೂ ಹೆಸರಿಡಬಹುದು, type Id = number | string; Scalar, Sequence ಮತ್ತು Ordered ಎಂಬವು FireScript ನಲ್ಲೇ ಇರುವ ಕಾರ್ಯಗಳು ಬಳಸುವ ಬಗೆಗಳ ಹೆಸರುಗಳು. ಹೆಸರುಗಳಲ್ಲಿನ ಹಲವು ಕಾರ್ಯಗಳಿಗೆ ಒಂದೇ ಹೆಸರಿರಬಹುದು, ಅವು ತೆಗೆದುಕೊಳ್ಳುವ ಬೆಲೆಗಳ ಎಣಿಕೆಯಿಂದ ಅಥವಾ ಅವುಗಳ ಬಗೆಯಿಂದ, (n : number), ಬೇರೆಯಾದರೆ. ತುಣುಕಿನ ಬಣ್ಣದ ಕೊಂಡಿ ಈಗ Color ಎಂಬ ಆಯ್ಕೆಗಳ ಬಗೆಯನ್ನು (Color.GREEN) ಕೊಡುತ್ತದೆ; "green" ಕೊಡುತ್ತಿದ್ದ ಉಳಿಸಿದ ಕೊಂಡಿಗಳು ನಡೆಯುತ್ತಲೇ ಇರುತ್ತವೆ. Python ನಲ್ಲಿರುವಂತೆ: range ಕೊನೆಯನ್ನು ಬಿಡುತ್ತದೆ (range 1 5 ಎಂದರೆ ೧ ಇಂದ ೪) ಮತ್ತು ಹೆಜ್ಜೆಯನ್ನು ತೆಗೆದುಕೊಳ್ಳುತ್ತದೆ, count ಒಂದು ಬೆಲೆ ಎಶ್ಟು ಸಲ ಇದೆ ಎಂದು ಎಣಿಸುತ್ತದೆ (count xs 1), find, starts_with ಮತ್ತು ends_with ದೊಡ್ಡ, ಸಣ್ಣ ಅಕ್ಶರಗಳನ್ನು ಬೇರೆ ಎಂದು ನೋಡುತ್ತವೆ, ಮತ್ತು xs[-1] ಕೊನೆಯ ಅಂಶ. ಅಂಶಗಳ ನಡುವಿನ ಗುರುತು ಕೊಡದಿದ್ದರೆ join ಅಂಶಗಳನ್ನು ಒಂದರ ಹಿಂದೆ ಒಂದು ಬರೆಯುತ್ತದೆ. ಸೂತ್ರವು ತನ್ನ ಬೆಲೆಗೆ FireScript ನಲ್ಲೇ ಇರುವ ಕಾರ್ಯದ ಹೆಸರನ್ನು (let sum = …, fun day -> …) ಇನ್ನು ಇಡುವಂತಿಲ್ಲ, ಹಾಗಾಗಿ ಆ ಕಾರ್ಯಗಳು ಎಲ್ಲೆಡೆ ಒಂದೇ ಅರ್ತ ಕೊಡುತ್ತವೆ; ಹಾಗೆ ಹೆಸರಿಟ್ಟ ಉಳಿಸಿದ ಸೂತ್ರಗಳ ಹೆಸರನ್ನು ಬದಲಿಸಲಾಗುತ್ತದೆ (day ಎಂಬುದು the_day ಆಗುತ್ತದೆ). ದೊಡ್ಡ, ಸಣ್ಣ ಅಕ್ಶರಗಳು ರೂಡಿ ಮಾತ್ರ, ತಪ್ಪಲ್ಲ: ಬೆಲೆಗಳಿಗೆ snake_case, ಬಗೆಗಳಿಗೆ CamelCase, ಆಯ್ಕೆಗಳಿಗೆ ದೊಡ್ಡ ಅಕ್ಶರಗಳು. concat, append, pow ಮತ್ತು last ಇನ್ನಿಲ್ಲ, ಅವುಗಳ ಬದಲು f ಬರಹಗಳು, +, ** ಮತ್ತು xs[-1]; ಉಳಿಸಿದ ಸೂತ್ರಗಳನ್ನು ಅವಕ್ಕೆ ಬದಲಿಸಲಾಗುತ್ತದೆ. random, random_int, pick ಮತ್ತು shuffle ಪ್ರತಿ ಬೇಟಿಗೆ ಒಮ್ಮೆ ಆರಿಸುತ್ತವೆ, ಹಾಗಾಗಿ ಟಿಪ್ಪಣಿಯನ್ನು ತಿದ್ದುವಾಗ ಬೆಲೆಗಳು ಬದಲಾಗುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-14',
        area: 'notes',
        en: 'Notes formulas: list items are separated by commas, [1, 2, 3], and a list of tuples keeps their brackets, [(1, "a"), (2, "b")]. A # starts a comment, which runs to the end of the line, and (*) is now the multiply operator. A character of a text is read like a list\'s item: s[0]. fold_left, exists and for_all are now reduce, any and all. Formulas and definitions saved the old way ([1; 2], (* … *), s.[0] and the old names) are rewritten when they are read, so they keep working.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಪಟ್ಟಿಯ ಅಂಶಗಳ ನಡುವೆ ಈಗ , ಬರುತ್ತದೆ: [1, 2, 3]; ಜೋಡಿಗಳ ಪಟ್ಟಿಯಲ್ಲಿ ಜೋಡಿಗಳು ತಮ್ಮ ಆವರಣಗಳನ್ನು ಉಳಿಸಿಕೊಳ್ಳುತ್ತವೆ, [(1, "a"), (2, "b")]. # ಟಿಪ್ಪಣಿಯನ್ನು ಶುರುಮಾಡುತ್ತದೆ, ಅದು ಸಾಲಿನ ಕೊನೆಯವರೆಗೂ ಸಾಗುತ್ತದೆ; (*) ಈಗ ಗುಣಿಸುವ ಗುರುತು. ಬರಹದ ಅಕ್ಶರವನ್ನು ಪಟ್ಟಿಯ ಅಂಶದಂತೆಯೇ ಓದಬಹುದು: s[0]. fold_left, exists ಮತ್ತು for_all ಈಗ reduce, any ಮತ್ತು all. ಹಳೆಯ ಬಗೆಯಲ್ಲಿ ಉಳಿಸಿದ ಸೂತ್ರಗಳನ್ನು ([1; 2], (* … *), s.[0] ಮತ್ತು ಹಳೆಯ ಹೆಸರುಗಳು) ಓದುವಾಗ ಹೊಸ ಬಗೆಗೆ ಬದಲಿಸಲಾಗುತ್ತದೆ, ಆದ್ದರಿಂದ ಅವು ಕೆಲಸ ಮಾಡುತ್ತಲೇ ಇರುತ್ತವೆ.',
    },
    {
        date: '2026-12-14',
        area: 'notes',
        en: 'Notes formulas: the function that writes a value out as text is now string, not text: string 3 gives "3". random, random_int, pick and shuffle now draw a new value each time the note is worked out, as in Python: random (), random_int 1 6, pick xs, shuffle xs. For a value that stays put, random_seed, random_int_seed, pick_seed and shuffle_seed take a seed as before. Formulas saved with text or with a seed keep working: they are read as string and the _seed forms.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಬೆಲೆಯನ್ನು ಬರಹವಾಗಿ ಬರೆಯುವ ಕಾರ್ಯ ಈಗ text ಅಲ್ಲ, string: string 3 "3" ಕೊಡುತ್ತದೆ. random, random_int, pick ಮತ್ತು shuffle ಈಗ Python ನಲ್ಲಿರುವಂತೆ ಟಿಪ್ಪಣಿಯನ್ನು ಲೆಕ್ಕ ಹಾಕಿದಾಗಲೆಲ್ಲ ಹೊಸ ಬೆಲೆ ಕೊಡುತ್ತವೆ: random (), random_int 1 6, pick xs, shuffle xs. ಬದಲಾಗದ ಬೆಲೆಗೆ random_seed, random_int_seed, pick_seed ಮತ್ತು shuffle_seed ಮೊದಲಿನಂತೆ ಬೀಜವನ್ನು ತೆಗೆದುಕೊಳ್ಳುತ್ತವೆ. text ಅಥವಾ ಬೀಜದೊಂದಿಗೆ ಉಳಿಸಿದ ಸೂತ್ರಗಳು ನಡೆಯುತ್ತಲೇ ಇರುತ್ತವೆ: ಅವನ್ನು string ಮತ್ತು _seed ರೂಪಗಳಾಗಿ ಓದಲಾಗುತ್ತದೆ.',
    },
    // 2026-12-13
    {
        date: '2026-12-13',
        area: 'notes',
        en: 'Notes formulas: FireScript has f-strings, as in Python. f"Week {n} of {total}" writes each value into the text the way concat does, so numbers, dates and lists go in without text. {{ and }} write a brace, and a widget reference inside braces needs a space before it: f"{ {Pages}.value } pages". References in f-strings are stored by id like any other, so renaming a widget doesn\'t break them.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: FireScript ನಲ್ಲಿ ಈಗ Python ನಲ್ಲಿರುವಂತೆ f ಬರಹಗಳಿವೆ. f"Week {n} of {total}" ಪ್ರತಿ ಬೆಲೆಯನ್ನು concat ಬರೆಯುವಂತೆಯೇ ಬರಹದೊಳಗೆ ಬರೆಯುತ್ತದೆ, ಆದ್ದರಿಂದ ಸಂಕ್ಯೆಗಳು, ದಿನಾಂಕಗಳು ಮತ್ತು ಪಟ್ಟಿಗಳು text ಇಲ್ಲದೆಯೇ ಸೇರುತ್ತವೆ. {{ ಮತ್ತು }} ಆವರಣವನ್ನು ಬರೆಯುತ್ತವೆ, ಮತ್ತು ಆವರಣದೊಳಗೆ ತುಣುಕಿನ ಕೊಂಡಿಗೆ ಮೊದಲು ಒಂದು ಜಾಗ ಬೇಕು: f"{ {Pages}.value } pages". f ಬರಹಗಳಲ್ಲಿನ ಕೊಂಡಿಗಳೂ ಗುರುತಿನಿಂದ ಉಳಿಯುತ್ತವೆ, ಆದ್ದರಿಂದ ತುಣುಕಿನ ಹೆಸರು ಬದಲಿಸಿದರೂ ಅವು ಮುರಿಯುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-13',
        area: 'notes',
        en: 'Notes formulas: each widget offers a value once. Outputs that repeated a struct output are gone: a checklist\'s left, percent and item lists (now {C}.progress.percent and {C}.entries), a habit\'s dates, total, last and today (from {H}.history), a countdown\'s days, hours and minutes (from {C}.seconds), a chart\'s total, and a timeline\'s total, done and next (a timeline now has progress, like a checklist). Saved formulas that use them are rewritten and give exactly the same values. An equation no longer shows a scrollbar beside a fraction.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಪ್ರತಿ ತುಣುಕು ಒಂದು ಬೆಲೆಯನ್ನು ಒಮ್ಮೆ ಮಾತ್ರ ಕೊಡುತ್ತದೆ. ರಚನೆಯೊಂದು ಈಗಾಗಲೇ ಕೊಡುತ್ತಿದ್ದ ಬೆಲೆಗಳನ್ನು ಮತ್ತೆ ಕೊಡುತ್ತಿದ್ದವುಗಳನ್ನು ತೆಗೆಯಲಾಗಿದೆ: ಪರಿಶೀಲನಾ ಪಟ್ಟಿಯ left, percent ಮತ್ತು ಅಂಶಗಳ ಪಟ್ಟಿಗಳು (ಈಗ {C}.progress.percent ಮತ್ತು {C}.entries), ಅಬ್ಯಾಸದ dates, total, last ಮತ್ತು today ({H}.history ಇಂದ), ಹಿನ್ನೆಣಿಕೆಯ days, hours ಮತ್ತು minutes ({C}.seconds ಇಂದ), ನಕ್ಶೆಯ total, ಮತ್ತು ಕಾಲರೇಕೆಯ total, done ಮತ್ತು next (ಕಾಲರೇಕೆಗೆ ಈಗ ಪರಿಶೀಲನಾ ಪಟ್ಟಿಯಂತೆ progress ಇದೆ). ಅವನ್ನು ಬಳಸುವ ಉಳಿಸಿದ ಸೂತ್ರಗಳನ್ನು ಮತ್ತೆ ಬರೆಯಲಾಗುತ್ತದೆ, ಅವು ಹಿಂದಿನ ಬೆಲೆಗಳನ್ನೇ ಕೊಡುತ್ತವೆ. ಸಮೀಕರಣದಲ್ಲಿ ಬಿನ್ನರಾಶಿಯ ಪಕ್ಕದಲ್ಲಿ ಇನ್ನು ಸರಿಸುವ ಪಟ್ಟಿ ಕಾಣುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-13',
        area: 'notes',
        en: 'Notes: an equation\'s LaTeX can be linked, so another widget\'s formula can write it ({Euler}.text already reads it). While linked, the equation shows what the link gives and can\'t be typed in. The link editor\'s example now fits the field (a colour example for a colour), and an empty box no longer scrolls to show it.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಸಮೀಕರಣದ LaTeX ಗೆ ಈಗ ಕೊಂಡಿ ಹಾಕಬಹುದು, ಆದ್ದರಿಂದ ಬೇರೆ ತುಣುಕಿನ ಸೂತ್ರ ಅದನ್ನು ಬರೆಯಬಹುದು ({Euler}.text ಅದನ್ನು ಈಗಾಗಲೇ ಓದುತ್ತದೆ). ಕೊಂಡಿಯಾಗಿರುವಾಗ ಸಮೀಕರಣ ಕೊಂಡಿ ಕೊಡುವುದನ್ನು ತೋರಿಸುತ್ತದೆ, ಅದರಲ್ಲಿ ಬರೆಯಲಾಗುವುದಿಲ್ಲ. ಕೊಂಡಿಯ ಸಂಪಾದಕದ ಮಾದರಿ ಈಗ ಬಾಗಕ್ಕೆ ಹೊಂದುತ್ತದೆ (ಬಣ್ಣಕ್ಕೆ ಬಣ್ಣದ ಮಾದರಿ), ಮತ್ತು ಕಾಲಿ ಪೆಟ್ಟಿಗೆ ಅದನ್ನು ತೋರಿಸಲು ಸರಿಯುವುದಿಲ್ಲ.',
    },

    // 2026-12-12
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes: the definitions dialog\'s Cancel and Apply buttons match the rest of the editor, and its introduction is shorter.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಹೆಸರುಗಳ ಕಿಟಕಿಯ ರದ್ದುಮಾಡಿ ಮತ್ತು ಅಳವಡಿಸಿ ಗುಂಡಿಗಳು ಈಗ ಸಂಪಾದಕದ ಉಳಿದ ಗುಂಡಿಗಳಂತೆಯೇ ಕಾಣುತ್ತವೆ, ಮತ್ತು ಅದರ ಪರಿಚಯ ಚಿಕ್ಕದಾಗಿದೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: a note has definitions, opened from Definitions in its Options bar and kept with the note. Each line is a let without in (let goal = 300, let half x = x / 2) or a named struct, struct person = (name : string, age : number), made with person (name = "Ada", age = 36). Every linked field of the note can use them, and the link editor suggests them. As in C, named structs are closed and never mix with another. The editor checks the definitions as they are typed and lists each name\'s type; a definition that fails breaks only the fields that use it, and their error names it. The MCP connector reads and changes a note\'s definitions too.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಟಿಪ್ಪಣಿಗೆ ಈಗ ಹೆಸರುಗಳಿವೆ, ಆಯ್ಕೆಗಳ ಸಾಲಿನ ಹೆಸರುಗಳು ಗುಂಡಿಯಿಂದ ತೆರೆಯುತ್ತವೆ ಮತ್ತು ಟಿಪ್ಪಣಿಯೊಂದಿಗೆ ಉಳಿಯುತ್ತವೆ. ಪ್ರತಿ ಸಾಲು in ಇಲ್ಲದ let (let goal = 300, let half x = x / 2) ಅಥವಾ ಹೆಸರಿಟ್ಟ ರಚನೆ, struct person = (name : string, age : number), ಅದನ್ನು person (name = "Ada", age = 36) ಎಂದು ಕಟ್ಟಬಹುದು. ಟಿಪ್ಪಣಿಯ ಕೊಂಡಿಯಾದ ಎಲ್ಲಾ ಬಾಗಗಳು ಅವನ್ನು ಬಳಸಬಹುದು, ಮತ್ತು ಕೊಂಡಿಯ ಸಂಪಾದಕ ಅವನ್ನು ಸಲಹೆ ಮಾಡುತ್ತದೆ. C ಯಲ್ಲಿರುವಂತೆ ಹೆಸರಿಟ್ಟ ರಚನೆಗಳು ಮುಚ್ಚಿದವು, ಬೇರೊಂದರೊಂದಿಗೆ ಬೆರೆಯುವುದಿಲ್ಲ. ಬರೆಯುತ್ತಿರುವಾಗಲೇ ಸಂಪಾದಕ ಹೆಸರುಗಳನ್ನು ಒರೆಹಚ್ಚಿ ಪ್ರತಿಯೊಂದರ ಬಗೆಯನ್ನು ತೋರಿಸುತ್ತದೆ; ತಪ್ಪಾದ ಹೆಸರು ಅದನ್ನು ಬಳಸುವ ಬಾಗಗಳನ್ನು ಮಾತ್ರ ಮುರಿಯುತ್ತದೆ, ಮತ್ತು ಅವುಗಳ ತಪ್ಪು ಅದರ ಹೆಸರನ್ನು ಹೇಳುತ್ತದೆ. MCP ಮೂಲಕವೂ ಟಿಪ್ಪಣಿಯ ಹೆಸರುಗಳನ್ನು ಓದಬಹುದು ಮತ್ತು ಮಾರ್ಪಾಡಿಸಬಹುದು.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: FireScript has structs, named values written (name = "Ada", age = 36). s.age reads a field and let (age = a) = s in … unpacks one; as in C, a struct is built whole, with no syntax for a changed copy. A function that reads a field takes any struct that has it. Widget outputs that held several values now give structs: {Chapters}.progress.done, a world clock\'s times with clock.city, a timeline\'s milestones with m.status, and the rest. A habit\'s history and a time log\'s sessions take lists of structs, and the note may be left out. Formulas written for the earlier tuple outputs keep working.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: FireScript ನಲ್ಲಿ ಈಗ ರಚನೆಗಳಿವೆ, (name = "Ada", age = 36) ಎಂದು ಬರೆಯುವ ಹೆಸರಿಸಿದ ಬೆಲೆಗಳು. s.age ಒಂದು ಬೆಲೆಯನ್ನು ಓದುತ್ತದೆ ಮತ್ತು let (age = a) = s in … ಅದನ್ನು ಬಿಡಿಸುತ್ತದೆ; C ಯಲ್ಲಿರುವಂತೆ ರಚನೆಯನ್ನು ಪೂರ್ತಿಯಾಗಿ ಕಟ್ಟಬೇಕು. ಒಂದು ಬೆಲೆಯನ್ನು ಓದುವ ಕಾರ್ಯವು ಅದಿರುವ ಯಾವುದೇ ರಚನೆಯನ್ನು ತೆಗೆದುಕೊಳ್ಳುತ್ತದೆ. ಹಲವು ಬೆಲೆಗಳನ್ನು ಕೊಡುತ್ತಿದ್ದ ಪರಿಕರಗಳು ಈಗ ರಚನೆಗಳನ್ನು ಕೊಡುತ್ತವೆ: {Chapters}.progress.done, ಜಗದ ಗಡಿಯಾರದ times ನಲ್ಲಿ clock.city, ಕಾಲರೇಕೆಯ milestones ನಲ್ಲಿ m.status, ಇತ್ಯಾದಿ. ಅಬ್ಯಾಸದ history ಮತ್ತು ಸಮಯದ ದಾಕಲೆಯ sessions ರಚನೆಗಳ ಪಟ್ಟಿಯನ್ನು ತೆಗೆದುಕೊಳ್ಳುತ್ತವೆ, ಟಿಪ್ಪಣಿಯನ್ನು ಬಿಡಬಹುದು. ಹಿಂದಿನ ಜೋಡಿ ಬೆಲೆಗಳಿಗೆ ಬರೆದ ಸೂತ್ರಗಳು ಕೆಲಸ ಮಾಡುತ್ತಲೇ ಇರುತ್ತವೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes: an image\'s edit button no longer covers the widget\'s colour and link buttons, and in a narrow widget the header controls wrap onto another line instead of running under them.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಚಿತ್ರದ ತಿದ್ದುವ ಗುಂಡಿ ಈಗ ಪರಿಕರದ ಬಣ್ಣದ ಮತ್ತು ಕೊಂಡಿಯ ಗುಂಡಿಗಳನ್ನು ಮುಚ್ಚುವುದಿಲ್ಲ; ಕಿರಿದಾದ ಪರಿಕರದಲ್ಲಿ ಮೇಲಿನ ಗುಂಡಿಗಳು ಅವುಗಳ ಕೆಳಗೆ ಹೋಗದೆ ಮುಂದಿನ ಸಾಲಿಗೆ ಇಳಿಯುತ್ತವೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: widget outputs carry more of what the widget holds. A world clock\'s times give each clock\'s label, city, hour, minute and date there; a map\'s pins add an OpenStreetMap address; a timeline\'s milestones give the date, title, description and status. New: a countdown\'s time, a habit\'s month, a voice memo\'s recorded date, a chart\'s axes and the flashcard showing now. The fst, snd and first functions are gone: use a pattern such as let (a, b) = pair in … or xs[0]. Saved formulas that use them keep working.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಪರಿಕರಗಳ ಬೆಲೆಗಳು ಅವುಗಳಲ್ಲಿರುವ ಹೆಚ್ಚಿನ ಮಾಹಿತಿಯನ್ನು ಕೊಡುತ್ತವೆ. ಜಗದ ಗಡಿಯಾರದ times ಪ್ರತಿ ಗಡಿಯಾರದ ಹೆಸರು, ನಗರ, ಗಂಟೆ, ನಿಮಿಶ ಮತ್ತು ಅಲ್ಲಿನ ದಿನಾಂಕವನ್ನು ಕೊಡುತ್ತದೆ; ಬೂಪಟದ pins ಗೆ OpenStreetMap ವಿಳಾಸ ಸೇರಿದೆ; ಕಾಲರೇಕೆಯ milestones ದಿನಾಂಕ, ತಲೆಬರಹ, ವಿವರ ಮತ್ತು ಸ್ತಿತಿಯನ್ನು ಕೊಡುತ್ತದೆ. ಹೊಸದು: ಹಿನ್ನೆಣಿಕೆಯ time, ಅಬ್ಯಾಸದ month, ದನಿ ಟಿಪ್ಪಣಿಯ recorded, ನಕ್ಶೆಯ axes ಮತ್ತು ಈಗ ತೋರುವ ಚೀಟಿಯ current. fst, snd ಮತ್ತು first ಕಾರ್ಯಗಳು ಇಲ್ಲ: let (a, b) = pair in … ಅಥವಾ xs[0] ಬಳಸಿ. ಅವುಗಳನ್ನು ಬಳಸುವ ಉಳಿಸಿದ ಸೂತ್ರಗಳು ಕೆಲಸ ಮಾಡುತ್ತಲೇ ಇರುತ್ತವೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes: the time log lists every session, newest first (the list scrolls past five), and its clock ticks a whole second after Start instead of whenever the note\'s clock next ticked, so the first second no longer runs long.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಸಮಯದ ದಾಕಲೆ ಎಲ್ಲಾ ಅವದಿಗಳನ್ನು ತೋರಿಸುತ್ತದೆ, ಹೊಸದು ಮೊದಲು (ಐದರ ನಂತರ ಪಟ್ಟಿ ಸರಿಯುತ್ತದೆ), ಮತ್ತು ಅದರ ಗಡಿಯಾರ ಆರಂಬಿಸಿದ ಸರಿಯಾಗಿ ಒಂದು ಸೆಕೆಂಡಿಗೆ ಮುಂದೆ ಸಾಗುತ್ತದೆ, ಹಾಗಾಗಿ ಮೊದಲ ಸೆಕೆಂಡು ಇನ್ನು ಉದ್ದವೆನಿಸುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes: the time log is smaller and clearer. A round play/stop button, the clock, and today\'s and the week\'s time share one row; sessions sit on slim lines with remove on hover; a running log shows a beating dot. A new log starts two rows tall and grows as sessions are added. The toggle shows a name on each side, Off and On unless renamed (Home / Away, say); formulas read the current name as {Name}.state.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಸಮಯದ ದಾಕಲೆ ಚಿಕ್ಕದಾಗಿ, ಸ್ಪಶ್ಟವಾಗಿದೆ. ದುಂಡು ಆರಂಬ/ನಿಲ್ಲಿಸು ಗುಂಡಿ, ಗಡಿಯಾರ, ಮತ್ತು ಇಂದಿನ ಹಾಗೂ ವಾರದ ಸಮಯ ಒಂದೇ ಸಾಲಿನಲ್ಲಿವೆ; ಅವದಿಗಳು ತೆಳು ಸಾಲುಗಳಲ್ಲಿವೆ, ಅಳಿಸುವ ಗುಂಡಿ ಮೇಲೆ ಸರಿಸಿದಾಗ ಕಾಣುತ್ತದೆ; ನಡೆಯುತ್ತಿರುವ ದಾಕಲೆಯಲ್ಲಿ ಮಿಡಿಯುವ ಚುಕ್ಕೆ ಕಾಣುತ್ತದೆ. ಹೊಸ ದಾಕಲೆ ಎರಡು ಸಾಲು ಎತ್ತರದಲ್ಲಿ ಆರಂಬವಾಗಿ ಅವದಿಗಳು ಸೇರಿದಂತೆ ಬೆಳೆಯುತ್ತದೆ. ಹೌದು ಅಥವಾ ಇಲ್ಲ ಗುಂಡಿಯ ಎರಡೂ ಬದಿಗಳಲ್ಲಿ ಹೆಸರುಗಳಿವೆ, ಬದಲಿಸದಿದ್ದರೆ ಇಲ್ಲ ಮತ್ತು ಹೌದು (ಉದಾಹರಣೆಗೆ ಮನೆ / ಹೊರಗೆ); ಸೂತ್ರಗಳು ಈಗಿನ ಹೆಸರನ್ನು {Name}.state ಆಗಿ ಓದುತ್ತವೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: outputs that a tuple output now covers are gone: a checklist\'s done and total (use progress), a world clock\'s hours and minutes (use times), a chart\'s values and labels (use points) and a timeline\'s dates (use milestones). Formulas saved with them keep working: they are rewritten to the new form when worked out and open in that form in the editor.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಜೋಡಿ ಬೆಲೆಗಳು ಈಗ ಒಳಗೊಳ್ಳುವ ಹಳೆಯ ಬೆಲೆಗಳು ಇಲ್ಲ: ಪರಿಶೀಲನಾ ಪಟ್ಟಿಯ done ಮತ್ತು total (progress ಬಳಸಿ), ಜಗದ ಗಡಿಯಾರದ hours ಮತ್ತು minutes (times ಬಳಸಿ), ನಕ್ಶೆಯ values ಮತ್ತು labels (points ಬಳಸಿ) ಮತ್ತು ಕಾಲರೇಕೆಯ dates (milestones ಬಳಸಿ). ಇವುಗಳಿಂದ ಉಳಿಸಿದ ಸೂತ್ರಗಳು ಕೆಲಸ ಮಾಡುತ್ತಲೇ ಇರುತ್ತವೆ: ಲೆಕ್ಕ ಹಾಕುವಾಗ ಹೊಸ ರೂಪಕ್ಕೆ ಬದಲಾಗುತ್ತವೆ ಮತ್ತು ಸಂಪಾದಕದಲ್ಲಿ ಅದೇ ರೂಪದಲ್ಲಿ ತೆರೆಯುತ್ತವೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: more widget outputs, several as tuples that unpack with let (a, b) = …. A checklist gives entries, (text, ticked) for each item, and progress, (done, total); a countdown gives left, (days, hours, minutes, seconds) as shown, and passed; a habit gives today and best_streak; a world clock gives times, (name, hour, minute); a chart gives points, (label, value); a timeline gives milestones, (date, title, done); a map gives pins, (label, latitude, longitude). Quotes give author, callouts kind, code blocks language, equations text and counters step.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ತುಣುಕುಗಳಿಂದ ಹೆಚ್ಚು ಬೆಲೆಗಳು, ಅವುಗಳಲ್ಲಿ ಹಲವು let (a, b) = … ಇಂದ ಬಿಡಿಸಬಹುದಾದ ಜೋಡಿಗಳು. ಪರಿಶೀಲನಾ ಪಟ್ಟಿ entries (ಪ್ರತಿ ಅಂಶಕ್ಕೆ ಬರಹ ಮತ್ತು ಗುರುತು) ಮತ್ತು progress (ಮುಗಿದವು, ಒಟ್ಟು) ಕೊಡುತ್ತದೆ; ಹಿನ್ನೆಣಿಕೆ left (ತೋರಿಸುವಂತೆ ದಿನಗಳು, ಗಂಟೆಗಳು, ನಿಮಿಶಗಳು, ಸೆಕೆಂಡುಗಳು) ಮತ್ತು passed ಕೊಡುತ್ತದೆ; ಅಬ್ಯಾಸ today ಮತ್ತು best_streak; ಜಗದ ಗಡಿಯಾರ times (ಹೆಸರು, ಗಂಟೆ, ನಿಮಿಶ); ನಕ್ಶೆ points (ಹೆಸರು, ಬೆಲೆ); ಕಾಲರೇಕೆ milestones (ದಿನಾಂಕ, ತಲೆಬರಹ, ಮುಗಿದಿದೆಯೇ); ಬೂಪಟ pins (ಹೆಸರು, ಅಕ್ಶಾಂಶ, ರೇಕಾಂಶ). ಉಲ್ಲೇಖ author, ಸೂಚನಾ ಪೆಟ್ಟಿಗೆ kind, ಸಂಕೇತದ ತುಣುಕು language, ಸಮೀಕರಣ text ಮತ್ತು ಎಣಿಕೆ step ಕೊಡುತ್ತವೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes: two new widgets. A time log has Start and Stop and keeps each session with a short note; it shows today\'s time and the last 7 days, and keeps running across reloads and devices. Formulas read its running, elapsed, today, week, total, sessions and days, and its sessions can be linked as a whole. A toggle is one on/off switch: formulas read it as {Name}.on, and it can be linked to a true or false formula.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಎರಡು ಹೊಸ ತುಣುಕುಗಳು. ಸಮಯದ ದಾಕಲೆಯಲ್ಲಿ ಆರಂಬಿಸಿ ಮತ್ತು ನಿಲ್ಲಿಸಿ ಗುಂಡಿಗಳಿವೆ; ಪ್ರತಿ ಅವದಿಯನ್ನು ಚಿಕ್ಕ ಟಿಪ್ಪಣಿಯೊಂದಿಗೆ ಇಡುತ್ತದೆ, ಇಂದಿನ ಮತ್ತು ಕಳೆದ ೭ ದಿನಗಳ ಸಮಯ ತೋರಿಸುತ್ತದೆ, ಮತ್ತು ಪುಟ ಮತ್ತೆ ತೆರೆದರೂ ಬೇರೆ ಸಾದನದಲ್ಲೂ ನಡೆಯುತ್ತಲೇ ಇರುತ್ತದೆ. ಸೂತ್ರಗಳು ಅದರ running, elapsed, today, week, total, sessions ಮತ್ತು days ಓದಬಹುದು, ಮತ್ತು ಅದರ ಅವದಿಗಳಿಗೆ ಒಟ್ಟಿಗೆ ಕೊಂಡಿ ಹಾಕಬಹುದು. ಹೌದು ಅಥವಾ ಇಲ್ಲ ಗುಂಡಿ ಒಂದೇ ಬದಲಿಸುವ ಗುಂಡಿ: ಸೂತ್ರಗಳು ಅದನ್ನು {Name}.on ಆಗಿ ಓದುತ್ತವೆ, ಮತ್ತು ಅದಕ್ಕೆ true ಅಥವಾ false ಕೊಡುವ ಸೂತ್ರವನ್ನು ಕೊಂಡಿ ಹಾಕಬಹುದು.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'FireScript reads the same everywhere: the reference, the link editor\'s suggestions and the guide write every type as FireScript does (string, bool, string list, (date * bool * string) list) instead of text, boolean or a bare list, and every type mismatch says both what was expected and what was found. Help texts no longer write calls like number(); it is the number function.',
        kn: 'FireScript ಎಲ್ಲಾ ಕಡೆ ಒಂದೇ ರೀತಿ ಓದುತ್ತದೆ: ಕೈಪಿಡಿ, ಕೊಂಡಿಯ ಸಂಪಾದಕದ ಸಲಹೆಗಳು ಮತ್ತು ವಿವರಣೆ ಪ್ರತಿಯೊಂದು ಬಗೆಯನ್ನು FireScript ಬರೆಯುವಂತೆಯೇ ಬರೆಯುತ್ತವೆ (string, bool, string list, (date * bool * string) list), ಮತ್ತು ಬಗೆ ಹೊಂದದಿದ್ದಾಗ ಏನು ಬೇಕಿತ್ತು ಮತ್ತು ಏನು ಸಿಕ್ಕಿತು ಎರಡನ್ನೂ ಹೇಳುತ್ತದೆ. ಸಹಾಯದ ಬರಹಗಳು number() ಎಂದು ಬರೆಯುವುದಿಲ್ಲ; ಅದು number ಕಾರ್ಯ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes links: the link editor names the type a field takes as FireScript writes it (a habit\'s history is (date * bool * string) list), and an answer that holds a function, such as today written without (), now says which type the field expected instead of always saying number.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಕೊಂಡಿಗಳು: ಕೊಂಡಿಯ ಸಂಪಾದಕವು ಬಾಗ ತೆಗೆದುಕೊಳ್ಳುವ ಬಗೆಯನ್ನು FireScript ಬರೆಯುವಂತೆಯೇ ತೋರಿಸುತ್ತದೆ (ಅಬ್ಯಾಸದ history ಎಂದರೆ (date * bool * string) list), ಮತ್ತು () ಇಲ್ಲದೆ ಬರೆದ today ಅಂತಹ ಕಾರ್ಯವನ್ನು ಹೊಂದಿರುವ ಉತ್ತರಕ್ಕೆ ಈಗ ಯಾವಾಗಲೂ ಸಂಕ್ಯೆ ಎನ್ನುವ ಬದಲು ಬಾಗ ನಿರೀಕ್ಶಿಸಿದ ಬಗೆಯನ್ನು ಹೇಳುತ್ತದೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas are now a language of their own called FireScript, and the help, the reference and the code use that name. ! is not (the not function is gone), and every name is snake_case: small letters, digits and _ (days_left, not daysLeft).',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳ ಬಾಶೆಗೆ ಈಗ FireScript ಎಂದು ಹೆಸರು; ಕೈಪಿಡಿ ಮತ್ತು ಸಂಕೇತ ಎರಡೂ ಇದೇ ಹೆಸರನ್ನು ಬಳಸುತ್ತವೆ. ! ಎಂದರೆ ಅಲ್ಲ (not ಕಾರ್ಯ ಇಲ್ಲ), ಮತ್ತು ಎಲ್ಲಾ ಹೆಸರುಗಳನ್ನು ಸಣ್ಣ ಅಕ್ಶರಗಳು, ಅಂಕಿಗಳು ಮತ್ತು _ ಇಂದ ಬರೆಯಬೇಕು (daysLeft ಅಲ್ಲ, days_left).',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Habit trackers keep each day in one place: whether it is ticked and its note. The new history output lists every day as (date, ticked, note), and the whole habit can be linked: its history field takes such a list and sets every day at once. Older habits read as before and take the new shape the next time they change; backups move to format version 6.',
        kn: 'ಅಬ್ಯಾಸದ ತುಣುಕು ಪ್ರತಿ ದಿನದ ಗುರುತು ಮತ್ತು ಟಿಪ್ಪಣಿಯನ್ನು ಒಂದೇ ಕಡೆ ಇಡುತ್ತದೆ. ಹೊಸ history ಬೆಲೆ ಪ್ರತಿ ದಿನವನ್ನು (ದಿನಾಂಕ, ಗುರುತು, ಟಿಪ್ಪಣಿ) ಆಗಿ ಕೊಡುತ್ತದೆ, ಮತ್ತು ಇಡೀ ಅಬ್ಯಾಸಕ್ಕೆ ಕೊಂಡಿ ಹಾಕಬಹುದು: ಅದರ history ಬಾಗ ಅಂತಹ ಪಟ್ಟಿಯನ್ನು ತೆಗೆದುಕೊಂಡು ಎಲ್ಲಾ ದಿನಗಳನ್ನು ಒಮ್ಮೆಗೇ ಹೊಂದಿಸುತ್ತದೆ. ಹಳೆಯ ಅಬ್ಯಾಸಗಳು ಮೊದಲಿನಂತೆಯೇ ಓದುತ್ತವೆ ಮತ್ತು ಮುಂದಿನ ಬದಲಾವಣೆಯಲ್ಲಿ ಹೊಸ ರೂಪ ಪಡೆಯುತ್ತವೆ; ಉಳಿಸಿಟ್ಟ ಪ್ರತಿಗಳು ಆವೃತ್ತಿ ೬ ಕ್ಕೆ ಹೋಗುತ್ತವೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes: each habit day can carry a short note. Click a day (Shift- or Alt-click picks it without ticking it), step with ‹ ›, and type; days with a note show a dot, and Markdown exports list the month\'s notes. Table formatting (header column, number format, decimals, currency, cell and row colours) now sits in the text toolbar, and the align buttons line up the table column you are in.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಅಬ್ಯಾಸದ ಪ್ರತಿ ದಿನಕ್ಕೂ ಚಿಕ್ಕ ಟಿಪ್ಪಣಿ ಬರೆಯಬಹುದು. ದಿನವನ್ನು ಒತ್ತಿ (Shift ಅಥವಾ Alt ಜೊತೆ ಒತ್ತಿದರೆ ಗುರುತು ಹಾಕದೆ ಆಯ್ಕೆಯಾಗುತ್ತದೆ), ‹ › ಇಂದ ದಿನ ಬದಲಿಸಿ, ಬರೆಯಿರಿ; ಟಿಪ್ಪಣಿ ಇರುವ ದಿನಗಳಲ್ಲಿ ಚುಕ್ಕೆ ಕಾಣುತ್ತದೆ, ಮತ್ತು Markdown ಕಡತಗಳು ತಿಂಗಳ ಟಿಪ್ಪಣಿಗಳನ್ನು ಪಟ್ಟಿ ಮಾಡುತ್ತವೆ. ಕೋಶ್ಟಕದ ರೂಪದ ಉಪಕರಣಗಳು (ತಲೆಬರಹ ಲಂಬಸಾಲು, ಸಂಕ್ಯೆಯ ರೂಪ, ದಶಮಾಂಶಗಳು, ಹಣದ ಗುರುತು, ಚೌಕ ಮತ್ತು ಅಡ್ಡಸಾಲಿನ ಬಣ್ಣಗಳು) ಈಗ ಬರಹದ ಉಪಕರಣ ಪಟ್ಟಿಯಲ್ಲಿವೆ, ಮತ್ತು ಜೋಡಿಸುವ ಗುಂಡಿಗಳು ನೀವು ಇರುವ ಲಂಬಸಾಲನ್ನು ಜೋಡಿಸುತ್ತವೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: :: is gone. + joins two lists (or two strings), and the append function adds items to a list: append [1; 2] 3 is [1; 2; 3].',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: :: ಇಲ್ಲ. + ಎರಡು ಪಟ್ಟಿಗಳನ್ನು (ಅಥವಾ ಎರಡು ಬರಹಗಳನ್ನು) ಜೋಡಿಸುತ್ತದೆ, ಮತ್ತು append ಕಾರ್ಯವು ಪಟ್ಟಿಗೆ ಅಂಶಗಳನ್ನು ಸೇರಿಸುತ್ತದೆ: append [1; 2] 3 ಎಂದರೆ [1; 2; 3].',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: the operators are now Python\'s. Equality is == and != (= only names things in let, and <> is gone); + also joins two strings or two lists (^ and @ are gone); // divides and rounds down; % takes the sign of the divisor, so -1 % 7 is 6; ** binds tighter than a minus on its left, so -2 ** 2 is -4. The float operators +. -. *. /. are gone. let … and … in is gone too: each let names one thing, and and is an ordinary name. Formulas written the old way show a syntax error until they are rewritten.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಗುರುತುಗಳು ಈಗ Python ನವು. ಸಮಾನತೆಗೆ == ಮತ್ತು != (= ಈಗ let ನಲ್ಲಿ ಹೆಸರಿಡಲು ಮಾತ್ರ, <> ಇಲ್ಲ); + ಎರಡು ಬರಹಗಳನ್ನು ಅಥವಾ ಎರಡು ಪಟ್ಟಿಗಳನ್ನು ಜೋಡಿಸುತ್ತದೆ (^ ಮತ್ತು @ ಇಲ್ಲ); // ಬಾಗಿಸಿ ಕೆಳಗಿನ ಪೂರ್ಣ ಸಂಕ್ಯೆಗೆ ಇಳಿಸುತ್ತದೆ; % ಬಾಗಿಸುವ ಸಂಕ್ಯೆಯ ಕೂಡು ಕಳೆ ಗುರುತನ್ನು ಪಡೆಯುತ್ತದೆ, ಹಾಗಾಗಿ -1 % 7 ಎಂದರೆ 6; ** ತನ್ನ ಎಡದ ಕಳೆ ಗುರುತಿಗಿಂತ ಬಿಗಿಯಾಗಿ ಹಿಡಿಯುತ್ತದೆ, ಹಾಗಾಗಿ -2 ** 2 ಎಂದರೆ -4. +. -. *. /. ಇಲ್ಲ. let … and … in ಕೂಡ ಇಲ್ಲ: ಪ್ರತಿ let ಒಂದೇ ಹೆಸರನ್ನು ಇಡುತ್ತದೆ, ಮತ್ತು and ಸಾಮಾನ್ಯ ಹೆಸರು. ಹಳೆಯ ರೀತಿಯಲ್ಲಿ ಬರೆದ ಸೂತ್ರಗಳು ಮತ್ತೆ ಬರೆಯುವವರೆಗೆ ತಪ್ಪನ್ನು ತೋರಿಸುತ್ತವೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: +. and -. (and *. and /.) are now the same as + and - in every way, including as functions: (+.) == (+) is true. An operator in brackets also equals itself now, so (+) == (+) is true.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: +. ಮತ್ತು -. (ಹಾಗೆಯೇ *. ಮತ್ತು /.) ಈಗ ಕಾರ್ಯಗಳಾಗಿಯೂ ಸೇರಿ ಎಲ್ಲ ರೀತಿಯಲ್ಲೂ + ಮತ್ತು - ನಂತೆಯೇ: (+.) == (+) ಎಂದರೆ true. ಆವರಣದಲ್ಲಿರುವ ಗುರುತು ಈಗ ತನಗೆ ತಾನೇ ಸಮ, ಹಾಗಾಗಿ (+) == (+) ಎಂದರೆ true.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: the remainder is now written % (17 % 5 is 2), and (%) is its function. mod is no longer read: a formula using it shows a syntax error until it is rewritten.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಶೇಶವನ್ನು ಈಗ % ಎಂದು ಬರೆಯಲಾಗುತ್ತದೆ (17 % 5 ಎಂದರೆ 2), ಮತ್ತು (%) ಅದರ ಕಾರ್ಯ. mod ಅನ್ನು ಇನ್ನು ಓದುವುದಿಲ್ಲ: ಅದನ್ನು ಬಳಸಿದ ಸೂತ್ರವು ಮತ್ತೆ ಬರೆಯುವವರೆಗೆ ತಪ್ಪನ್ನು ತೋರಿಸುತ್ತದೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: the language guide and the formula help now describe the formula language as its own language, which borrows from OCaml but diverges from it in many ways, rather than as OCaml. The section now called Compared with OCaml lists every difference with its reason, including capitalised names, tuples needing brackets, let rec for functions only, seeded random, and built-ins with an optional last value.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಸೂತ್ರದ ಕೈಪಿಡಿ ಮತ್ತು ಸೂತ್ರದ ನೆರವು ಈಗ ಸೂತ್ರಗಳ ಬಾಶೆಯನ್ನು OCaml ಎಂದು ಅಲ್ಲ, OCaml ಇಂದ ಪಡೆದುಕೊಂಡರೂ ಅದರಿಂದ ಹಲವು ರೀತಿಗಳಲ್ಲಿ ಬೇರೆಯಾಗುವ ತನ್ನದೇ ಬಾಶೆ ಎಂದು ವಿವರಿಸುತ್ತವೆ. ಈಗ Compared with OCaml ಎಂದು ಹೆಸರಿರುವ ಬಾಗವು ಪ್ರತಿಯೊಂದು ವ್ಯತ್ಯಾಸವನ್ನೂ ಅದರ ಕಾರಣದೊಂದಿಗೆ ಪಟ್ಟಿ ಮಾಡುತ್ತದೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: a list\'s item is now written xs[0] (the [ touches the list; f [0] with a space still passes a list). Tuples such as (1, "a") join the language, with fst, snd and let (a, b) = … in; flashcards offer their cards as (front, back) pairs. == and != are equality on every type, functions included. The language guide lists these differences from OCaml with their reasons.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಪಟ್ಟಿಯ ಅಂಶವನ್ನು ಈಗ xs[0] ಎಂದು ಬರೆಯಲಾಗುತ್ತದೆ ([ ಪಟ್ಟಿಗೆ ಅಂಟಿರಬೇಕು; ನಡುವೆ ಜಾಗವಿರುವ f [0] ಪಟ್ಟಿಯನ್ನೇ ಕೊಡುತ್ತದೆ). (1, "a") ನಂತಹ ಗುಂಪುಗಳು ಬಂದಿವೆ, fst, snd ಮತ್ತು let (a, b) = … in ಜೊತೆಗೆ; ಕಲಿಕೆಯ ಚೀಟಿಗಳು ತಮ್ಮ ಚೀಟಿಗಳನ್ನು (ಮುಂದು, ಹಿಂದು) ಜೋಡಿಗಳಾಗಿ ಕೊಡುತ್ತವೆ. == ಮತ್ತು != ಕಾರ್ಯಗಳೂ ಸೇರಿ ಎಲ್ಲ ಬಗೆಗಳ ಸಮಾನತೆ. ಸೂತ್ರದ ಕೈಪಿಡಿ OCaml ನಿಂದ ಇರುವ ಈ ವ್ಯತ್ಯಾಸಗಳನ್ನು ಕಾರಣಗಳೊಂದಿಗೆ ಪಟ್ಟಿ ಮಾಡುತ್ತದೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas now look and behave much more like OCaml, while staying their own language. Precedence and grouping match OCaml\'s; not is a function (not (a > b)); new operators **, :: and @, and operators as functions such as (+); comments (* … *); number forms such as 1_000, 1e3 and 0x1F, and escapes; () is a value; positions are xs.(i) and s.[i] (slices use slice); = and < compare any two values of one type, and text exactly; mod keeps the sign of the number divided; map, filter, fold_left, exists and for_all take the function first; types are written string and bool. == and != compare functions too. The few differences that remain are listed with their reasons in the language guide.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು ತಮ್ಮದೇ ಬಾಶೆಯಾಗಿ ಉಳಿದು, ಈಗ OCaml ಅನ್ನು ಹೆಚ್ಚು ಹೋಲುತ್ತವೆ. ಮೊದಲು ಯಾವುದು ಎಂಬ ಕ್ರಮ OCaml ನಂತೆಯೇ; not ಒಂದು ಕಾರ್ಯ (not (a > b)); ಹೊಸ **, :: ಮತ್ತು @, ಮತ್ತು (+) ನಂತೆ ಕಾರ್ಯಗಳಾಗಿ ಬಳಸಬಹುದಾದ ಗುರುತುಗಳು; (* … *) ಟಿಪ್ಪಣಿಗಳು; 1_000, 1e3, 0x1F ನಂತಹ ಸಂಕ್ಯೆಯ ರೂಪಗಳು; () ಒಂದು ಬೆಲೆ; ಸ್ತಾನಗಳು xs.(i) ಮತ್ತು s.[i] (ಬಾಗಗಳಿಗೆ slice); = ಮತ್ತು < ಒಂದೇ ಬಗೆಯ ಯಾವ ಎರಡು ಬೆಲೆಗಳನ್ನೂ ಹೋಲಿಸುತ್ತವೆ, ಬರಹವನ್ನು ಇದ್ದಂತೆಯೇ; mod ಬಾಗಿಸಿದ ಸಂಕ್ಯೆಯ ಕೂಡು ಕಳೆ ಗುರುತನ್ನು ಉಳಿಸುತ್ತದೆ; map, filter, fold_left, exists ಮತ್ತು for_all ಮೊದಲು ಕಾರ್ಯವನ್ನು ತೆಗೆದುಕೊಳ್ಳುತ್ತವೆ; ಬಗೆಗಳನ್ನು string ಮತ್ತು bool ಎಂದು ಬರೆಯಲಾಗುತ್ತದೆ. == ಮತ್ತು != ಕಾರ್ಯಗಳನ್ನೂ ಹೋಲಿಸುತ್ತವೆ. ಉಳಿದ ಕೆಲವು ವ್ಯತ್ಯಾಸಗಳು ಅವುಗಳ ಕಾರಣಗಳೊಂದಿಗೆ ಸೂತ್ರದ ಕೈಪಿಡಿಯಲ್ಲಿವೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes tables: the table tools are tidier. Row and column actions have drawn icons instead of arrows and signs, with a bin for delete; alignment is one joined control and the header-column switch an icon beside it, both under Column; the number format sits under Numbers, and the two colour menus under Colour, labelled Cell and Row, each with a dot of its colour. The tools no longer run past the right edge of the Options row.',
        kn: 'ಟಿಪ್ಪಣಿ ಕೋಶ್ಟಕಗಳು: ಕೋಶ್ಟಕದ ಸಾದನಗಳು ಈಗ ಹೆಚ್ಚು ಅಚ್ಚುಕಟ್ಟು. ಅಡ್ಡಸಾಲು ಮತ್ತು ಲಂಬಸಾಲಿನ ಕೆಲಸಗಳಿಗೆ ಬಾಣ ಮತ್ತು ಗುರುತುಗಳ ಬದಲು ಚಿತ್ರಗಳಿವೆ, ಅಳಿಸಲು ಕಸದ ಬುಟ್ಟಿ; ಜೋಡಣೆ ಒಂದೇ ಜೋಡಿಸಿದ ಸಾದನ, ಅದರ ಪಕ್ಕ ತಲೆಬರಹದ ಲಂಬಸಾಲಿನ ಚಿತ್ರ, ಎರಡೂ ಲಂಬಸಾಲು ಎಂಬುದರ ಕೆಳಗೆ; ಸಂಕ್ಯೆಗಳ ರೂಪ ಸಂಕ್ಯೆಗಳು ಎಂಬುದರ ಕೆಳಗೆ, ಮತ್ತು ಎರಡು ಬಣ್ಣದ ಪಟ್ಟಿಗಳು ಬಣ್ಣ ಎಂಬುದರ ಕೆಳಗೆ, ಚೌಕ ಮತ್ತು ಅಡ್ಡಸಾಲು ಎಂಬ ಹೆಸರುಗಳೊಂದಿಗೆ, ಪ್ರತಿಯೊಂದಕ್ಕೂ ಅದರ ಬಣ್ಣದ ಚುಕ್ಕೆ. ಸಾದನಗಳು ಇನ್ನು ಆಯ್ಕೆಗಳ ಸಾಲಿನ ಬಲ ಅಂಚನ್ನು ದಾಟುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes board: the box you drag to select widgets stays on the board. Dragging past its edge, over the notes list for example, stops the box at the edge.',
        kn: 'ಟಿಪ್ಪಣಿ ಹಲಗೆ: ತುಣುಕುಗಳನ್ನು ಆರಿಸಲು ಎಳೆಯುವ ಚೌಕಟ್ಟು ಹಲಗೆಯ ಒಳಗೇ ಉಳಿಯುತ್ತದೆ. ಅದರ ಅಂಚನ್ನು ದಾಟಿ, ಉದಾಹರಣೆಗೆ ಟಿಪ್ಪಣಿಗಳ ಪಟ್ಟಿಯ ಮೇಲೆ, ಎಳೆದರೆ ಚೌಕಟ್ಟು ಅಂಚಿನಲ್ಲೇ ನಿಲ್ಲುತ್ತದೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas now use OCaml\'s syntax, and only it: fun x -> x * 2 is a function, f x y applies one, let f x = … names one, let a = 1 and b = 2 in … names several at once, lists are written [1; 2; 3], and the operators are &&, ||, not, =, <>, mod and ^ (which joins text). The old forms (x => …, f(a, b), [1, 2], if(c, a, b), and/or as operators, !=, % and the ×, ÷, ≠ signs) are no longer read: a formula written with them shows a syntax error until it is rewritten. Results show as they are written, such as [1; 2] and date "2026-12-25".',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು ಈಗ OCaml ನ ಬರಹ ರೀತಿಯನ್ನು ಮಾತ್ರ ಬಳಸುತ್ತವೆ: fun x -> x * 2 ಒಂದು ಕಾರ್ಯ, f x y ಕಾರ್ಯವನ್ನು ಅನ್ವಯಿಸುತ್ತದೆ, let f x = … ಕಾರ್ಯಕ್ಕೆ ಹೆಸರಿಡುತ್ತದೆ, let a = 1 and b = 2 in … ಹಲವು ಹೆಸರುಗಳನ್ನು ಒಟ್ಟಿಗೆ ಇಡುತ್ತದೆ, ಪಟ್ಟಿಗಳನ್ನು [1; 2; 3] ಎಂದು ಬರೆಯಲಾಗುತ್ತದೆ, ಮತ್ತು &&, ||, not, =, <>, mod, ^ (ಬರಹಗಳನ್ನು ಜೋಡಿಸುತ್ತದೆ) ಬಳಕೆಯಲ್ಲಿವೆ. ಹಳೆಯ ರೂಪಗಳನ್ನು (x => …, f(a, b), [1, 2], if(c, a, b), and/or, !=, % ಮತ್ತು ×, ÷, ≠) ಇನ್ನು ಓದುವುದಿಲ್ಲ: ಅವುಗಳಿಂದ ಬರೆದ ಸೂತ್ರವು ಮತ್ತೆ ಬರೆಯುವವರೆಗೆ "ಈ ಸೂತ್ರವನ್ನು ಓದಲಾಗಲಿಲ್ಲ" ಎಂದು ತೋರಿಸುತ್ತದೆ. ಉತ್ತರಗಳು ಬರೆಯುವ ರೀತಿಯಲ್ಲೇ ಕಾಣುತ್ತವೆ, [1; 2] ಮತ್ತು date "2026-12-25" ನಂತೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes tables: the table tools moved out of the table into the editor\'s Options row, on a line under Undo, Redo and Paste. They show for the table you last typed in, so the table itself keeps all its room.',
        kn: 'ಟಿಪ್ಪಣಿ ಕೋಶ್ಟಕಗಳು: ಕೋಶ್ಟಕದ ಸಾದನಗಳು ಕೋಶ್ಟಕದಿಂದ ಹೊರಬಂದು ತಿದ್ದುವ ಪುಟದ ಆಯ್ಕೆಗಳ ಸಾಲಿಗೆ, ರದ್ದುಗೊಳಿಸಿ, ಮತ್ತೆಮಾಡಿ ಮತ್ತು ಅಂಟಿಸಿ ಗುಂಡಿಗಳ ಕೆಳಗಿನ ಸಾಲಿಗೆ ಹೋಗಿವೆ. ನೀವು ಕೊನೆಯದಾಗಿ ಬರೆದ ಕೋಶ್ಟಕಕ್ಕೆ ಅವು ಕಾಣಿಸುತ್ತವೆ, ಹಾಗಾಗಿ ಕೋಶ್ಟಕಕ್ಕೆ ಅದರ ಎಲ್ಲಾ ಜಾಗ ಉಳಿಯುತ್ತದೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes tables: a toolbar shows while you work in a table. Insert a row above or below, or a column to the left or right of the cell you\'re in; move rows and columns (also Alt+arrow keys); delete them. Line a column up left, centre or right; show its numbers as typed, as a number with thousands separators (1,200), as money ($, €, £, ₹ or ¥) or as a percent, with 0–4 decimal places or as typed. Colour a cell or a whole row, and style the first column as headers. Formats only change how cells look: formulas still read the text as typed. Moving a row or column carries its colours, formats and linked cells along, and formulas anywhere in the note that name its cells by address (B3) follow them. Markdown exports keep the alignment and number formats.',
        kn: 'ಟಿಪ್ಪಣಿ ಕೋಶ್ಟಕಗಳು: ಕೋಶ್ಟಕದಲ್ಲಿ ಕೆಲಸ ಮಾಡುವಾಗ ಸಾದನಗಳ ಪಟ್ಟಿ ಕಾಣಿಸುತ್ತದೆ. ನೀವಿರುವ ಚೌಕದ ಮೇಲೆ ಅಥವಾ ಕೆಳಗೆ ಅಡ್ಡಸಾಲು, ಎಡಕ್ಕೆ ಅಥವಾ ಬಲಕ್ಕೆ ಲಂಬಸಾಲು ಸೇರಿಸಿ; ಅಡ್ಡಸಾಲು ಮತ್ತು ಲಂಬಸಾಲುಗಳನ್ನು ಸರಿಸಿ (Alt ಮತ್ತು ಬಾಣದ ಗುಂಡಿಗಳಿಂದಲೂ); ಅವುಗಳನ್ನು ಅಳಿಸಿ. ಲಂಬಸಾಲನ್ನು ಎಡಕ್ಕೆ, ನಡುವೆ ಅಥವಾ ಬಲಕ್ಕೆ ಜೋಡಿಸಿ; ಅದರ ಸಂಕ್ಯೆಗಳನ್ನು ಬರೆದಂತೆಯೇ, ಸಾವಿರಗಳ ಅಲ್ಪವಿರಾಮದ ಸಂಕ್ಯೆಯಾಗಿ (1,200), ಹಣವಾಗಿ ($, €, £, ₹ ಅಥವಾ ¥) ಅಥವಾ ನೂರಕ್ಕೆ ಎಶ್ಟು ಎಂದು ತೋರಿಸಿ, ೦ರಿಂದ ೪ ದಶಮಾಂಶ ಸ್ತಾನಗಳೊಂದಿಗೆ ಅಥವಾ ಬರೆದಂತೆಯೇ. ಒಂದು ಚೌಕಕ್ಕೆ ಅಥವಾ ಇಡೀ ಅಡ್ಡಸಾಲಿಗೆ ಬಣ್ಣ ಹಚ್ಚಿ, ಮತ್ತು ಮೊದಲ ಲಂಬಸಾಲನ್ನು ತಲೆಬರಹಗಳಂತೆ ತೋರಿಸಿ. ಈ ರೂಪಗಳು ಚೌಕಗಳು ಕಾಣುವ ಬಗೆಯನ್ನು ಮಾತ್ರ ಬದಲಿಸುತ್ತವೆ: ಸೂತ್ರಗಳು ಬರೆದ ಬರಹವನ್ನೇ ಓದುತ್ತವೆ. ಅಡ್ಡಸಾಲು ಅಥವಾ ಲಂಬಸಾಲನ್ನು ಸರಿಸಿದಾಗ ಅದರ ಬಣ್ಣಗಳು, ರೂಪಗಳು ಮತ್ತು ಕೊಂಡಿ ಹಾಕಿದ ಚೌಕಗಳು ಜೊತೆಗೆ ಬರುತ್ತವೆ, ಮತ್ತು ಟಿಪ್ಪಣಿಯಲ್ಲಿ ಎಲ್ಲಿಯಾದರೂ ಅದರ ಚೌಕಗಳನ್ನು ವಿಳಾಸದಿಂದ (B3) ಹೆಸರಿಸುವ ಸೂತ್ರಗಳು ಅವುಗಳನ್ನು ಹಿಂಬಾಲಿಸುತ್ತವೆ. ಹೊರತೆಗೆದ Markdown ಕಡತಗಳು ಜೋಡಣೆ ಮತ್ತು ಸಂಕ್ಯೆಯ ರೂಪಗಳನ್ನು ಉಳಿಸುತ್ತವೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: types are checked before anything runs, as in OCaml. Every formula has one type, worked out from the formula itself (x => x + 1 is number -> number, map is \'a list -> (\'a -> \'b) -> \'b list), and the link editor shows it beside the value. Types that don\'t fit together are an error at once, at the place they disagree, even in a branch that would never run: "Type mismatch: expected number, found text list". Both branches of an if, and every item of a list, now have the same type, and = compares values of one type. Each widget output has its type (a checklist\'s items are a text list), and every built-in\'s signature is the type the checker uses.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: OCaml ನಲ್ಲಿರುವಂತೆ, ಏನನ್ನೂ ನಡೆಸುವ ಮೊದಲೇ ಬಗೆಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ. ಪ್ರತಿಯೊಂದು ಸೂತ್ರಕ್ಕೂ ಒಂದು ಬಗೆ ಇರುತ್ತದೆ, ಅದನ್ನು ಸೂತ್ರದಿಂದಲೇ ಕಂಡುಹಿಡಿಯಲಾಗುತ್ತದೆ (x => x + 1 ಎಂಬುದು number -> number, map ಎಂಬುದು \'a list -> (\'a -> \'b) -> \'b list), ಮತ್ತು ಕೊಂಡಿ ಸಂಪಾದಕವು ಅದನ್ನು ಬೆಲೆಯ ಪಕ್ಕದಲ್ಲಿ ತೋರಿಸುತ್ತದೆ. ಹೊಂದದ ಬಗೆಗಳು, ಎಂದೂ ನಡೆಯದ ಕವಲಿನಲ್ಲಿದ್ದರೂ, ಅವು ಹೊಂದದ ಜಾಗದಲ್ಲೇ ಕೂಡಲೇ ತಪ್ಪಾಗುತ್ತವೆ. if ನ ಎರಡೂ ಕವಲುಗಳಿಗೆ, ಮತ್ತು ಪಟ್ಟಿಯ ಎಲ್ಲಾ ಅಂಶಗಳಿಗೆ, ಈಗ ಒಂದೇ ಬಗೆ ಇರಬೇಕು, ಮತ್ತು = ಒಂದೇ ಬಗೆಯ ಬೆಲೆಗಳನ್ನು ಹೋಲಿಸುತ್ತದೆ. ಪ್ರತಿಯೊಂದು ತುಣುಕಿನ ಬೆಲೆಗೂ ಅದರ ಬಗೆ ಇದೆ (ಪರಿಶೀಲನಾ ಪಟ್ಟಿಯ ಅಂಶಗಳು text list), ಮತ್ತು ಪ್ರತಿಯೊಂದು ಕಾರ್ಯದ ಸಹಿಯೂ ಪರಿಶೀಲಕವು ಬಳಸುವ ಬಗೆಯೇ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: lists and text can be sliced. xs[1:3] is the items from position 1 up to (not including) 3, xs[:2] the first two, xs[-2:] the last two, and a third part steps: xs[::2] is every other item, xs[::-1] the list backwards. Positions out of range are cut to the ends, so a slice is never an error for that. "Chapter 4"[:7] is "Chapter".',
        kn: 'ಟಿಪ್ಪಣಿ ಸೂತ್ರಗಳು: ಪಟ್ಟಿಗಳನ್ನು ಮತ್ತು ಬರಹವನ್ನು ತುಂಡು ಮಾಡಬಹುದು. xs[1:3] ಎಂದರೆ ೧ನೇ ಸ್ತಾನದಿಂದ ೩ರವರೆಗಿನ (೩ನ್ನು ಬಿಟ್ಟು) ಅಂಶಗಳು, xs[:2] ಮೊದಲ ಎರಡು, xs[-2:] ಕೊನೆಯ ಎರಡು, ಮತ್ತು ಮೂರನೇ ಬಾಗ ಹೆಜ್ಜೆ: xs[::2] ಒಂದು ಬಿಟ್ಟು ಒಂದು ಅಂಶ, xs[::-1] ಪಟ್ಟಿ ಹಿಂದಿನಿಂದ. ಮಿತಿ ಮೀರಿದ ಸ್ತಾನಗಳನ್ನು ಕೊನೆಗಳಿಗೆ ತರಲಾಗುತ್ತದೆ, ಹಾಗಾಗಿ ಅದಕ್ಕಾಗಿ ತುಂಡು ಎಂದಿಗೂ ತಪ್ಪಾಗುವುದಿಲ್ಲ. "Chapter 4"[:7] ಎಂದರೆ "Chapter".',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formulas: functions are values, as in OCaml. Name one with let (let double(x) = x * 2), pass it to another function, keep it in a list, return it from if or from another function, or call it wherever it stands; built-ins such as abs can be passed by name too. let rec lets a function call itself, or several call each other. A function given fewer values than it takes waits for the rest, so add(1)(2) is add(1, 2) and map(xs, add(10)) works. The reference writes every built-in\'s type the OCaml way (map : \'a list -> (\'a -> \'b) -> \'b list), and the step limit is now 100,000 so recursion has room.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: OCaml ನಲ್ಲಿರುವಂತೆ ಕಾರ್ಯಗಳೂ ಬೆಲೆಗಳು. let ಇಂದ ಕಾರ್ಯಕ್ಕೆ ಹೆಸರಿಡಿ (let double(x) = x * 2), ಬೇರೆ ಕಾರ್ಯಕ್ಕೆ ಕೊಡಿ, ಪಟ್ಟಿಯಲ್ಲಿಡಿ, if ಅಥವಾ ಬೇರೆ ಕಾರ್ಯದಿಂದ ಉತ್ತರವಾಗಿ ಕೊಡಿ, ಅಥವಾ ಎಲ್ಲಿದ್ದರೂ ಕರೆಯಿರಿ; abs ನಂತಹ ಒಳಗೇ ಇರುವ ಕಾರ್ಯಗಳನ್ನೂ ಹೆಸರಿನಿಂದಲೇ ಕೊಡಬಹುದು. let rec ಇಂದ ಕಾರ್ಯವು ತನ್ನನ್ನೇ ಕರೆಯಬಹುದು, ಅಥವಾ ಹಲವು ಕಾರ್ಯಗಳು ಒಂದನ್ನೊಂದು ಕರೆಯಬಹುದು. ಬೇಕಾದುದಕ್ಕಿಂತ ಕಡಿಮೆ ಬೆಲೆಗಳನ್ನು ಕೊಟ್ಟರೆ ಕಾರ್ಯವು ಉಳಿದವಕ್ಕಾಗಿ ಕಾಯುತ್ತದೆ, ಹಾಗಾಗಿ add(1)(2) ಎಂದರೆ add(1, 2), ಮತ್ತು map(xs, add(10)) ನಡೆಯುತ್ತದೆ. ಕೈಪಿಡಿಯು ಪ್ರತಿಯೊಂದು ಕಾರ್ಯದ ಬಗೆಯನ್ನು OCaml ನಂತೆ ಬರೆಯುತ್ತದೆ (map : \'a list -> (\'a -> \'b) -> \'b list), ಮತ್ತು ತನ್ನನ್ನೇ ಕರೆಯುವ ಕಾರ್ಯಗಳಿಗೆ ಜಾಗವಿರಲೆಂದು ಹಂತಗಳ ಮಿತಿ ಈಗ ೧,೦೦,೦೦೦.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes formula editor: fixed a crash ("Something went wrong", React error 185) that could happen while typing a formula. Making room for the box\'s scrollbars could make a scrollbar appear or disappear, which asked for more room, round and round. The sizes are now set on the box directly, at most once a frame.',
        kn: 'ಟಿಪ್ಪಣಿ ಸೂತ್ರ ಬರೆಯುವ ಪೆಟ್ಟಿಗೆ: ಸೂತ್ರ ಬರೆಯುವಾಗ ಆಗಬಹುದಾಗಿದ್ದ ಕುಸಿತವನ್ನು ("Something went wrong", React ತಪ್ಪು ೧೮೫) ಸರಿಪಡಿಸಲಾಗಿದೆ. ಪೆಟ್ಟಿಗೆಯ ಸರಿಸುಪಟ್ಟಿಗಳಿಗೆ ಜಾಗ ಮಾಡುವಾಗ ಸರಿಸುಪಟ್ಟಿ ಕಾಣಿಸುತ್ತಿತ್ತು ಅಥವಾ ಮರೆಯಾಗುತ್ತಿತ್ತು, ಅದು ಮತ್ತೆ ಜಾಗ ಕೇಳುತ್ತಿತ್ತು, ಹೀಗೆ ಸುತ್ತುತ್ತಲೇ ಇತ್ತು. ಈಗ ಅಳತೆಗಳನ್ನು ನೇರವಾಗಿ ಪೆಟ್ಟಿಗೆಯ ಮೇಲೆ, ಒಂದು ಚೌಕಟ್ಟಿಗೆ ಒಮ್ಮೆ ಮಾತ್ರ, ಹಾಕಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-12',
        area: 'notes',
        en: 'Notes tables: a cell keeps its inner margin while you type. Typing to the end of a long cell used to slide its text against the left edge, and it stayed there. Long text now wraps onto more lines and the row grows to fit, and Shift+Enter starts a new line in a cell (Enter alone still does nothing). Line breaks in cells carry over to Markdown exports. Arrow keys move between cells: left and right once the caret reaches the start or end of the text, up and down once it is on the first or last line.',
        kn: 'ಟಿಪ್ಪಣಿ ಕೋಶ್ಟಕಗಳು: ಬರೆಯುವಾಗ ಚೌಕದ ಒಳಗಿನ ಅಂಚು ಉಳಿಯುತ್ತದೆ. ಉದ್ದದ ಚೌಕದ ಕೊನೆಯವರೆಗೆ ಬರೆದಾಗ ಅದರ ಬರಹ ಎಡ ಅಂಚಿಗೆ ಸರಿದು ಅಲ್ಲೇ ಉಳಿಯುತ್ತಿತ್ತು. ಈಗ ಉದ್ದದ ಬರಹ ಮುಂದಿನ ಸಾಲುಗಳಿಗೆ ಇಳಿಯುತ್ತದೆ ಮತ್ತು ಸಾಲು ಅದಕ್ಕೆ ತಕ್ಕಂತೆ ಬೆಳೆಯುತ್ತದೆ, ಮತ್ತು Shift+Enter ಚೌಕದಲ್ಲಿ ಹೊಸ ಸಾಲನ್ನು ತೆರೆಯುತ್ತದೆ (Enter ಒಂದೇ ಏನನ್ನೂ ಮಾಡುವುದಿಲ್ಲ). ಚೌಕಗಳಲ್ಲಿನ ಹೊಸ ಸಾಲುಗಳು ಹೊರತೆಗೆದ Markdown ಕಡತಗಳಲ್ಲೂ ಉಳಿಯುತ್ತವೆ. ಬಾಣದ ಗುಂಡಿಗಳು ಚೌಕದಿಂದ ಚೌಕಕ್ಕೆ ಸರಿಸುತ್ತವೆ: ಬರಹದ ಮೊದಲು ಅಥವಾ ಕೊನೆ ತಲುಪಿದಾಗ ಎಡ ಬಲ, ಮೊದಲ ಅಥವಾ ಕೊನೆಯ ಸಾಲಿನಲ್ಲಿದ್ದಾಗ ಮೇಲೆ ಕೆಳಗೆ.',
    },
    // 2026-12-11
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: decimals work wherever a number does. A progress bar keeps one decimal place and shows it (39.2%), from a link or typed in. A rating keeps one decimal place and shows a part-filled star (3.5 is three and a half stars). A counter can step by a decimal such as 0.1, and shows at least two decimal places without float noise (0.1 + 0.2 shows 0.3). In formulas, random_int takes decimal bounds, brought in to the nearest whole number inside the range, and date(year, month, day) drops decimals instead of failing.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಸಂಕ್ಯೆ ನಡೆಯುವಲ್ಲೆಲ್ಲ ದಶಮಾಂಶಗಳೂ ನಡೆಯುತ್ತವೆ. ಮುನ್ನಡೆಯ ಪಟ್ಟಿ ಒಂದು ದಶಮಾಂಶ ಸ್ತಾನವನ್ನು ಉಳಿಸಿ ತೋರಿಸುತ್ತದೆ (೩೯.೨%), ಕೊಂಡಿಯಿಂದ ಬಂದರೂ ಬರೆದರೂ. ಅಂಕ ಒಂದು ದಶಮಾಂಶ ಸ್ತಾನವನ್ನು ಉಳಿಸಿ ಬಾಗ ತುಂಬಿದ ನಕ್ಶತ್ರವನ್ನು ತೋರಿಸುತ್ತದೆ (೩.೫ ಎಂದರೆ ಮೂರೂವರೆ ನಕ್ಶತ್ರ). ಎಣಿಕೆ ೦.೧ ನಂತಹ ದಶಮಾಂಶದ ಹೆಜ್ಜೆಯಲ್ಲಿ ಸರಿಯಬಹುದು, ಮತ್ತು ಲೆಕ್ಕದ ಸಣ್ಣ ತಪ್ಪುಗಳಿಲ್ಲದೆ ತೋರಿಸುತ್ತದೆ (೦.೧ + ೦.೨ ಎಂದರೆ ೦.೩). ಸೂತ್ರಗಳಲ್ಲಿ random_int ದಶಮಾಂಶದ ಮಿತಿಗಳನ್ನು ಪಡೆದು ಅವುಗಳ ಒಳಗಿನ ಹತ್ತಿರದ ಪೂರ್ಣ ಸಂಕ್ಯೆಗೆ ತರುತ್ತದೆ, ಮತ್ತು date(year, month, day) ತಪ್ಪು ತೋರಿಸುವ ಬದಲು ದಶಮಾಂಶಗಳನ್ನು ಬಿಡುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes formulas: more widgets take part. A text widget, heading, quote, callout and code block give their text and can take it from a link. A list gives its items and can be filled by a link. A checklist gives its items, done_items and left_items as lists of text, and can be filled by a link: ticks stay with an item\'s text, so ticking still works. A picker\'s options can come from a link, and Pick chooses among them. Linked fields show the computed value and can\'t be typed in. Formulas can now take an item by position: [10, 20, 30][0] is 10 and [-1] is the last. New seeded random functions: random(seed), random_int(min, max, seed), pick(list, seed) and shuffle(list, seed). The same seed always gives the same result, so a value stays put on the dashboard and in the PDF; a counter as the seed makes a roll button, and today() gives one value a day.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಇನ್ನಶ್ಟು ತುಣುಕುಗಳು ಸೇರುತ್ತವೆ. ಬರಹ, ತಲೆಬರಹ, ಉಲ್ಲೇಖ, ಸೂಚನಾ ಪೆಟ್ಟಿಗೆ ಮತ್ತು ಸಂಕೇತದ ತುಣುಕು ತಮ್ಮ ಬರಹವನ್ನು ಕೊಡುತ್ತವೆ ಮತ್ತು ಕೊಂಡಿಯಿಂದ ಪಡೆಯಬಹುದು. ಪಟ್ಟಿ ತನ್ನ ಅಂಶಗಳನ್ನು ಕೊಡುತ್ತದೆ ಮತ್ತು ಕೊಂಡಿಯಿಂದ ತುಂಬಬಹುದು. ಪರಿಶೀಲನಾ ಪಟ್ಟಿ items, done_items ಮತ್ತು left_items ಅನ್ನು ಬರಹದ ಪಟ್ಟಿಗಳಾಗಿ ಕೊಡುತ್ತದೆ ಮತ್ತು ಕೊಂಡಿಯಿಂದ ತುಂಬಬಹುದು: ಗುರುತು ಅಂಶದ ಬರಹದೊಡನೆ ಉಳಿಯುತ್ತದೆ, ಹಾಗಾಗಿ ಗುರುತು ಹಾಕುವುದು ನಡೆಯುತ್ತದೆ. ಚೀಟಿ ಎತ್ತುವಿಕೆಯ ಆಯ್ಕೆಗಳು ಕೊಂಡಿಯಿಂದ ಬರಬಹುದು, ಮತ್ತು ಎತ್ತುವುದು ಅವುಗಳಲ್ಲೇ ಆರಿಸುತ್ತದೆ. ಕೊಂಡಿ ಹಾಕಿದ ಬಾಗಗಳು ಲೆಕ್ಕದ ಬೆಲೆಯನ್ನು ತೋರಿಸುತ್ತವೆ, ಅವುಗಳಲ್ಲಿ ಬರೆಯಲು ಆಗುವುದಿಲ್ಲ. ಸೂತ್ರಗಳು ಈಗ ಸ್ತಾನದಿಂದ ಅಂಶವನ್ನು ಪಡೆಯಬಹುದು: [10, 20, 30][0] ಎಂದರೆ ೧೦, [-1] ಎಂದರೆ ಕೊನೆಯದು. ಬೀಜದ ಬೆಲೆಯಿಂದ ಆರಿಸುವ ಹೊಸ ಕಾರ್ಯಗಳು: random(seed), random_int(min, max, seed), pick(list, seed) ಮತ್ತು shuffle(list, seed). ಅದೇ ಬೀಜ ಯಾವಾಗಲೂ ಅದೇ ಉತ್ತರ ಕೊಡುತ್ತದೆ, ಹಾಗಾಗಿ ಬೆಲೆ ಹಲಗೆಯಲ್ಲೂ ಪಿಡಿಎಫ್‌ನಲ್ಲೂ ಬದಲಾಗುವುದಿಲ್ಲ; ಎಣಿಕೆಯನ್ನು ಬೀಜವಾಗಿ ಬಳಸಿದರೆ ಉರುಳಿಸುವ ಗುಂಡಿಯಾಗುತ್ತದೆ, today() ದಿನಕ್ಕೊಂದು ಬೆಲೆ ಕೊಡುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes link editor: a long formula no longer spills past the box. The line numbers used to stretch the box to every line while the text stopped at eight, so the extra lines showed below the text and under its scrollbar. The box now keeps to its eight lines, the line numbers scroll with the text, and the last line stays clear of the scrollbar.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಕೊಂಡಿ ತಿದ್ದುವ ಪೆಟ್ಟಿಗೆ: ಉದ್ದದ ಸೂತ್ರ ಇನ್ನು ಪೆಟ್ಟಿಗೆಯಿಂದ ಹೊರಗೆ ಚೆಲ್ಲುವುದಿಲ್ಲ. ಸಾಲುಗಳ ಎಣಿಕೆ ಪೆಟ್ಟಿಗೆಯನ್ನು ಎಲ್ಲ ಸಾಲುಗಳಿಗೂ ಎಳೆಯುತ್ತಿತ್ತು, ಬರಹ ಎಂಟು ಸಾಲಿಗೆ ನಿಲ್ಲುತ್ತಿತ್ತು, ಹಾಗಾಗಿ ಉಳಿದ ಸಾಲುಗಳು ಬರಹದ ಕೆಳಗೆ, ಅದರ ಸರಿಸುವ ಪಟ್ಟಿಯ ಅಡಿಯಲ್ಲಿ ಕಾಣುತ್ತಿದ್ದವು. ಈಗ ಪೆಟ್ಟಿಗೆ ಎಂಟು ಸಾಲಿಗೇ ನಿಲ್ಲುತ್ತದೆ, ಸಾಲುಗಳ ಎಣಿಕೆ ಬರಹದೊಡನೆ ಸರಿಯುತ್ತದೆ, ಮತ್ತು ಕೊನೆಯ ಸಾಲು ಸರಿಸುವ ಪಟ್ಟಿಯಿಂದ ಮುಚ್ಚಿಹೋಗುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes tables: everything a table gives formulas is now text, numbers included, so its values are always of one type. A column is a list of its cells\' text from top to bottom (empty cells left out), and a cell such as {Hours}.B3 is its text. A column of names can now label a chart or be joined into text. To calculate, say so: number() reads one cell, and the new numbers() reads a column, leaving out cells that aren\'t numbers: sum(numbers({Hours}.Hours)). Existing formulas that added up a column or a cell directly now show a type mismatch until numbers() or number() is added. Text such as "about 3" is no longer read as the number 3.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಕೋಶ್ಟಕಗಳು: ಕೋಶ್ಟಕವು ಸೂತ್ರಗಳಿಗೆ ಕೊಡುವುದೆಲ್ಲ ಈಗ ಬರಹ, ಸಂಕ್ಯೆಗಳೂ ಸೇರಿ, ಹಾಗಾಗಿ ಅದರ ಬೆಲೆಗಳು ಯಾವಾಗಲೂ ಒಂದೇ ಬಗೆಯವು. ಲಂಬಸಾಲು ಮೇಲಿನಿಂದ ಕೆಳಗಿನವರೆಗೆ ಅದರ ಚೌಕಗಳ ಬರಹದ ಪಟ್ಟಿ (ಕಾಲಿ ಚೌಕಗಳು ಬಿಟ್ಟುಹೋಗುತ್ತವೆ), ಮತ್ತು {Hours}.B3 ನಂತಹ ಚೌಕ ಅದರ ಬರಹ. ಹೆಸರುಗಳ ಲಂಬಸಾಲನ್ನು ಈಗ ನಕ್ಶೆಯ ಹೆಸರುಗಳಿಗೆ ಬಳಸಬಹುದು ಅಥವಾ ಬರಹವಾಗಿ ಜೋಡಿಸಬಹುದು. ಲೆಕ್ಕ ಹಾಕಲು ಅದನ್ನು ಹೇಳಿ: number() ಒಂದು ಚೌಕವನ್ನು ಓದುತ್ತದೆ, ಹೊಸ numbers() ಲಂಬಸಾಲನ್ನು ಓದಿ ಸಂಕ್ಯೆಯಲ್ಲದ ಚೌಕಗಳನ್ನು ಬಿಡುತ್ತದೆ: sum(numbers({Hours}.Hours)). ಲಂಬಸಾಲನ್ನು ಅಥವಾ ಚೌಕವನ್ನು ನೇರವಾಗಿ ಕೂಡಿಸುತ್ತಿದ್ದ ಹಳೆಯ ಸೂತ್ರಗಳು numbers() ಅಥವಾ number() ಸೇರಿಸುವವರೆಗೆ ಬಗೆ ಹೊಂದುತ್ತಿಲ್ಲ ಎಂದು ತೋರಿಸುತ್ತವೆ. "about 3" ನಂತಹ ಬರಹವನ್ನು ಇನ್ನು ೩ ಎಂದು ಓದುವುದಿಲ್ಲ.'
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes tables: a header cell can now be linked too. Select it and press the table\'s link button. A formula that gives text or a number sets the heading, and the column is then read by that name. A formula that gives a list fills the column under it, one item per row: the heading stays as typed and can still be edited, the filled cells can\'t be typed in, and a cell with its own link keeps it. The link editor\'s field tabs now scroll when a table has many linked cells, so the field\'s type stays in view.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಕೋಶ್ಟಕಗಳು: ಈಗ ತಲೆಸಾಲಿನ ಚೌಕಕ್ಕೂ ಕೊಂಡಿ ಹಾಕಬಹುದು. ಅದನ್ನು ಆರಿಸಿ ಕೋಶ್ಟಕದ ಕೊಂಡಿ ಗುಂಡಿಯನ್ನು ಒತ್ತಿ. ಸೂತ್ರವು ಬರಹ ಅಥವಾ ಸಂಕ್ಯೆಯನ್ನು ಕೊಟ್ಟರೆ ಅದೇ ತಲೆಬರಹವಾಗುತ್ತದೆ, ಆಮೇಲೆ ಲಂಬಸಾಲನ್ನು ಆ ಹೆಸರಿನಿಂದ ಓದಲಾಗುತ್ತದೆ. ಸೂತ್ರವು ಪಟ್ಟಿಯನ್ನು ಕೊಟ್ಟರೆ ಅದರ ಕೆಳಗಿನ ಲಂಬಸಾಲು ತುಂಬುತ್ತದೆ, ಒಂದು ಸಾಲಿಗೆ ಒಂದರಂತೆ: ತಲೆಬರಹ ಬರೆದಂತೆಯೇ ಉಳಿಯುತ್ತದೆ, ಅದನ್ನು ತಿದ್ದಬಹುದು; ತುಂಬಿದ ಚೌಕಗಳಲ್ಲಿ ಬರೆಯಲು ಆಗುವುದಿಲ್ಲ; ತನ್ನದೇ ಕೊಂಡಿಯಿರುವ ಚೌಕ ಅದನ್ನೇ ಉಳಿಸಿಕೊಳ್ಳುತ್ತದೆ. ಕೋಶ್ಟಕದಲ್ಲಿ ಹಲವು ಕೊಂಡಿ ಹಾಕಿದ ಚೌಕಗಳಿದ್ದಾಗ ಕೊಂಡಿ ತಿದ್ದುವ ಪೆಟ್ಟಿಗೆಯ ಬಾಗಗಳ ಹಾಳೆಗಳು ಈಗ ಪಕ್ಕಕ್ಕೆ ಸರಿಯುತ್ತವೆ, ಹಾಗಾಗಿ ಬಾಗದ ಬಗೆ ಕಾಣುತ್ತಲೇ ಇರುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: every widget that changes with the time now keeps up on its own. On the dashboard\'s pinned note, world clocks and the habit tracker\'s today mark update even when the note has no countdown or linked values. In the editor, the preview of a formula being written updates every second too.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಹೊತ್ತಿನೊಂದಿಗೆ ಬದಲಾಗುವ ಎಲ್ಲಾ ತುಣುಕುಗಳೂ ಈಗ ತಾವಾಗಿಯೇ ಬದಲಾಗುತ್ತವೆ. ಹಲಗೆಯ ಸಿಕ್ಕಿಸಿದ ಟಿಪ್ಪಣಿಯಲ್ಲಿ ಹಿನ್ನೆಣಿಕೆ ಅಥವಾ ಸೂತ್ರಗಳು ಇಲ್ಲದಿದ್ದರೂ ಜಗದ ಗಡಿಯಾರಗಳು ಮತ್ತು ಅಬ್ಯಾಸದ ತುಣುಕಿನ ಇಂದಿನ ಗುರುತು ಬದಲಾಗುತ್ತವೆ. ತಿದ್ದುವ ಪುಟದಲ್ಲಿ, ಬರೆಯುತ್ತಿರುವ ಸೂತ್ರದ ಮುನ್ನೋಟವೂ ಪ್ರತಿ ಸೆಕೆಂಡಿಗೂ ಬದಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'dashboard',
        en: 'Notes: the dashboard\'s pinned note now works out linked values again every second, as the editor does. An image, number or label whose formula reads a countdown or clock changes as time passes instead of keeping the value it had when the dashboard opened.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಹಲಗೆಯ ಸಿಕ್ಕಿಸಿದ ಟಿಪ್ಪಣಿ ಈಗ ತಿದ್ದುವ ಪುಟದಂತೆಯೇ ಪ್ರತಿ ಸೆಕೆಂಡಿಗೂ ಸೂತ್ರಗಳ ಬೆಲೆಗಳನ್ನು ಮತ್ತೆ ಲೆಕ್ಕ ಹಾಕುತ್ತದೆ. ಹಿನ್ನೆಣಿಕೆ ಅಥವಾ ಗಡಿಯಾರವನ್ನು ಓದುವ ಸೂತ್ರದಿಂದ ಬರುವ ಚಿತ್ರ, ಸಂಕ್ಯೆ ಅಥವಾ ಹೆಸರು, ಹಲಗೆ ತೆರೆದಾಗ ಇದ್ದ ಬೆಲೆಯಲ್ಲೇ ನಿಲ್ಲದೆ, ಹೊತ್ತು ಸರಿದಂತೆ ಬದಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes expressions have a % operator for the remainder after dividing: 17 % 5 gives 2, and -1 % 7 gives 6 (the remainder takes the divisor\'s sign). It binds like * and /. It replaces the mod function, which is gone.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳಲ್ಲಿ ಬಾಗಿಸಿದ ಮೇಲೆ ಉಳಿಯುವ ಶೇಶಕ್ಕೆ % ಬಂದಿದೆ: 17 % 5 ಕೊಡುವುದು 2, -1 % 7 ಕೊಡುವುದು 6 (ಶೇಶವು ಬಾಗಿಸುವ ಸಂಕ್ಯೆಯ ಕೂಡು-ಕಳೆ ಗುರುತನ್ನೇ ಪಡೆಯುತ್ತದೆ). * ಮತ್ತು / ಗಳಂತೆಯೇ ಇದನ್ನೂ ಮೊದಲು ಲೆಕ್ಕ ಹಾಕಲಾಗುತ್ತದೆ. ಇದು mod ಕಾರ್ಯದ ಬದಲು ಬಂದಿದೆ; mod ಈಗ ಇಲ್ಲ.',
    },
    {
        date: '2026-12-11',
        area: 'mcp',
        en: 'The MCP approval page\'s Kannada is rewritten in the site\'s own words, with no English loanwords. A wrong password or secret key now shows its message in the reader\'s language too.',
        kn: 'MCP ಒಪ್ಪಿಗೆ ಪುಟದ ಕನ್ನಡವನ್ನು ಆಂಗ್ಲ ಪದಗಳಿಲ್ಲದೆ ಜಾಲತಾಣದ ಸ್ವಂತ ಪದಗಳಲ್ಲಿ ಮತ್ತೆ ಬರೆಯಲಾಗಿದೆ. ಗುಪ್ತಪದ ಅಥವಾ ಗುಟ್ಟಿನ ಕೀಲಿ ತಪ್ಪಾದರೆ, ಅದರ ಸೂಚನೆಯೂ ಈಗ ಓದುವವರ ನುಡಿಯಲ್ಲೇ ಕಾಣುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'mcp',
        en: 'The page that approves an MCP connection (/api/mcp/authorize) now looks like the rest of the site: the site\'s colours and fonts in both light and dark mode. The app\'s name and the values in the link now show only as plain text, so a crafted link can no longer run its own code on that page.',
        kn: 'MCP ಜೋಡಣೆಯನ್ನು ಒಪ್ಪುವ ಪುಟ (/api/mcp/authorize) ಈಗ ಜಾಲತಾಣದ ಉಳಿದ ಪುಟಗಳಂತೆಯೇ ಕಾಣುತ್ತದೆ: ಬೆಳಕು ಮತ್ತು ಕತ್ತಲೆ ಎರಡರಲ್ಲೂ ತಾಣದ ಬಣ್ಣಗಳು ಮತ್ತು ಅಕ್ಶರಗಳು. ತಂತ್ರಾಂಶದ ಹೆಸರು ಮತ್ತು ಕೊಂಡಿಯಲ್ಲಿ ಬರುವ ಬೆಲೆಗಳು ಈಗ ಬರಿಯ ಬರಹವಾಗಿ ಮಾತ್ರ ಕಾಣುತ್ತವೆ, ಹಾಗಾಗಿ ಕೆಟ್ಟ ಕೊಂಡಿಯೊಂದು ಆ ಪುಟದಲ್ಲಿ ತನ್ನದೇ ಸಂಕೇತವನ್ನು ನಡೆಸಲು ಆಗುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes expressions: minutes and seconds where widgets keep time: a countdown\'s minutes and seconds left (they update every second), a voice memo\'s length in seconds and minutes, and the hour and minute now on each world clock. A link\'s text and address and an image\'s address and caption can now come from expressions, and expressions can read them.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಸಮಯ ಇಡುವ ತುಣುಕುಗಳಲ್ಲಿ ನಿಮಿಶ ಮತ್ತು ಸೆಕೆಂಡುಗಳು: ಹಿನ್ನೆಣಿಕೆಯಲ್ಲಿ ಉಳಿದ ನಿಮಿಶ ಮತ್ತು ಸೆಕೆಂಡುಗಳು (ಪ್ರತಿ ಸೆಕೆಂಡಿಗೂ ಬದಲಾಗುತ್ತವೆ), ದನಿ ಟಿಪ್ಪಣಿಯ ಉದ್ದ ಸೆಕೆಂಡು ಮತ್ತು ನಿಮಿಶಗಳಲ್ಲಿ, ಮತ್ತು ಪ್ರತಿ ಜಗದ ಗಡಿಯಾರದಲ್ಲಿ ಈಗಿನ ಗಂಟೆ ಮತ್ತು ನಿಮಿಶ. ಕೊಂಡಿಯ ಬರಹ ಮತ್ತು ವಿಳಾಸ, ಚಿತ್ರದ ವಿಳಾಸ ಮತ್ತು ಅಡಿಬರಹ ಈಗ ಸೂತ್ರಗಳಿಂದ ಬರಬಹುದು, ಮತ್ತು ಸೂತ್ರಗಳು ಅವನ್ನು ಓದಬಹುದು.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes charts: redrawn to match the other widgets: theme colours in light and dark mode, readable at any widget size, and the data form opens from the ✎ button (or a double-click) instead of always showing. New sideways bar and area charts; up to 24 values; negative values; a tidy scale; a dashed target line; a pie with its total and a legend; total and average under the chart; each value shows on hover. Labels and the target take expressions too, and expressions read {Chart}.labels, .total and .target. Markdown and PDF exports draw the same chart.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ನಕ್ಶೆಗಳು: ಉಳಿದ ತುಣುಕುಗಳಂತೆ ಕಾಣುವಂತೆ ಹೊಸದಾಗಿ ಬಿಡಿಸಲಾಗಿದೆ: ಬೆಳಕು ಮತ್ತು ಕತ್ತಲೆ ಎರಡರಲ್ಲೂ ತಾಣದ ಬಣ್ಣಗಳು, ತುಣುಕು ಯಾವ ಗಾತ್ರದಲ್ಲಿದ್ದರೂ ಓದಲು ಆಗುವ ಬರಹ, ಮತ್ತು ಬೆಲೆಗಳ ನಮೂನೆ ಯಾವಾಗಲೂ ಕಾಣುವ ಬದಲು ✎ ಗುಂಡಿಯಿಂದ (ಅಥವಾ ಎರಡು ಸಲ ಒತ್ತಿದರೆ) ತೆರೆಯುತ್ತದೆ. ಹೊಸದಾಗಿ ಅಡ್ಡ ಸ್ತಂಬ ಮತ್ತು ತುಂಬಿದ ಗೆರೆ ನಕ್ಶೆಗಳು; ೨೪ರ ವರೆಗೆ ಬೆಲೆಗಳು; ಕಳೆ ಬೆಲೆಗಳು; ಅಚ್ಚುಕಟ್ಟಾದ ಅಳತೆ; ಚುಕ್ಕಿ ಗೆರೆಯ ಗುರಿ; ಒಟ್ಟು ಮತ್ತು ಹೆಸರುಪಟ್ಟಿಯೊಂದಿಗೆ ವೃತ್ತ; ನಕ್ಶೆಯ ಕೆಳಗೆ ಒಟ್ಟು ಮತ್ತು ಸರಾಸರಿ; ಸ್ತಂಬ ಅಥವಾ ಚುಕ್ಕಿಯ ಮೇಲೆ ಸುಳಿದಾಡಿದರೆ ಅದರ ಬೆಲೆ ಕಾಣುತ್ತದೆ. ಹೆಸರುಗಳು ಮತ್ತು ಗುರಿಗೂ ಸೂತ್ರಗಳನ್ನು ಬಳಸಬಹುದು, ಮತ್ತು ಸೂತ್ರಗಳು {Chart}.labels, .total ಮತ್ತು .target ಅನ್ನು ಓದುತ್ತವೆ. ಹೊರತೆಗೆದ Markdown ಮತ್ತು PDF ಕಡತಗಳಲ್ಲೂ ಇದೇ ನಕ್ಶೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes tables: a linked cell keeps the table\'s normal background instead of a tint.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಕೋಶ್ಟಕಗಳು: ಕೊಂಡಿ ಹಾಕಿದ ಚೌಕಕ್ಕೆ ಈಗ ಬೇರೆ ಬಣ್ಣವಿಲ್ಲ; ಉಳಿದ ಚೌಕಗಳಂತೆಯೇ ಕಾಣುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes expressions: dates are days only, written YYYY-MM-DD. date() accepts only that form ("2026-12-25 09:00" or "25/12/2026" is an invalid value), now(), hour() and minute() are gone, and a countdown\'s date gives its day. A linked countdown counts down to that day\'s midnight.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ದಿನಾಂಕಗಳು ಈಗ ದಿನ ಮಾತ್ರ, YYYY-MM-DD ಎಂದು ಬರೆದವು. date() ಅದೇ ರೂಪವನ್ನು ಮಾತ್ರ ಒಪ್ಪುತ್ತದೆ ("2026-12-25 09:00" ಅಥವಾ "25/12/2026" ತಪ್ಪಾದ ಬೆಲೆ), now(), hour() ಮತ್ತು minute() ಇನ್ನಿಲ್ಲ, ಮತ್ತು ಹಿನ್ನೆಣಿಕೆಯ date ಅದರ ದಿನವನ್ನು ಕೊಡುತ್ತದೆ. ಕೊಂಡಿ ಹಾಕಿದ ಹಿನ್ನೆಣಿಕೆ ಆ ದಿನದ ನಡುರಾತ್ರಿಯವರೆಗೆ ಎಣಿಸುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes tables: every cell below the header row can be linked. Select a cell and press the table\'s link button; the cell then shows the computed value on a light tint and can\'t be typed in. Expressions read a cell by its address, like {Hours}.B2 (column B, row 2), and a column includes its linked cells. Removing rows or columns drops the links of the cells removed.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಕೋಶ್ಟಕಗಳು: ತಲೆಸಾಲಿನ ಕೆಳಗಿನ ಪ್ರತಿಯೊಂದು ಚೌಕಕ್ಕೂ ಕೊಂಡಿ ಹಾಕಬಹುದು. ಚೌಕವನ್ನು ಆರಿಸಿ ಕೋಶ್ಟಕದ ಕೊಂಡಿ ಗುಂಡಿಯನ್ನು ಒತ್ತಿ; ಆಗ ಚೌಕದಲ್ಲಿ ಲೆಕ್ಕ ಹಾಕಿದ ಬೆಲೆ ತಿಳಿ ಬಣ್ಣದ ಹಿನ್ನೆಲೆಯಲ್ಲಿ ಕಾಣುತ್ತದೆ, ಅದರಲ್ಲಿ ಬರೆಯಲು ಆಗುವುದಿಲ್ಲ. ಸೂತ್ರಗಳು ಚೌಕವನ್ನು ಅದರ ವಿಳಾಸದಿಂದ ಓದುತ್ತವೆ, ಉದಾಹರಣೆಗೆ {Hours}.B2 (B ಲಂಬಸಾಲು, ೨ನೇ ಸಾಲು); ಲಂಬಸಾಲಿನಲ್ಲಿ ಅದರ ಕೊಂಡಿ ಹಾಕಿದ ಚೌಕಗಳೂ ಸೇರುತ್ತವೆ. ಸಾಲುಗಳನ್ನು ಅಥವಾ ಲಂಬಸಾಲುಗಳನ್ನು ತೆಗೆದರೆ, ತೆಗೆದ ಚೌಕಗಳ ಕೊಂಡಿಗಳೂ ಹೋಗುತ್ತವೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes expressions: function names are snake_case: add_days, add_months, days_between, starts_with and ends_with (were adddays, addmonths, daysbetween, startswith, endswith). A test keeps new names snake_case.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಕಾರ್ಯಗಳ ಹೆಸರುಗಳು ಈಗ snake_case ನಲ್ಲಿವೆ: add_days, add_months, days_between, starts_with ಮತ್ತು ends_with (ಹಿಂದೆ adddays, addmonths, daysbetween, startswith, endswith). ಹೊಸ ಹೆಸರುಗಳೂ ಹೀಗೆಯೇ ಇರುವಂತೆ ಪರೀಕ್ಶೆಯೊಂದು ನೋಡಿಕೊಳ್ಳುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes expressions: a date type (today(), now(), date("2026-12-25") and year, month, day, weekday, hour, minute, add_days, add_months, days_between; dates compare with < and > and sort), and append for adding to a list. Widgets give dates: a countdown\'s and a date widget\'s date, a habit\'s ticked days and last day, and a timeline\'s milestone dates, next open milestone, and done and total counts. A date widget\'s date and a countdown\'s date can be linked.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ದಿನಾಂಕದ ಬಗೆ (today(), now(), date("2026-12-25") ಮತ್ತು year, month, day, weekday, hour, minute, add_days, add_months, days_between; ದಿನಾಂಕಗಳನ್ನು < ಮತ್ತು > ಇಂದ ಹೋಲಿಸಬಹುದು, ಕ್ರಮದಲ್ಲಿ ಜೋಡಿಸಬಹುದು), ಮತ್ತು ಪಟ್ಟಿಗೆ ಸೇರಿಸಲು append. ತುಣುಕುಗಳು ದಿನಾಂಕಗಳನ್ನು ಕೊಡುತ್ತವೆ: ಹಿನ್ನೆಣಿಕೆ ಮತ್ತು ದಿನಾಂಕ ತುಣುಕಿನ ದಿನಾಂಕ, ಅಬ್ಯಾಸದ ಗುರುತು ಹಾಕಿದ ದಿನಗಳು ಮತ್ತು ಕೊನೆಯ ದಿನ, ಕಾಲರೇಕೆಯ ಮೈಲಿಗಲ್ಲುಗಳ ದಿನಾಂಕಗಳು, ಮುಂದಿನ ಮುಗಿಯದ ಮೈಲಿಗಲ್ಲು, ಮುಗಿದವು ಮತ್ತು ಒಟ್ಟು ಎಣಿಕೆ. ದಿನಾಂಕ ತುಣುಕು ಮತ್ತು ಹಿನ್ನೆಣಿಕೆಯ ದಿನಾಂಕಕ್ಕೆ ಕೊಂಡಿ ಹಾಕಬಹುದು.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes widgets: a widget only shows a scrollbar when something in it is really cut off. A linked value\'s hidden hover tooltip no longer counts as content (it is now the browser\'s own tooltip), and an overflow of a pixel or two, such as a large number\'s glyphs, gets no scrollbar.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ತುಣುಕುಗಳು: ತುಣುಕಿನಲ್ಲಿ ಏನಾದರೂ ನಿಜವಾಗಿಯೂ ಕತ್ತರಿಸಿ ಹೋದಾಗ ಮಾತ್ರ ಸರಿಸುವ ಪಟ್ಟಿ ಕಾಣುತ್ತದೆ. ಕೊಂಡಿಯಾದ ಬೆಲೆಯ ಮೇಲೆ ಸುಳಿದಾಗ ಕಾಣುವ ಅಡಗಿದ ಸುಳಿವು ಇನ್ನು ಜಾಗ ಹಿಡಿಯುವುದಿಲ್ಲ (ಅದು ಈಗ ಜಾಲವೀಕ್ಶಕದ್ದೇ ಸುಳಿವು), ಮತ್ತು ದೊಡ್ಡ ಸಂಕ್ಯೆಯ ಅಕ್ಶರಗಳಂತೆ ಒಂದೆರಡು ಬಿಂದುಗಳಶ್ಟು ಹೊರಚಾಚಿದರೆ ಸರಿಸುವ ಪಟ್ಟಿ ಬರುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes expressions: 9 more text functions: trim, capitalize, split, replace, slice (for lists too), starts_with, ends_with, find and repeat. The link editor\'s header is tidied: the field tabs stay on one line, an untitled widget shows only its field (not its internal id), and the field and type always show in full.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ಬರಹಕ್ಕೆ ೯ ಹೊಸ ಕಾರ್ಯಗಳು: trim, capitalize, split, replace, slice (ಪಟ್ಟಿಗಳಿಗೂ), starts_with, ends_with, find ಮತ್ತು repeat. ಕೊಂಡಿ ಸಂಪಾದಕದ ಮೇಲ್ಬಾಗವನ್ನು ಅಚ್ಚುಕಟ್ಟು ಮಾಡಲಾಗಿದೆ: ಬಾಗಗಳು ಒಂದೇ ಸಾಲಿನಲ್ಲಿರುತ್ತವೆ, ತಲೆಬರಹವಿಲ್ಲದ ತುಣುಕಿಗೆ ಅದರ ಒಳಗಿನ ಗುರುತಿನ ಬದಲು ಬಾಗ ಮಾತ್ರ ಕಾಣುತ್ತದೆ, ಬಾಗ ಮತ್ತು ಬಗೆ ಯಾವಾಗಲೂ ಪೂರ್ತಿ ಕಾಣುತ್ತವೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: an ⓘ button at the right of the Options bar opens an expressions reference, laid out like the keyboard shortcuts dialog. It covers how to write an expression, the values each widget gives, the fields that can be linked, and every function with an example and its result, and has a search box.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಆಯ್ಕೆಗಳ ಸಾಲಿನ ಬಲಬದಿಯ ⓘ ಗುಂಡಿ ಸೂತ್ರಗಳ ಕೈಪಿಡಿಯನ್ನು ತೆರೆಯುತ್ತದೆ; ಇದು ಕೀಲಿಮಣೆಯ ಸುಲಬ ಕೀಲಿಗಳ ಪಟ್ಟಿಯಂತೆಯೇ ಕಾಣುತ್ತದೆ. ಸೂತ್ರ ಬರೆಯುವ ಬಗೆ, ಪ್ರತಿ ತುಣುಕು ಕೊಡುವ ಬೆಲೆಗಳು, ಕೊಂಡಿ ಹಾಕಬಹುದಾದ ಬಾಗಗಳು, ಮತ್ತು ಎಲ್ಲಾ ಕಾರ್ಯಗಳು ಉದಾಹರಣೆ ಹಾಗೂ ಉತ್ತರದೊಂದಿಗೆ ಇದರಲ್ಲಿವೆ; ಹುಡುಕುವ ಪೆಟ್ಟಿಗೆಯೂ ಇದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes links: one link button per widget instead of one per field. It sits under the colour dot, shows on hover and stays lit once anything is linked. When a widget has more than one linkable field (a status\'s state and its colour, say), the link editor\'s header switches between them, with a dot on the linked ones. Linked values no longer carry their own link icon; hovering one still shows its expression.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಕೊಂಡಿಗಳು: ಪ್ರತಿ ಬಾಗಕ್ಕೊಂದು ಬದಲು ಪ್ರತಿ ತುಣುಕಿಗೆ ಒಂದೇ ಕೊಂಡಿ ಗುಂಡಿ. ಅದು ಬಣ್ಣದ ಚುಕ್ಕೆಯ ಕೆಳಗಿದೆ, ಮೇಲೆ ಸುಳಿದಾಗ ಕಾಣುತ್ತದೆ, ಏನಾದರೂ ಕೊಂಡಿಯಾದ ಮೇಲೆ ಎದ್ದು ಕಾಣುತ್ತದೆ. ತುಣುಕಿನಲ್ಲಿ ಕೊಂಡಿ ಹಾಕಬಹುದಾದ ಬಾಗಗಳು ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚಿದ್ದರೆ (ಸ್ತಿತಿ ಮತ್ತು ಬಣ್ಣದಂತೆ), ಕೊಂಡಿ ಸಂಪಾದಕದ ಮೇಲ್ಬಾಗದಲ್ಲಿ ಅವುಗಳ ನಡುವೆ ಬದಲಿಸಬಹುದು; ಕೊಂಡಿಯಾದವುಗಳ ಮೇಲೆ ಚುಕ್ಕೆ ಇರುತ್ತದೆ. ಕೊಂಡಿಯಾದ ಬೆಲೆಗಳ ಪಕ್ಕ ಇನ್ನು ಬೇರೆ ಕೊಂಡಿ ಗುರುತು ಇಲ್ಲ; ಮೇಲೆ ಸುಳಿದಾಗ ಸೂತ್ರ ಕಾಣುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: the link editor starts one line tall and grows as you add lines, instead of always showing an empty, numbered second line.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಕೊಂಡಿ ಸಂಪಾದಕ ಈಗ ಒಂದೇ ಸಾಲಿನಿಂದ ಶುರುವಾಗುತ್ತದೆ, ಸಾಲುಗಳನ್ನು ಸೇರಿಸಿದಂತೆ ದೊಡ್ಡದಾಗುತ್ತದೆ; ಕಾಲಿ ಎರಡನೇ ಸಾಲು ಇನ್ನು ಕಾಣುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes tables: a click anywhere in a cell edits it, however tall the row, and the focus outline covers the whole cell instead of a strip in its middle. Clicking a cell\'s empty space no longer starts dragging the widget.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಕೋಶ್ಟಕಗಳು: ಸಾಲು ಎಶ್ಟೇ ಎತ್ತರವಿರಲಿ, ಚೌಕದ ಎಲ್ಲಿ ಒತ್ತಿದರೂ ಅದನ್ನು ತಿದ್ದಬಹುದು; ಗುರುತಿನ ಗೆರೆ ನಡುವಿನ ಪಟ್ಟಿಯಶ್ಟೇ ಅಲ್ಲ, ಇಡೀ ಚೌಕವನ್ನು ಸುತ್ತುತ್ತದೆ. ಚೌಕದ ಕಾಲಿ ಜಾಗವನ್ನು ಒತ್ತಿದಾಗ ತುಣುಕು ಇನ್ನು ಸರಿಯುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes expressions: 20 more built-in functions (floor, ceil, clamp, mod, pow, sqrt, median, sort, reverse, first, last, range, any, all, contains, join, upper, lower, text, number), with any and all taking a function like map and filter. More widgets offer values: a checklist\'s items left, a habit\'s total days, a countdown\'s hours, a rating\'s stars, a status\'s state, a chart\'s values, a picker\'s choice and options, and a flashcard deck\'s card count. A rating\'s stars can now be linked too.',
        kn: 'ಟಿಪ್ಪಣಿಗಳ ಸೂತ್ರಗಳು: ೨೦ ಹೊಸ ಒಳಗಿನ ಕಾರ್ಯಗಳು (floor, ceil, clamp, mod, pow, sqrt, median, sort, reverse, first, last, range, any, all, contains, join, upper, lower, text, number); any ಮತ್ತು all ಕೂಡ map, filter ಗಳಂತೆ ಕಾರ್ಯವನ್ನು ಪಡೆಯುತ್ತವೆ. ಇನ್ನಶ್ಟು ತುಣುಕುಗಳು ಬೆಲೆಗಳನ್ನು ಕೊಡುತ್ತವೆ: ಪರಿಶೀಲನಾ ಪಟ್ಟಿಯಲ್ಲಿ ಉಳಿದವು, ಅಬ್ಯಾಸದ ಒಟ್ಟು ದಿನಗಳು, ಹಿನ್ನೆಣಿಕೆಯ ಗಂಟೆಗಳು, ಅಂಕದ ನಕ್ಶತ್ರಗಳು, ಸ್ತಿತಿ, ನಕ್ಶೆಯ ಬೆಲೆಗಳು, ಚೀಟಿ ಎತ್ತುವಿಕೆಯ ಆಯ್ಕೆ ಮತ್ತು ಆಯ್ಕೆಗಳು, ಮತ್ತು ನೆನಪಿನ ಚೀಟಿಗಳ ಎಣಿಕೆ. ಅಂಕದ ನಕ್ಶತ್ರಗಳಿಗೂ ಈಗ ಕೊಂಡಿ ಹಾಕಬಹುದು.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: the link editor is now expression-only and works like a small code editor. Its header shows the field as {Widget}.field : type; the box has line numbers, scrolls sideways instead of wrapping, and marks the line with an error; the result reads like a console (→ 10.6 number, or ✕ 2:24 with the problem); a status or colour lists its allowed values as a union; Ctrl+Enter links, and the footer shows the keys. The Simple tab is gone. Link icons are tidied on every widget: the counter\'s sits beside or under the number instead of on its corner, and the colour dot\'s is centred under the dot.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಕೊಂಡಿ ಸಂಪಾದಕದಲ್ಲಿ ಈಗ ಸೂತ್ರ ಮಾತ್ರ, ಮತ್ತು ಅದು ಸಣ್ಣ ಕೋಡ್ ಸಂಪಾದಕದಂತೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ. ಮೇಲ್ಬಾಗದಲ್ಲಿ ತುಣುಕಿನ ಹೆಸರು, ಬಾಗ ಮತ್ತು ಬಗೆ ಕಾಣುತ್ತವೆ; ಪೆಟ್ಟಿಗೆಯಲ್ಲಿ ಸಾಲುಗಳ ಸಂಕ್ಯೆಗಳಿವೆ, ತಪ್ಪಿರುವ ಸಾಲು ಗುರುತಾಗುತ್ತದೆ; ಉತ್ತರವು ಬೆಲೆ ಮತ್ತು ಅದರ ಬಗೆಯೊಂದಿಗೆ, ತಪ್ಪಾದರೆ ಸಾಲು:ಸ್ತಾನದೊಂದಿಗೆ ಕಾಣುತ್ತದೆ; ಸ್ತಿತಿ ಅಥವಾ ಬಣ್ಣಕ್ಕೆ ಸರಿಯಾದ ಬೆಲೆಗಳ ಪಟ್ಟಿ ಇದೆ; Ctrl+Enter ಕೊಂಡಿ ಹಾಕುತ್ತದೆ, ಕೆಳಗೆ ಕೀಲಿಗಳ ನೆರವು ಕಾಣುತ್ತದೆ. ಸರಳ ಬಾಗವನ್ನು ತೆಗೆಯಲಾಗಿದೆ. ಎಲ್ಲಾ ತುಣುಕುಗಳಲ್ಲಿ ಕೊಂಡಿಯ ಗುರುತುಗಳನ್ನು ಸರಿಯಾಗಿ ಜೋಡಿಸಲಾಗಿದೆ: ಎಣಿಕೆಯದು ಸಂಕ್ಯೆಯ ಪಕ್ಕ ಅಥವಾ ಕೆಳಗೆ, ಬಣ್ಣದ ಚುಕ್ಕೆಯದು ಚುಕ್ಕೆಯ ಕೆಳಗೆ ನಡುವಿನಲ್ಲಿ ಇದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: the add-widget menu is one flat list again, under a Widgets label that matches the Text styling and Options rows below it. The Most used row and the collapsible groups are gone.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ತುಣುಕು ಸೇರಿಸುವ ಪಟ್ಟಿ ಮತ್ತೆ ಒಂದೇ ಸಾಲಿನ ಪಟ್ಟಿಯಾಗಿದೆ; ಕೆಳಗಿನ ಬರಹದ ಬಗೆ ಮತ್ತು ಆಯ್ಕೆಗಳ ಸಾಲುಗಳಂತೆಯೇ ಅದಕ್ಕೆ ತುಣುಕುಗಳು ಎಂಬ ತಲೆಬರಹವಿದೆ. ಹೆಚ್ಚು ಬಳಸಿದವುಗಳ ಸಾಲು ಮತ್ತು ಮಡಚುವ ಗುಂಪುಗಳನ್ನು ತೆಗೆಯಲಾಗಿದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'dashboard',
        en: 'Dashboard: the reminders card no longer has a separate Manage button; its section titles still open the reminder settings.',
        kn: 'ಮುಕಪುಟ: ನೆನಪೋಲೆಗಳ ಕಾರ್ಡಿನಲ್ಲಿ ಬೇರೆಯಾದ ನಿರ್ವಹಿಸಿ ಗುಂಡಿ ಇನ್ನಿಲ್ಲ; ಅದರ ಬಾಗಗಳ ತಲೆಬರಹಗಳು ಈಗಲೂ ನೆನಪೋಲೆಗಳ ಅಳವಡಿಕೆಗಳನ್ನು ತೆರೆಯುತ್ತವೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: linked-field expressions are now guaranteed to finish. A function (x => …) can only be written directly inside map, filter or reduce, and only built-in functions can be called; anything else shows "Functions can only be used inside map, filter or reduce" or "Only built-in functions can be called". doc/expressions.md explains why under Limits.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಕೊಂಡಿಯ ಸೂತ್ರಗಳು ಈಗ ಕಂಡಿತ ಮುಗಿಯುತ್ತವೆ. ಕಾರ್ಯವನ್ನು (x => …) map, filter ಅಥವಾ reduce ಒಳಗೆ ನೇರವಾಗಿ ಮಾತ್ರ ಬರೆಯಬಹುದು, ಮತ್ತು ಒಳಗೇ ಇರುವ ಕಾರ್ಯಗಳನ್ನು ಮಾತ್ರ ಕರೆಯಬಹುದು; ಬೇರೆಲ್ಲಾದರೂ ಬಳಸಿದರೆ ಅದನ್ನು ತಿಳಿಸುವ ತಪ್ಪು ಕಾಣುತ್ತದೆ. ಏಕೆ ಎಂಬುದನ್ನು doc/expressions.md ನ Limits ಬಾಗ ವಿವರಿಸುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: widgets can now take a value from other widgets in the same note. Hover over a progress bar\'s percentage, a counter, a chart\'s values, a status, or any widget\'s colour dot and a small link icon appears: pick a source in the Simple tab (for example a checklist\'s percent done, or "red when the exam is under 3 days away"), or write an expression with if, let, lambdas and map/filter/reduce, with suggestions, colouring and a live result. Linked values are worked out live in the editor, on the pinned note, in PDFs and in the note\'s text, and never written back; Unlink keeps the last value. Problems show plainly in the field: Source missing, Circular link, Type mismatch or Invalid value. The full reference with recipes is in doc/expressions.md, and its examples are run as tests.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ತುಣುಕುಗಳು ಈಗ ಅದೇ ಟಿಪ್ಪಣಿಯ ಬೇರೆ ತುಣುಕುಗಳಿಂದ ಬೆಲೆಯನ್ನು ಪಡೆಯಬಹುದು. ಮುನ್ನಡೆಯ ಶೇಕಡ, ಎಣಿಕೆ, ನಕ್ಶೆಯ ಬೆಲೆಗಳು, ಸ್ತಿತಿ ಅಥವಾ ಯಾವುದೇ ತುಣುಕಿನ ಬಣ್ಣದ ಚುಕ್ಕೆಯ ಮೇಲೆ ಸುಳಿದಾಡಿದರೆ ಕೊಂಡಿಯ ಸಣ್ಣ ಗುರುತು ಕಾಣುತ್ತದೆ: ಸರಳ ಬಾಗದಲ್ಲಿ ಮೂಲವನ್ನು ಆಯ್ಕೆಮಾಡಿ (ಉದಾಹರಣೆಗೆ ಪರಿಶೀಲನಾ ಪಟ್ಟಿಯ ಮುಗಿದ ಶೇಕಡ, ಅಥವಾ "ಪರೀಕ್ಶೆಗೆ ೩ ದಿನಕ್ಕಿಂತ ಕಡಿಮೆ ಇದ್ದಾಗ ಕೆಂಪು"), ಇಲ್ಲವೇ if, let, =>, map, filter ಮತ್ತು reduce ಬಳಸಿ ಸೂತ್ರವನ್ನು ಬರೆಯಿರಿ; ಸಲಹೆಗಳು, ಬಣ್ಣಗಳು ಮತ್ತು ತಕ್ಶಣದ ಉತ್ತರ ಸಿಗುತ್ತವೆ. ಕೊಂಡಿಯ ಬೆಲೆಗಳನ್ನು ಸಂಪಾದಕದಲ್ಲಿ, ಸಿಕ್ಕಿಸಿದ ಟಿಪ್ಪಣಿಯಲ್ಲಿ, ಪಿಡಿಎಫ್‌ಗಳಲ್ಲಿ ಮತ್ತು ಟಿಪ್ಪಣಿಯ ಬರಹದಲ್ಲಿ ಆಗಲೇ ಲೆಕ್ಕಹಾಕಲಾಗುತ್ತದೆ, ಎಂದಿಗೂ ಮರಳಿ ಬರೆಯಲಾಗುವುದಿಲ್ಲ; ಕೊಂಡಿ ತೆಗೆದರೆ ಕೊನೆಯ ಬೆಲೆ ಉಳಿಯುತ್ತದೆ. ತೊಂದರೆಗಳು ತುಣುಕಿನಲ್ಲೇ ಕಾಣುತ್ತವೆ: ಮೂಲ ಸಿಗಲಿಲ್ಲ, ಸುತ್ತುವ ಕೊಂಡಿ, ಬಗೆ ಹೊಂದುತ್ತಿಲ್ಲ ಅಥವಾ ತಪ್ಪಾದ ಬೆಲೆ. ಉದಾಹರಣೆಗಳಿರುವ ಪೂರ್ತಿ ವಿವರಣೆ doc/expressions.md ನಲ್ಲಿದೆ; ಅದರ ಉದಾಹರಣೆಗಳನ್ನು ಒರೆಹಚ್ಚಿ ನೋಡಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: the map widget shows the whole world in the Equal Earth projection, so countries keep their true sizes instead of the far north and south being blown up. Zoom in past the world view and it switches to the usual street map; pins, dragging, search and zoom work the same in both, and the world view appears in PDFs too.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ನಕ್ಶೆಯ ತುಣುಕು ಇಡೀ ಜಗತ್ತನ್ನು ಈಗ ನೆಲದ ನಿಜವಾದ ಗಾತ್ರವನ್ನು ಕಾಯುವ ಬಗೆಯಲ್ಲಿ ತೋರಿಸುತ್ತದೆ, ಹಾಗಾಗಿ ದೇಶಗಳು ತಮ್ಮ ನಿಜವಾದ ಗಾತ್ರದಲ್ಲೇ ಕಾಣುತ್ತವೆ; ತೀರ ಉತ್ತರ ಮತ್ತು ದಕ್ಶಿಣದ ನಾಡುಗಳು ಇನ್ನು ಉಬ್ಬಿ ಕಾಣುವುದಿಲ್ಲ. ಹತ್ತಿರಕ್ಕೆ ಹಿಗ್ಗಿಸಿದರೆ ಎಂದಿನ ಬೀದಿ ನಕ್ಶೆಗೆ ಬದಲಾಗುತ್ತದೆ; ಗುರುತುಗಳು, ಎಳೆಯುವುದು, ಹುಡುಕಾಟ ಮತ್ತು ಹಿಗ್ಗಿಸುವಿಕೆ ಎರಡರಲ್ಲೂ ಒಂದೇ ರೀತಿ ಕೆಲಸ ಮಾಡುತ್ತವೆ, ಮತ್ತು ಪಿಡಿಎಫ್‌ಗಳಲ್ಲೂ ಜಗತ್ತಿನ ನೋಟ ಬರುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: the add-widget menu is tidier. The eight widgets you use most across your notes come first; under them, everything else is in five named groups (Writing, Structure, Links and media, Dates and tracking, Study and play) that open and close with an arrow. An open group\'s widgets follow its name on the same line, so the whole menu stays a few short rows, and it remembers which groups you left open. A widget among the first eight is left out of its group, and goes back there if it drops out.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ತುಣುಕು ಸೇರಿಸುವ ಪಟ್ಟಿ ಈಗ ಅಚ್ಚುಕಟ್ಟಾಗಿದೆ. ನಿಮ್ಮ ಟಿಪ್ಪಣಿಗಳಲ್ಲಿ ಹೆಚ್ಚು ಬಳಸಿದ ೮ ತುಣುಕುಗಳು ಹೆಚ್ಚು ಬಳಸಿದವು ಸಾಲಿನಲ್ಲಿವೆ; ಉಳಿದವು ಹೆಸರಿರುವ ೫ ಗುಂಪುಗಳಲ್ಲಿವೆ (ಬರಹ, ಜೋಡಣೆ, ಕೊಂಡಿಗಳು ಮತ್ತು ಚಿತ್ರಗಳು, ದಿನಗಳು ಮತ್ತು ಮುನ್ನಡೆ, ಕಲಿಕೆ ಮತ್ತು ಆಟ). ಬಾಣದ ಗುರುತಿನಿಂದ ಅವನ್ನು ತೆರೆಯಬಹುದು, ಮುಚ್ಚಬಹುದು. ತೆರೆದ ಗುಂಪಿನ ತುಣುಕುಗಳು ಅದರ ಹೆಸರಿನ ಪಕ್ಕದಲ್ಲೇ ಅದೇ ಸಾಲಿನಲ್ಲಿ ಬರುತ್ತವೆ, ಹಾಗಾಗಿ ಇಡೀ ಪಟ್ಟಿ ಕೆಲವೇ ಚಿಕ್ಕ ಸಾಲುಗಳಲ್ಲಿ ಮುಗಿಯುತ್ತದೆ; ಯಾವುವನ್ನು ತೆರೆದಿಟ್ಟಿದ್ದೀರಿ ಎಂಬುದನ್ನು ಪಟ್ಟಿ ನೆನಪಿಟ್ಟುಕೊಳ್ಳುತ್ತದೆ. ಹೆಚ್ಚು ಬಳಸಿದವು ಸಾಲಿನಲ್ಲಿರುವ ತುಣುಕು ತನ್ನ ಗುಂಪಿನಲ್ಲಿ ಮತ್ತೆ ಕಾಣುವುದಿಲ್ಲ; ಆ ಸಾಲಿನಿಂದ ಹೊರಬಿದ್ದರೆ ಗುಂಪಿಗೆ ಮರಳುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: links work in the pinned note on the dashboard and in downloaded PDFs. Web addresses written in text, callouts, quotes, tables, lists, checklists, timelines, flashcards and image captions become links there and open in a new tab, and every web link in a PDF can be clicked.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಹಲಗೆಯ ಸಿಕ್ಕಿಸಿದ ಟಿಪ್ಪಣಿಯಲ್ಲಿ ಮತ್ತು ಇಳಿಸಿಕೊಂಡ ಪಿಡಿಎಫ್‌ಗಳಲ್ಲಿ ಕೊಂಡಿಗಳು ಈಗ ಕೆಲಸ ಮಾಡುತ್ತವೆ. ಬರಹ, ಸೂಚನಾ ಪೆಟ್ಟಿಗೆ, ಉಲ್ಲೇಖ, ಕೋಶ್ಟಕ, ಪಟ್ಟಿ, ಪರಿಶೀಲನಾ ಪಟ್ಟಿ, ಕಾಲರೇಕೆ, ನೆನಪಿನ ಚೀಟಿ ಮತ್ತು ಚಿತ್ರದ ಅಡಿಬರಹಗಳಲ್ಲಿ ಬರೆದ ಜಾಲತಾಣದ ವಿಳಾಸಗಳು ಅಲ್ಲಿ ಕೊಂಡಿಗಳಾಗಿ ಹೊಸ ಹಾಳೆಯಲ್ಲಿ ತೆರೆಯುತ್ತವೆ; ಪಿಡಿಎಫ್‌ನಲ್ಲಿನ ಎಲ್ಲಾ ಕೊಂಡಿಗಳನ್ನೂ ಒತ್ತಬಹುದು.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: four new widgets. World clock shows the time in any cities you add, how far ahead or behind you they are, and whether it is day or night there. Voice memo records up to five minutes from your microphone and plays it back with a waveform you can click to jump, at 1×, 1.5× or 2×. Sketch is a drawing pad with a pen, a highlighter, an eraser, six theme-matched inks and plain, grid, dotted or lined paper. Map shows OpenStreetMap with numbered pins: click to drop one, or search for a place, and name it. All four work on the dashboard\'s pinned note and in downloaded PDFs, and the clock\'s cities and the map\'s pins are part of the note\'s text for search and connected AI apps. Recordings are kept in their own Voice memos collection (shown under Database & Storage), and one no note uses is removed a day later.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ನಾಲ್ಕು ಹೊಸ ತುಣುಕುಗಳು. ಜಗದ ಗಡಿಯಾರ ನೀವು ಸೇರಿಸುವ ಊರುಗಳ ಹೊತ್ತು, ಅವು ನಿಮಗಿಂತ ಎಶ್ಟು ಮುಂದೆ ಅಥವಾ ಹಿಂದೆ ಇವೆ, ಮತ್ತು ಅಲ್ಲಿ ಹಗಲೋ ರಾತ್ರಿಯೋ ಎಂಬುದನ್ನು ತೋರಿಸುತ್ತದೆ. ದನಿ ಟಿಪ್ಪಣಿ ೫ ನಿಮಿಶಗಳವರೆಗೆ ದನಿಯನ್ನು ಮುದ್ರಿಸುತ್ತದೆ; ಒತ್ತಿ ಬೇಕಾದ ಜಾಗಕ್ಕೆ ಹಾರಬಹುದಾದ ಅಲೆಗೆರೆಯೊಂದಿಗೆ ೧×, ೧.೫× ಅಥವಾ ೨× ವೇಗದಲ್ಲಿ ಕೇಳಬಹುದು. ರೇಕಾಚಿತ್ರ ಒಂದು ಬಿಡಿಸುವ ಹಾಳೆ: ಬರೆಯಲು, ಎದ್ದುತೋರಿಸಲು, ಅಳಿಸಲು ಸಲಕರಣೆಗಳು, ಬಣ್ಣಹೊಂದಿಕೆಯ ಆರು ಮಸಿಗಳು ಮತ್ತು ಸರಳ, ಚೌಕ, ಚುಕ್ಕೆ ಅಥವಾ ಗೆರೆಯ ಹಾಳೆ. ಬೂಪಟ OpenStreetMap ಅನ್ನು ಅಂಕೆಯ ಗುರುತುಗಳೊಂದಿಗೆ ತೋರಿಸುತ್ತದೆ: ಗುರುತು ಹಾಕಲು ಒತ್ತಿ ಅಥವಾ ಜಾಗವನ್ನು ಹುಡುಕಿ, ಮತ್ತು ಹೆಸರಿಡಿ. ನಾಲ್ಕೂ ಹಲಗೆಯ ಸಿಕ್ಕಿಸಿದ ಟಿಪ್ಪಣಿಯಲ್ಲಿ ಮತ್ತು ಇಳಿಸಿಕೊಂಡ ಪಿಡಿಎಫ್‌ಗಳಲ್ಲಿ ಕೆಲಸ ಮಾಡುತ್ತವೆ; ಗಡಿಯಾರದ ಊರುಗಳು ಮತ್ತು ಬೂಪಟದ ಗುರುತುಗಳು ಹುಡುಕಾಟಕ್ಕೂ ಜೋಡಿಸಿದ ತಂತ್ರಾಂಶಗಳಿಗೂ ಟಿಪ್ಪಣಿಯ ಬರಹದಲ್ಲಿ ಸಿಗುತ್ತವೆ. ಮುದ್ರಿಸಿದ ದನಿಗಳು ತಮ್ಮದೇ ದನಿ ಟಿಪ್ಪಣಿಗಳು ಸಂಗ್ರಹದಲ್ಲಿರುತ್ತವೆ (ದತ್ತಸಂಚಯ ಮತ್ತು ಸಂಗ್ರಹಣೆಯಲ್ಲಿ ಕಾಣುತ್ತದೆ); ಯಾವ ಟಿಪ್ಪಣಿಯೂ ಬಳಸದ ದನಿಯನ್ನು ಒಂದು ದಿನದ ಬಳಿಕ ತೆಗೆದುಹಾಕಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'site',
        en: 'Site: on phones the footer is now two tidy rows: the logo and copyright, then a thin rule, then the light/dark switch and the language picker side by side at either end. The language picker\'s label is still read out by screen readers.',
        kn: 'ಜಾಲತಾಣ: ಪೋನುಗಳಲ್ಲಿ ಪುಟದ ಕೆಳಬಾಗ ಈಗ ಅಚ್ಚುಕಟ್ಟಾದ ಎರಡು ಸಾಲುಗಳು: ಮೊದಲು ಗುರುತು ಮತ್ತು ಹೆಸರು, ಆಮೇಲೆ ತೆಳುವಾದ ಗೆರೆ, ಅದರ ಕೆಳಗೆ ಬೆಳಕು/ಕತ್ತಲೆ ಬದಲಿಸುವ ಗುಂಡಿ ಮತ್ತು ನುಡಿ ಆಯ್ಕೆ ಎರಡು ತುದಿಗಳಲ್ಲಿ ಅಕ್ಕಪಕ್ಕ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: downloaded PDFs no longer leave most of a page blank before a tall widget. A page still ends between widgets when that keeps it mostly full; otherwise a long widget carries on to the next page, split between two lines of text and never through a line, picture or chart.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಇಳಿಸಿಕೊಂಡ ಪಿಡಿಎಫ್‌ಗಳಲ್ಲಿ ಎತ್ತರದ ತುಣುಕಿನ ಮೊದಲು ಪುಟದ ಹೆಚ್ಚಿನ ಬಾಗ ಇನ್ನು ಖಾಲಿ ಉಳಿಯುವುದಿಲ್ಲ. ಪುಟ ಹೆಚ್ಚುಕಡಿಮೆ ತುಂಬಿದ್ದರೆ ಅದು ತುಣುಕುಗಳ ನಡುವೆಯೇ ಮುಗಿಯುತ್ತದೆ; ಇಲ್ಲದಿದ್ದರೆ ಉದ್ದದ ತುಣುಕು ಮುಂದಿನ ಪುಟಕ್ಕೆ ಮುಂದುವರಿಯುತ್ತದೆ, ಎರಡು ಸಾಲುಗಳ ನಡುವೆ ಒಡೆದು; ಯಾವುದೇ ಸಾಲು, ಚಿತ್ರ ಅಥವಾ ನಕ್ಶೆಯ ಮದ್ಯದಲ್ಲಿ ಅಲ್ಲ.',
    },
    {
        date: '2026-12-11',
        area: 'dashboard',
        en: 'Dashboard: the first story in Recent News now sits as close under the card header as the content of every other card, instead of leaving an extra gap.',
        kn: 'ಹಲಗೆ: ಇತ್ತೀಚಿನ ಸುದ್ದಿಗಳ ಮೊದಲ ಸುದ್ದಿ ಈಗ ಹಲಗೆಯ ಉಳಿದ ಬಾಗಗಳಂತೆಯೇ ತಲೆಬರಹದ ಕೆಳಗೆ ಕೂರುತ್ತದೆ; ಹೆಚ್ಚಿನ ಖಾಲಿ ಜಾಗ ಇಲ್ಲ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: all widgets are now in one list above the note board instead of being split behind a "more" button, ordered by purpose: writing (text, heading, lists, quote, callout, code, equation), structure (table, divider), links and media (link, linked note, image, chart), dates and tracking (date, countdown, timeline, status, progress, counter, rating, habit), then flashcards and the random picker. The arrow button now only shows or hides text styling.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಎಲ್ಲಾ ತುಣುಕುಗಳು ಈಗ ಟಿಪ್ಪಣಿ ಹಲಗೆಯ ಮೇಲೆ ಒಂದೇ ಪಟ್ಟಿಯಲ್ಲಿವೆ, "ಇನ್ನಶ್ಟು" ಗುಂಡಿಯ ಹಿಂದೆ ಎರಡು ಬಾಗವಾಗಿ ಒಡೆದಿಲ್ಲ. ಅವು ಬಳಕೆಯ ಪ್ರಕಾರ ಜೋಡಣೆಯಾಗಿವೆ: ಬರವಣಿಗೆ, ಹಂದರ, ಕೊಂಡಿಗಳು ಮತ್ತು ಚಿತ್ರಗಳು, ದಿನಾಂಕ ಮತ್ತು ಹಿಂಬಾಲಿಕೆ, ಕೊನೆಯಲ್ಲಿ ನೆನಪಿನ ಚೀಟಿಗಳು ಮತ್ತು ಚೀಟಿ ಎತ್ತುವಿಕೆ. ಬಾಣದ ಗುಂಡಿ ಈಗ ಬರಹದ ಬಗೆಯನ್ನು ಮಾತ್ರ ತೋರಿಸುತ್ತದೆ ಇಲ್ಲವೇ ಮರೆಮಾಡುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: widgets now behave the same way. Link, image, linked-note, flashcard and equation widgets go back to their normal view when you click anywhere outside them, or press Enter or Escape. An empty image opens straight to its address form, like an empty link. Random-picker options are edited like list items: Enter adds one, Backspace on an empty one removes it, × deletes it. Flashcards get a "Delete card" button while editing, and Enter moves from the question to the answer. New quote, counter and flashcard widgets start tall enough to show everything without resizing.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ತುಣುಕುಗಳು ಈಗ ಒಂದೇ ರೀತಿ ನಡೆದುಕೊಳ್ಳುತ್ತವೆ. ಕೊಂಡಿ, ಚಿತ್ರ, ನಂಟಿನ ಟಿಪ್ಪಣಿ, ನೆನಪಿನ ಚೀಟಿ ಮತ್ತು ಸಮೀಕರಣದ ತುಣುಕುಗಳು ಅವುಗಳ ಹೊರಗೆ ಎಲ್ಲಿಯಾದರೂ ಒತ್ತಿದಾಗ, ಇಲ್ಲವೇ ಕೀಲಿಮಣೆಯಿಂದ ಮುಚ್ಚಿದಾಗ, ತಮ್ಮ ಸಾಮಾನ್ಯ ನೋಟಕ್ಕೆ ಮರಳುತ್ತವೆ. ಖಾಲಿ ಚಿತ್ರವು ಖಾಲಿ ಕೊಂಡಿಯಂತೆಯೇ ನೇರವಾಗಿ ವಿಳಾಸ ಬರೆಯುವ ಜಾಗವನ್ನು ತೆರೆಯುತ್ತದೆ. ಚೀಟಿ ಎತ್ತುವಿಕೆಯ ಆಯ್ಕೆಗಳನ್ನು ಈಗ ಪಟ್ಟಿಯ ಅಂಶಗಳಂತೆ ಸೇರಿಸಬಹುದು ಮತ್ತು ತೆಗೆದುಹಾಕಬಹುದು. ನೆನಪಿನ ಚೀಟಿಗಳನ್ನು ತಿದ್ದುವಾಗ "ಚೀಟಿ ಅಳಿಸಿ" ಗುಂಡಿ ಇದೆ. ಹೊಸ ಉಲ್ಲೇಖ, ಎಣಿಕೆ ಮತ್ತು ನೆನಪಿನ ಚೀಟಿ ತುಣುಕುಗಳು ಗಾತ್ರ ಬದಲಿಸದೆಯೇ ಎಲ್ಲವನ್ನೂ ತೋರಿಸುವಶ್ಟು ಎತ್ತರವಾಗಿ ಮೊದಲಾಗುತ್ತವೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: countdowns in the pinned note on the dashboard now tick every second. The heading widget is full size there again, and read-only widgets have even padding. Code widgets stay a dark panel in both modes, so the code is readable in dark mode. "Show more" opens the whole pinned note instead of a small scrolling box. The rows control under the note board is now a light footer with a quiet segmented control, like the rest of the site.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಹಲಗೆಯ ಸಿಕ್ಕಿಸಿದ ಟಿಪ್ಪಣಿಯಲ್ಲಿನ ಎಣಿಕೆಗಳು ಈಗ ಪ್ರತಿ ಕ್ಶಣ ಬದಲಾಗುತ್ತವೆ. ಅಲ್ಲಿ ತಲೆಬರಹದ ತುಣುಕು ಮತ್ತೆ ಪೂರ್ತಿ ಗಾತ್ರದಲ್ಲಿದೆ; ಓದಲು ಮಾತ್ರದ ತುಣುಕುಗಳಿಗೆ ಎಲ್ಲಾ ಕಡೆ ಸಮನಾದ ಒಳಜಾಗ ಇದೆ. ಕೋಡ್ ತುಣುಕುಗಳು ಎರಡೂ ಬಣ್ಣಗಳಲ್ಲಿ ಕಪ್ಪು ಹಲಗೆಯಾಗಿಯೇ ಇರುತ್ತವೆ, ಹಾಗಾಗಿ ಕತ್ತಲಿನಲ್ಲೂ ಕೋಡ್ ಓದಬಹುದು. "ಇನ್ನಶ್ಟು ತೋರಿಸಿ" ಈಗ ಚಿಕ್ಕ ಸರಿಸುವ ಚೌಕದ ಬದಲು ಇಡೀ ಟಿಪ್ಪಣಿಯನ್ನು ತೆರೆಯುತ್ತದೆ. ಟಿಪ್ಪಣಿ ಹಲಗೆಯ ಕೆಳಗಿನ ಸಾಲುಗಳ ಹಿಡಿತ ಈಗ ಜಾಲತಾಣದ ಉಳಿದ ಬಾಗಗಳಂತೆ ತಿಳಿಯಾದ ಕೆಳಪಟ್ಟಿಯಲ್ಲಿದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'notes',
        en: 'Notes: the pinned note on the dashboard and downloaded note PDFs now use the editor\'s layout: the same grid, row height, widget sizes and widget boxes, just without the editing controls. "Show more" appears only when part of the pinned note is actually hidden.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಹಲಗೆಯ ಮೇಲಿನ ಸಿಕ್ಕಿಸಿದ ಟಿಪ್ಪಣಿ ಮತ್ತು ಇಳಿಸಿಕೊಳ್ಳುವ ಟಿಪ್ಪಣಿ ಪಿಡಿಎಫ್‌ಗಳು ಈಗ ತಿದ್ದುವ ಪುಟದ ಜೋಡಣೆಯನ್ನೇ ಬಳಸುತ್ತವೆ: ಅದೇ ಹಾಸು, ಸಾಲಿನ ಎತ್ತರ, ತುಣುಕುಗಳ ಗಾತ್ರ ಮತ್ತು ಚೌಕಟ್ಟುಗಳು; ತಿದ್ದುವ ಗುಂಡಿಗಳು ಮಾತ್ರ ಇಲ್ಲ. ಸಿಕ್ಕಿಸಿದ ಟಿಪ್ಪಣಿಯ ಯಾವುದಾದರೂ ಬಾಗ ನಿಜವಾಗಿ ಮರೆಯಾದಾಗ ಮಾತ್ರ "ಇನ್ನಶ್ಟು ತೋರಿಸಿ" ಕಾಣುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'dashboard',
        en: "Dashboard: the Today's Events timetable now also shows the blocks planned in the To-Do day planner, in blue next to the green calendar events, with a legend and a link to the planner. Done blocks are marked, and the timetable picks up planner changes when you come back to the dashboard.",
        kn: 'ಹಲಗೆ: ಇಂದಿನ ಕಾರ್ಯಕ್ರಮಗಳ ವೇಳಾಪಟ್ಟಿಯಲ್ಲಿ ಈಗ ಕೆಲಸಗಳ ದಿನದ ಹಮ್ಮುಗೆಯಲ್ಲಿ ಹಮ್ಮಿದ ಹೊತ್ತುಗಳೂ ಕಾಣುತ್ತವೆ; ಅವು ನೀಲಿ ಬಣ್ಣದಲ್ಲಿ, ಹಸಿರು ಹೊತ್ತುಪಟ್ಟಿಯ ಕಾರ್ಯಕ್ರಮಗಳ ಪಕ್ಕದಲ್ಲಿವೆ. ಬಣ್ಣಗಳ ತಿಳಿವು ಮತ್ತು ಹಮ್ಮುಗೆಗೆ ಕೊಂಡಿ ಇದೆ. ಮುಗಿದ ಹೊತ್ತುಗಳನ್ನು ಗುರುತಿಸಲಾಗಿದೆ; ಹಲಗೆಗೆ ಮರಳಿದಾಗ ಹಮ್ಮುಗೆಯ ಬದಲಾವಣೆಗಳು ಕಾಣುತ್ತವೆ.',
    },
    {
        date: '2026-12-11',
        area: 'admin',
        en: 'Admin: one look everywhere. Card titles are the same size on every page and in every window. Dashboard cards share the same padding and header rule. All pop-up windows (settings, CMS editors, To-Do, Networking, shortcuts, confirm) share one backdrop, frame, header, close button and button size. Settings, backup and restore results now appear as the usual notices at the bottom of the screen. Many duplicate style rules were removed.',
        kn: 'ನಿರ್ವಹಣೆ: ಎಲ್ಲೆಡೆ ಒಂದೇ ನೋಟ. ಚೀಟಿಗಳ ತಲೆಬರಹಗಳು ಎಲ್ಲಾ ಪುಟಗಳಲ್ಲೂ ಎಲ್ಲಾ ಕಿಟಕಿಗಳಲ್ಲೂ ಒಂದೇ ಗಾತ್ರದಲ್ಲಿವೆ. ಹಲಗೆಯ ಚೀಟಿಗಳಿಗೆ ಒಂದೇ ಒಳಜಾಗ ಮತ್ತು ತಲೆಗೆರೆ ಇದೆ. ಎಲ್ಲಾ ತೆರೆಕಿಟಕಿಗಳಿಗೂ (ಅಳವಡಿಕೆಗಳು, ವಿಶಯ ತಿದ್ದುಗೆ, ಕೆಲಸಗಳು, ಸಂಪರ್ಕಗಳು, ಸುಳುಹಾದಿಗಳು, ಒಪ್ಪಿಗೆ) ಒಂದೇ ಹಿನ್ನೆಲೆ, ಚೌಕಟ್ಟು, ತಲೆ, ಮುಚ್ಚುವ ಗುಂಡಿ ಮತ್ತು ಗುಂಡಿಯ ಗಾತ್ರ ಇದೆ. ಅಳವಡಿಕೆ, ಕಾಪು ಮತ್ತು ಮರುಹಾಕುವಿಕೆಯ ಫಲಿತಾಂಶಗಳು ಈಗ ತೆರೆಯ ಕೆಳಗೆ ಎಂದಿನ ಸೂಚನೆಗಳಾಗಿ ಕಾಣುತ್ತವೆ. ಹಲವು ಎರಡೆರಡು ಬಾರಿ ಬರೆದ ಶೈಲಿ ನಿಯಮಗಳನ್ನು ತೆಗೆಯಲಾಗಿದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'dashboard',
        en: 'Dashboard: the Timetable view of Today\'s Events now also shows the blocks planned in the To-Do day planner, in blue beside the green calendar events, with a small key under the grid. Done tasks are struck through. Clicking a planned block shows its time and links to the planner.',
        kn: 'ಹಲಗೆ: ಇಂದಿನ ಕಾರ್ಯಕ್ರಮಗಳ ವೇಳಾಪಟ್ಟಿ ನೋಟದಲ್ಲಿ ಈಗ ಕೆಲಸಗಳ ದಿನದ ಹಮ್ಮುಗೆಯಲ್ಲಿ ಹಮ್ಮಿಕೊಂಡ ಹೊತ್ತುಗಳೂ ಕಾಣುತ್ತವೆ; ಹಸಿರು ಹೊತ್ತುಪಟ್ಟಿಯ ಕಾರ್ಯಕ್ರಮಗಳ ಪಕ್ಕದಲ್ಲಿ ಅವು ನೀಲಿ ಬಣ್ಣದಲ್ಲಿವೆ, ಮತ್ತು ಕೆಳಗೆ ಬಣ್ಣಗಳ ಗುರುತು ಇದೆ. ಮುಗಿದ ಕೆಲಸಗಳಿಗೆ ಅಡ್ಡಗೆರೆ ಇದೆ. ಹಮ್ಮಿಕೊಂಡ ಹೊತ್ತನ್ನು ಒತ್ತಿದರೆ ಅದರ ಹೊತ್ತು ಮತ್ತು ಹಮ್ಮುಗೆಗೆ ಕೊಂಡಿ ಕಾಣುತ್ತದೆ.',
    },
    {
        date: '2026-12-11',
        area: 'dashboard',
        en: 'Dashboard: reminders (birthdays, bills and other dates) are now managed from a Notifications tab in the dashboard settings, next to Data, Calendar, News and Weather, instead of a separate window. The Manage button on the Notifications card opens that tab. Everything works as before, and the card refreshes when settings close.',
        kn: 'ಹಲಗೆ: ನೆನಪುಗಳನ್ನು (ಹುಟ್ಟುಹಬ್ಬಗಳು, ಪಾವತಿಗಳು ಮತ್ತು ಇತರ ದಿನಗಳು) ಈಗ ಬೇರೆ ಕಿಟಕಿಯ ಬದಲು ಹಲಗೆಯ ಅಳವಡಿಕೆಗಳಲ್ಲಿರುವ ಸೂಚನೆಗಳು ಎಂಬ ಹಾಳೆಯಿಂದ ಹೊಂದಿಸಬಹುದು; ಅದು ಮಾಹಿತಿ, ಹೊತ್ತುಪಟ್ಟಿ, ಸುದ್ದಿ ಮತ್ತು ಹವಾಮಾನದ ಪಕ್ಕದಲ್ಲಿದೆ. ಸೂಚನೆಗಳ ಚೀಟಿಯಲ್ಲಿರುವ ಹೊಂದಿಸಿ ಗುಂಡಿ ಆ ಹಾಳೆಯನ್ನು ತೆರೆಯುತ್ತದೆ. ಎಲ್ಲವೂ ಮೊದಲಿನಂತೆಯೇ ಕೆಲಸ ಮಾಡುತ್ತದೆ; ಅಳವಡಿಕೆಗಳನ್ನು ಮುಚ್ಚಿದಾಗ ಚೀಟಿ ಹೊಸದಾಗುತ್ತದೆ.',
    },
    // 2026-12-09
    {
        date: '2026-12-09',
        area: 'todo',
        en: 'To-Do: urgent task cards (high priority or overdue) are now a clear red instead of a faint beige that looked almost like the other cards, in light and dark mode. Their link chips are red to match. Task cards and the amber priority dot no longer have borders; the amber dot is a deeper shade in light mode so it still stands out.',
        kn: 'ಕೆಲಸಗಳು: ತುರ್ತು ಕೆಲಸದ ಚೀಟಿಗಳು (ಹೆಚ್ಚು ಆದ್ಯತೆಯವು ಅಥವಾ ಗಡು ಮೀರಿದವು) ಈಗ ಸ್ಪಶ್ಟವಾದ ಕೆಂಪು ಬಣ್ಣದಲ್ಲಿವೆ; ಮೊದಲು ಅವು ಉಳಿದ ಚೀಟಿಗಳಂತೆಯೇ ಕಾಣುವ ತಿಳಿ ಬಣ್ಣದಲ್ಲಿದ್ದವು. ತಿಳಿ ಮತ್ತು ಕತ್ತಲಿನ ಬಣ್ಣಗಳೆರಡರಲ್ಲೂ ಹೀಗೆಯೇ. ಅವುಗಳ ಕೊಂಡಿಗಳೂ ಕೆಂಪಾಗಿವೆ. ಕೆಲಸದ ಚೀಟಿಗಳಿಗೆ ಮತ್ತು ಹಳದಿ ಆದ್ಯತೆಯ ಚುಕ್ಕೆಗೆ ಇನ್ನು ಅಂಚಿನ ಗೆರೆ ಇಲ್ಲ; ತಿಳಿ ಬಣ್ಣದಲ್ಲಿ ಹಳದಿ ಚುಕ್ಕೆ ಎದ್ದು ಕಾಣಲು ಅದು ಈಗ ಇನ್ನಶ್ಟು ಕಡು ಹಳದಿ.',
    },
    // 2026-12-08
    {
        date: '2026-12-08',
        area: 'todo',
        en: 'To-Do: priority dots are clearly red (high), amber (medium) and green (low) again, after the theme update had made them similar dark shades. Each stands out from the card in light and dark; the amber dot has a darker ring in light mode. Dark-mode task cards now use the theme surfaces, with a soft amber tint for urgent tasks.',
        kn: 'ಕೆಲಸಗಳು: ಆದ್ಯತೆಯ ಚುಕ್ಕೆಗಳು ಮತ್ತೆ ಸ್ಪಶ್ಟವಾಗಿ ಕೆಂಪು (ಹೆಚ್ಚು), ಹಳದಿ (ನಡುವಣ) ಮತ್ತು ಹಸಿರು (ಕಡಿಮೆ) ಆಗಿವೆ; ಬಣ್ಣಗಳ ಬದಲಾವಣೆಯಿಂದ ಅವು ಒಂದೇ ತರಹದ ಕಡು ಬಣ್ಣಗಳಾಗಿದ್ದವು. ತಿಳಿ ಮತ್ತು ಕತ್ತಲಿನ ಬಣ್ಣಗಳೆರಡರಲ್ಲೂ ಅವು ಚೀಟಿಯಿಂದ ಎದ್ದು ಕಾಣುತ್ತವೆ; ತಿಳಿ ಬಣ್ಣದಲ್ಲಿ ಹಳದಿ ಚುಕ್ಕೆಗೆ ಕಡು ಅಂಚು ಇದೆ. ಕತ್ತಲಿನಲ್ಲಿ ಕೆಲಸದ ಚೀಟಿಗಳು ಈಗ ಜಾಲತಾಣದ ಬಣ್ಣಗಳನ್ನು ಬಳಸುತ್ತವೆ; ತುರ್ತು ಕೆಲಸಗಳಿಗೆ ತಿಳಿ ಹಳದಿ ಛಾಯೆ ಇದೆ.',
    },
    {
        date: '2026-12-08',
        area: 'notes',
        en: 'Notes: table cells, callouts and quotes now take formatting from the Text styling toolbar. Table cells take bold, italic, underline and strikethrough; callouts and quotes also take lists and alignment. Formatting carries into the pinned view, Markdown and PDF.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಕೋಶ್ಟಕದ ಕೋಣೆಗಳು, ಸೂಚನಾ ಪೆಟ್ಟಿಗೆಗಳು ಮತ್ತು ಉಲ್ಲೇಖಗಳಲ್ಲೂ ಈಗ ಬರಹದ ಬಗೆಯನ್ನು ಬದಲಿಸಬಹುದು. ಕೋಶ್ಟಕದ ಕೋಣೆಗಳಲ್ಲಿ ದಪ್ಪ, ಓರೆ, ಅಡಿಗೆರೆ ಮತ್ತು ಹೊಡೆಗೆರೆ; ಸೂಚನಾ ಪೆಟ್ಟಿಗೆ ಮತ್ತು ಉಲ್ಲೇಖಗಳಲ್ಲಿ ಪಟ್ಟಿಗಳು ಮತ್ತು ಜೋಡಣೆಯೂ ಸಿಗುತ್ತವೆ. ಈ ಬಗೆ ಮೇಲೆ ಸಿಕ್ಕಿಸಿದ ನೋಟ, ಮಾರ್ಕ್‌ಡೌನ್ ಮತ್ತು ಪಿಡಿಎಫ್‌ನಲ್ಲೂ ಉಳಿಯುತ್ತದೆ.',
    },
    {
        date: '2026-12-08',
        area: 'notes',
        en: 'Notes: each widget has a small colour swatch, always visible, to the left of its remove button. Clicking it cycles the widget through Plain, Red, Amber, Green, Blue and Violet, soft tints of the theme colours that keep text readable in light and dark.',
        kn: 'ಟಿಪ್ಪಣಿಗಳು: ಪ್ರತಿ ತುಣುಕಿನ ತೆಗೆದುಹಾಕುವ ಗುಂಡಿಯ ಎಡಕ್ಕೆ ಯಾವಾಗಲೂ ಕಾಣುವ ಒಂದು ಸಣ್ಣ ಬಣ್ಣದ ಚುಕ್ಕೆ ಇದೆ. ಅದನ್ನು ಒತ್ತಿದಂತೆ ತುಣುಕಿನ ಬಣ್ಣ ಸರಳ, ಕೆಂಪು, ಹಳದಿ, ಹಸಿರು, ನೀಲಿ, ನೇರಳೆ ಎಂದು ಸುತ್ತುತ್ತದೆ; ಇವು ಜಾಲತಾಣದ ಬಣ್ಣಗಳ ತಿಳಿ ಛಾಯೆಗಳು, ತಿಳಿ ಮತ್ತು ಕತ್ತಲಿನ ಬಣ್ಣಗಳೆರಡರಲ್ಲೂ ಬರಹ ಓದಲು ಸುಲಬ.',
    },
    {
        date: '2026-12-08',
        area: 'admin',
        en: 'Admin colours are now consistent with the site theme across every page. The old blue-grey and cream palette, the per-widget accents in Notes and the leftover hard-coded colours now use theme colours. The theme gained status colours (red, amber, green, blue, violet), each with text, tint, border and fill versions that pass contrast checks in light and dark, so statuses, warnings and budget figures keep their meaning in the theme’s look. Text that failed contrast (event urgency tags, the planner’s current-time pill, To-Do card dates and counts, the dark-mode active menu link) now passes.',
        kn: 'ಆಡಳಿತದ ಎಲ್ಲಾ ಪುಟಗಳ ಬಣ್ಣಗಳು ಈಗ ಜಾಲತಾಣದ ಬಣ್ಣಗಳಿಗೆ ಹೊಂದಿಕೊಂಡಿವೆ. ಹಳೆಯ ನೀಲಿ-ಬೂದು ಮತ್ತು ಕೆನೆ ಬಣ್ಣಗಳು, ಟಿಪ್ಪಣಿಗಳ ತುಣುಕುಗಳ ಬೇರೆ ಬೇರೆ ಬಣ್ಣಗಳು ಮತ್ತು ಉಳಿದ ಹಳೆಯ ಬಣ್ಣಗಳು ಈಗ ಜಾಲತಾಣದ ಬಣ್ಣಗಳನ್ನೇ ಬಳಸುತ್ತವೆ. ಸ್ತಿತಿ ತೋರಿಸುವ ಬಣ್ಣಗಳು (ಕೆಂಪು, ಹಳದಿ, ಹಸಿರು, ನೀಲಿ, ನೇರಳೆ) ಹೊಸದಾಗಿ ಸೇರಿವೆ; ತಿಳಿ ಮತ್ತು ಕತ್ತಲಿನ ಬಣ್ಣಗಳೆರಡರಲ್ಲೂ ಓದಲು ಸುಲಬವೆಂದು ಒರೆಹಚ್ಚಲಾಗಿದೆ, ಹಾಗಾಗಿ ಸ್ತಿತಿ, ಎಚ್ಚರಿಕೆ ಮತ್ತು ಮುಂಗಡಪತ್ರದ ಅಂಕಿಗಳ ಅರ್ತ ಉಳಿಯುತ್ತದೆ. ಓದಲು ಕಶ್ಟವಾಗಿದ್ದ ಬರಹಗಳು (ಕಾರ್ಯಕ್ರಮದ ತುರ್ತು ಚೀಟಿಗಳು, ಹಮ್ಮುಗೆಯ ಈಗಿನ ಹೊತ್ತು, ಕೆಲಸದ ಚೀಟಿಗಳ ದಿನಾಂಕ ಮತ್ತು ಎಣಿಕೆ, ಕತ್ತಲಿನಲ್ಲಿ ಆಯ್ದ ಪಟ್ಟಿಯ ಕೊಂಡಿ) ಈಗ ಓದಲು ಸುಲಬ.',
    },
    {
        date: '2026-12-08',
        area: 'budget',
        en: 'Budget statistics: the four summary cards are now equal width, and the Real Spent card is now Net Expenses (expenses minus repayments), since Real Spent only repeated Net Balance with the sign flipped. Real Spent stays in the trend chart.',
        kn: 'ಮುಂಗಡಪತ್ರದ ಅಂಕಿಅಂಶಗಳು: ನಾಲ್ಕು ಸಾರಾಂಶ ಚೀಟಿಗಳು ಈಗ ಒಂದೇ ಅಗಲದಲ್ಲಿವೆ, ಮತ್ತು ನಿಜವಾದ ಕರ್ಚಿನ ಚೀಟಿ ಈಗ ನಿವ್ವಳ ಕರ್ಚು (ಕರ್ಚಿನಿಂದ ಮರುಪಾವತಿಗಳನ್ನು ಕಳೆದು) ತೋರಿಸುತ್ತದೆ; ನಿಜವಾದ ಕರ್ಚು ನಿವ್ವಳ ಬಾಕಿಯನ್ನೇ ಉಲ್ಟಾ ಚಿಹ್ನೆಯೊಂದಿಗೆ ತೋರಿಸುತ್ತಿತ್ತು. ನಿಜವಾದ ಕರ್ಚು ಏರಿಳಿತದ ನಕ್ಶೆಯಲ್ಲಿ ಉಳಿದಿದೆ.',
    },
    {
        date: '2026-12-08',
        area: 'budget',
        en: 'Budget: "Real Avg / Month" and "Real Avg / Ayana" are now "Net Avg / Month" and "Net Avg / Ayana", since they measure spending as net expenses (expenses minus repayments).',
        kn: 'ಮುಂಗಡಪತ್ರ: ತಿಂಗಳ ಮತ್ತು ಆಯನದ ಸರಾಸರಿಗಳ ಹೆಸರು ಈಗ "ತಿಂಗಳ ನಿವ್ವಳ ಸರಾಸರಿ" ಮತ್ತು "ಆಯನದ ನಿವ್ವಳ ಸರಾಸರಿ"; ಅವು ಕರ್ಚನ್ನು ನಿವ್ವಳ ಕರ್ಚಾಗಿ (ಕರ್ಚಿನಿಂದ ಮರುಪಾವತಿಗಳನ್ನು ಕಳೆದು) ಲೆಕ್ಕ ಹಾಕುತ್ತವೆ.',
    },
    {
        date: '2026-12-08',
        area: 'budget',
        en: 'Budget: Real Spent is now expenses minus all income (repayments, income and injections), so it no longer matches Net Expenses. The to-date surpluses, monthly and ayana averages and months left still measure spending as expenses minus repayments, so their values are unchanged.',
        kn: 'ಮುಂಗಡಪತ್ರ: ನಿಜವಾದ ಕರ್ಚು ಈಗ ಕರ್ಚಿನಿಂದ ಎಲ್ಲಾ ವರಮಾನವನ್ನು (ಮರುಪಾವತಿ, ವರಮಾನ ಮತ್ತು ಹೂಡಿಕೆ) ಕಳೆಯುತ್ತದೆ, ಹಾಗಾಗಿ ಅದು ಇನ್ನು ನಿವ್ವಳ ಕರ್ಚಿನಂತೆಯೇ ಇರುವುದಿಲ್ಲ. ಇಲ್ಲಿಯವರೆಗಿನ ಉಳಿತಾಯ, ತಿಂಗಳ ಮತ್ತು ಆಯನದ ಸರಾಸರಿ ಮತ್ತು ಉಳಿದ ತಿಂಗಳುಗಳು ಈಗಲೂ ಕರ್ಚಿನಿಂದ ಮರುಪಾವತಿಗಳನ್ನು ಕಳೆದೇ ಲೆಕ್ಕ ಹಾಕುತ್ತವೆ, ಹಾಗಾಗಿ ಅವುಗಳ ಬೆಲೆ ಬದಲಾಗಿಲ್ಲ.',
    },
    {
        date: '2026-12-08',
        area: 'budget',
        en: 'Budget trend chart: Net Expenses is now expenses minus repayments only, so income and injections no longer reduce it. The chart tabs are now Expenses, Net Expenses, Income, Real Spent, Together.',
        kn: 'ಮುಂಗಡಪತ್ರದ ಏರಿಳಿತದ ನಕ್ಶೆ: ನಿವ್ವಳ ಕರ್ಚು ಈಗ ಕರ್ಚಿನಿಂದ ಮರುಪಾವತಿಗಳನ್ನು ಮಾತ್ರ ಕಳೆಯುತ್ತದೆ; ವರಮಾನ ಮತ್ತು ಹೂಡಿಕೆಗಳು ಇನ್ನು ಅದನ್ನು ಕಡಿಮೆ ಮಾಡುವುದಿಲ್ಲ. ನಕ್ಶೆಯ ಆಯ್ಕೆಗಳ ಕ್ರಮ ಈಗ: ಕರ್ಚು, ನಿವ್ವಳ ಕರ್ಚು, ವರಮಾನ, ನಿಜವಾದ ಕರ್ಚು, ಒಟ್ಟಿಗೆ.',
    },
    {
        date: '2026-12-08',
        area: 'admin',
        en: 'Admin colours now follow the site theme wherever colour is only decoration: the sky and Outlook blues in To-Do, the day planner, Notes, Data, Budget, tables, CMS and the timetable became the theme accents, checked for contrast in light and dark. Colours that carry meaning (priorities, networking card states, note callouts, data categories, calendar events in the planner) are unchanged. The Notes primary button, which had low-contrast white text, now meets contrast guidelines.',
        kn: 'ಬಣ್ಣ ಕೇವಲ ಅಲಂಕಾರವಾಗಿರುವ ಕಡೆಗಳಲ್ಲೆಲ್ಲಾ ಆಡಳಿತದ ಬಣ್ಣಗಳು ಈಗ ಜಾಲತಾಣದ ಬಣ್ಣಗಳನ್ನೇ ಅನುಸರಿಸುತ್ತವೆ: ಕೆಲಸಗಳು, ದಿನದ ಹಮ್ಮುಗೆ, ಟಿಪ್ಪಣಿಗಳು, ಮಾಹಿತಿ, ಮುಂಗಡಪತ್ರ, ಕೋಶ್ಟಕಗಳು, ಒಳವಿಶಯ ಮತ್ತು ವೇಳಾಪಟ್ಟಿಯಲ್ಲಿದ್ದ ನೀಲಿ ಬಣ್ಣಗಳು ಈಗ ಜಾಲತಾಣದ ಮುಕ್ಯ ಬಣ್ಣಗಳಾಗಿವೆ; ತಿಳಿ ಮತ್ತು ಕತ್ತಲಿನ ಬಣ್ಣಗಳೆರಡರಲ್ಲೂ ಓದಲು ಸುಲಬವೆಂದು ಒರೆಹಚ್ಚಲಾಗಿದೆ. ಅರ್ತವಿರುವ ಬಣ್ಣಗಳು (ಆದ್ಯತೆಗಳು, ನಂಟುಗಳ ಚೀಟಿಗಳ ಸ್ತಿತಿ, ಟಿಪ್ಪಣಿಯ ಸೂಚನೆಗಳು, ಮಾಹಿತಿಯ ಬಗೆಗಳು, ಹಮ್ಮುಗೆಯಲ್ಲಿನ ಹೊತ್ತುಪಟ್ಟಿಯ ಕಾರ್ಯಕ್ರಮಗಳು) ಬದಲಾಗಿಲ್ಲ. ಮಸುಕಾದ ಬಿಳಿ ಅಕ್ಶರಗಳಿದ್ದ ಟಿಪ್ಪಣಿಗಳ ಮುಕ್ಯ ಗುಂಡಿ ಈಗ ಓದಲು ಸುಲಬವಾಗಿದೆ.',
    },
    {
        date: '2026-12-08',
        area: 'dashboard',
        en: 'Dashboard Settings now uses the site’s own colours instead of sky blue: tags, tabs, badges and focus rings follow the green (light) or gold (dark) accent, and buttons use the admin button colour.',
        kn: 'ಹಲಗೆಯ ಅಳವಡಿಕೆಗಳು ಈಗ ತಿಳಿನೀಲಿಯ ಬದಲು ಜಾಲತಾಣದ ಸ್ವಂತ ಬಣ್ಣಗಳನ್ನು ಬಳಸುತ್ತವೆ: ಹಣೆಪಟ್ಟಿಗಳು, ಹಾಳೆಗಳು, ಬಿಲ್ಲೆಗಳು ತಿಳಿ ಬಣ್ಣದಲ್ಲಿ ಹಸಿರು, ಕತ್ತಲಿನ ಬಣ್ಣದಲ್ಲಿ ಹೊಂಬಣ್ಣ; ಗುಂಡಿಗಳು ಆಡಳಿತದ ಗುಂಡಿಗಳ ಬಣ್ಣದಲ್ಲಿವೆ.',
    },
    {
        date: '2026-12-08',
        area: 'dashboard',
        en: 'Recent News: the selected option in the All / Following switch is now a solid, high-contrast button in both light and dark mode.',
        kn: 'ಇತ್ತೀಚಿನ ಸುದ್ದಿಗಳು: ಎಲ್ಲಾ / ಹಿಂಬಾಲಿಸುತ್ತಿರುವ ಆಯ್ಕೆಯಲ್ಲಿ ಆರಿಸಿದ ಗುಂಡಿ ಈಗ ತಿಳಿ ಮತ್ತು ಕತ್ತಲಿನ ಬಣ್ಣಗಳೆರಡರಲ್ಲೂ ಎದ್ದು ಕಾಣುತ್ತದೆ.',
    },
    {
        date: '2026-12-08',
        area: 'dashboard',
        en: 'Custom RSS Feeds is gone from Dashboard Settings › News; the Following list covers it. Settings now keep only the fields they declare, so retired ones are cleared on the next save.',
        kn: 'ಹಲಗೆಯ ಅಳವಡಿಕೆಗಳು › ಸುದ್ದಿ ಯಿಂದ ಸ್ವಂತ RSS ಹರಿವುಗಳನ್ನು ತೆಗೆದುಹಾಕಲಾಗಿದೆ; ಹಿಂಬಾಲಿಸುತ್ತಿರುವ ಪಟ್ಟಿ ಆ ಕೆಲಸ ಮಾಡುತ್ತದೆ. ಅಳವಡಿಕೆಗಳು ಈಗ ತಾವು ಹೇಳುವ ಅಂಶಗಳನ್ನು ಮಾತ್ರ ಇಟ್ಟುಕೊಳ್ಳುತ್ತವೆ, ಹಾಗಾಗಿ ಬಳಕೆಯಲ್ಲಿಲ್ಲದವು ಮುಂದಿನ ಉಳಿಸುವಿಕೆಯಲ್ಲಿ ಅಳಿಸಿಹೋಗುತ್ತವೆ.',
    },
    {
        date: '2026-12-08',
        area: 'dashboard',
        en: 'Recent News: the Following feed’s empty message no longer has a button to open settings.',
        kn: 'ಇತ್ತೀಚಿನ ಸುದ್ದಿಗಳು: ಹಿಂಬಾಲಿಸುತ್ತಿರುವ ಹರಿವು ಕಾಲಿಯಾಗಿದ್ದಾಗ ಅಳವಡಿಕೆಗಳನ್ನು ತೆರೆಯುವ ಗುಂಡಿ ಇನ್ನು ಇರುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-08',
        area: 'dashboard',
        en: 'Recent News now has a Following feed: switch between All and Following to see only the authors and publications you choose. Add them under Dashboard Settings › News, each from its own RSS feed or a Google News search, and pick how many days back it looks (7 by default).',
        kn: 'ಇತ್ತೀಚಿನ ಸುದ್ದಿಗಳಲ್ಲಿ ಈಗ ಹಿಂಬಾಲಿಸುತ್ತಿರುವ ಹರಿವು ಇದೆ: ನೀವು ಆರಿಸಿದ ಬರಹಗಾರರು ಮತ್ತು ಪ್ರಕಟಣೆಗಳನ್ನು ಮಾತ್ರ ನೋಡಲು ಎಲ್ಲಾ ಮತ್ತು ಹಿಂಬಾಲಿಸುತ್ತಿರುವ ನಡುವೆ ಬದಲಿಸಿ. ಹಲಗೆಯ ಅಳವಡಿಕೆಗಳು › ಸುದ್ದಿ ಯಲ್ಲಿ ಅವರನ್ನು ಸೇರಿಸಿ, ಪ್ರತಿಯೊಬ್ಬರನ್ನೂ ಅವರದೇ RSS ಹರಿವಿನಿಂದ ಅಥವಾ Google News ಹುಡುಕಾಟದಿಂದ, ಮತ್ತು ಎಶ್ಟು ದಿನ ಹಿಂದಕ್ಕೆ ನೋಡಬೇಕೆಂದು ಆರಿಸಿ (ಮೊದಲಿಗೆ ೭).',
    },
    {
        date: '2026-12-08',
        area: 'data',
        en: 'Dashboard settings are now merged by one rule for every section instead of field-by-field special cases, so new settings (like the Following list) need no extra handling.',
        kn: 'ಹಲಗೆಯ ಅಳವಡಿಕೆಗಳನ್ನು ಈಗ ಪ್ರತಿ ಬಾಗಕ್ಕೂ ಒಂದೇ ನಿಯಮದಿಂದ ಸೇರಿಸಲಾಗುತ್ತದೆ, ಒಂದೊಂದು ಅಂಶಕ್ಕೂ ಬೇರೆ ನಿಯಮವಿಲ್ಲ; ಹಾಗಾಗಿ ಹೊಸ ಅಳವಡಿಕೆಗಳಿಗೆ (ಹಿಂಬಾಲಿಸುತ್ತಿರುವ ಪಟ್ಟಿಯಂತೆ) ಬೇರೆ ಕೆಲಸ ಬೇಕಿಲ್ಲ.',
    },
    {
        date: '2026-12-08',
        area: 'dashboard',
        en: 'Today\'s Events timetable in dark mode: event cards now stand out from the background, with a lighter card colour, a clearer border, a brighter green edge and easier-to-read locations.',
        kn: 'ಕತ್ತಲಿನ ಬಣ್ಣದಲ್ಲಿ ಇಂದಿನ ಕಾರ್ಯಕ್ರಮಗಳ ವೇಳಾಪಟ್ಟಿ: ಕಾರ್ಯಕ್ರಮಗಳ ಚೀಟಿಗಳು ಈಗ ಹಿನ್ನೆಲೆಯಿಂದ ಎದ್ದು ಕಾಣುತ್ತವೆ; ತಿಳಿಯಾದ ಚೀಟಿಯ ಬಣ್ಣ, ಸ್ಪಶ್ಟವಾದ ಅಂಚು, ಹೊಳೆಯುವ ಹಸಿರು ಎಡಗೆರೆ ಮತ್ತು ಓದಲು ಸುಲಬವಾದ ಜಾಗಗಳು.',
    },
    {
        date: '2026-12-08',
        area: 'dashboard',
        en: 'Pinned notes in dark mode: headings pasted from a light page no longer show in a dim navy; they now match the other headings.',
        kn: 'ಕತ್ತಲಿನ ಬಣ್ಣದಲ್ಲಿ ಸಿಕ್ಕಿಸಿದ ಟಿಪ್ಪಣಿಗಳು: ತಿಳಿ ಬಣ್ಣದ ಪುಟದಿಂದ ಅಂಟಿಸಿದ ತಲೆಬರಹಗಳು ಇನ್ನು ಮಸುಕಾದ ನೀಲಿಯಲ್ಲಿ ಕಾಣುವುದಿಲ್ಲ; ಈಗ ಅವು ಉಳಿದ ತಲೆಬರಹಗಳಂತೆಯೇ ಕಾಣುತ್ತವೆ.',
    },
    {
        date: '2026-12-08',
        area: 'todo',
        en: 'The To-Do board\'s filter button is now called Filter, and its dropdown is more compact: smaller section labels instead of full header bars, tighter rows and a narrower menu.',
        kn: 'ಕೆಲಸಗಳ ಹಲಗೆಯ ಸೋಸುವ ಗುಂಡಿಯ ಹೆಸರು ಈಗ ಸೋಸಿ, ಮತ್ತು ಅದರ ಪಟ್ಟಿ ಹೆಚ್ಚು ಒತ್ತಾಗಿದೆ: ಅಗಲವಾದ ತಲೆಪಟ್ಟೆಗಳ ಬದಲು ಸಣ್ಣ ಬಾಗದ ಹೆಸರುಗಳು, ಹತ್ತಿರದ ಅಡ್ಡಸಾಲುಗಳು ಮತ್ತು ಕಿರಿದಾದ ಪಟ್ಟಿ.',
    },
    {
        date: '2026-12-08',
        area: 'todo',
        en: 'The Tags filter on the To-Do board can now filter by priority too: tick High, Medium or Low (each shows how many tasks it has) on its own or together with tags. The button counts both, and Clear resets both.',
        kn: 'ಕೆಲಸಗಳ ಹಲಗೆಯ ಹಣೆಪಟ್ಟಿ ಸೋಸುವಿಕೆಯಲ್ಲಿ ಈಗ ಆದ್ಯತೆ ಮೂಲಕವೂ ಸೋಸಬಹುದು: ಹೆಚ್ಚಿನ, ಸಾದಾರಣ ಅಥವಾ ಕಡಿಮೆ ಆಯ್ಕೆಮಾಡಿ (ಪ್ರತಿಯೊಂದರಲ್ಲಿ ಎಶ್ಟು ಕೆಲಸಗಳಿವೆ ಎಂದು ತೋರಿಸುತ್ತದೆ), ಒಂದೇ ಆಗಿ ಅಥವಾ ಹಣೆಪಟ್ಟಿಗಳ ಜೊತೆಗೆ. ಗುಂಡಿ ಎರಡನ್ನೂ ಎಣಿಸುತ್ತದೆ, ಮತ್ತು ತೆರವುಗೊಳಿಸಿ ಎರಡನ್ನೂ ಮರುಹೊಂದಿಸುತ್ತದೆ.',
    },
    {
        date: '2026-12-08',
        area: 'admin',
        en: "One way to ask and one way to tell across the admin. Delete questions now sit in the middle of the screen (at the bottom on phones), ask a short question such as \"Delete this task?\", name the item underneath and say it can't be undone; Cancel is picked first but no longer shows a stray outline. Notices are one dark strip at the bottom centre on every page, replacing the separate Notes, CMS and Konami ones: a green tick when something is saved or deleted, red when something goes wrong, and they fade by themselves. Missing-field warnings are notices too instead of a box you have to close, and deleting a task, note, folder, contact, reminder, expense, income entry or budget plan now says it was deleted.",
        kn: 'ಆಡಳಿತದ ಎಲ್ಲೆಡೆ ಕೇಳುವುದಕ್ಕೆ ಒಂದೇ ಬಗೆ, ತಿಳಿಸುವುದಕ್ಕೆ ಒಂದೇ ಬಗೆ. ಅಳಿಸುವ ಮುನ್ನದ ಪ್ರಶ್ನೆ ಈಗ ತೆರೆಯ ನಡುವೆ (ಪೋನುಗಳಲ್ಲಿ ಕೆಳಗೆ) ಬರುತ್ತದೆ, "ಈ ಕೆಲಸವನ್ನು ಅಳಿಸಬೇಕೇ?" ಎಂಬಂತಹ ಚಿಕ್ಕ ಪ್ರಶ್ನೆ ಕೇಳುತ್ತದೆ, ಕೆಳಗೆ ಅಂಶದ ಹೆಸರು ತೋರಿಸುತ್ತದೆ ಮತ್ತು ಇದನ್ನು ರದ್ದುಗೊಳಿಸಲು ಆಗುವುದಿಲ್ಲ ಎನ್ನುತ್ತದೆ; ರದ್ದುಮಾಡಿ ಗುಂಡಿ ಮೊದಲೇ ಆಯ್ಕೆಯಾಗಿರುತ್ತದೆ, ಆದರೆ ಅದರ ಸುತ್ತ ಇನ್ನು ಅನಗತ್ಯ ಗೆರೆ ಇಲ್ಲ. ತಿಳಿವಳಿಕೆಗಳು ಎಲ್ಲ ಪುಟಗಳಲ್ಲೂ ಕೆಳಗಿನ ನಡುವೆ ಒಂದೇ ಕಪ್ಪು ಪಟ್ಟೆಯಾಗಿ ಬರುತ್ತವೆ, ಟಿಪ್ಪಣಿ, ಒಳವಿಶಯ ಮತ್ತು ಕೊನಮಿಯ ಬೇರೆ ಬೇರೆ ತಿಳಿವಳಿಕೆಗಳ ಬದಲಿಗೆ: ಏನಾದರೂ ಉಳಿಸಿದಾಗ ಅಥವಾ ಅಳಿಸಿದಾಗ ಹಸಿರು ಗುರುತು, ತಪ್ಪಾದಾಗ ಕೆಂಪು, ಮತ್ತು ಅವು ತಾವಾಗಿಯೇ ಮರೆಯಾಗುತ್ತವೆ. ಬಿಟ್ಟುಹೋದ ಮಾಹಿತಿಯ ಎಚ್ಚರಿಕೆಗಳೂ ಮುಚ್ಚಬೇಕಾದ ಪೆಟ್ಟಿಗೆಯ ಬದಲು ತಿಳಿವಳಿಕೆಗಳಾಗಿವೆ, ಮತ್ತು ಕೆಲಸ, ಟಿಪ್ಪಣಿ, ಕೋಶ, ಸಂಪರ್ಕ, ನೆನಪು, ಕರ್ಚು, ವರಮಾನದ ದಾಕಲೆ ಅಥವಾ ಮುಂಗಡಪತ್ರದ ಹಮ್ಮುಗೆಯನ್ನು ಅಳಿಸಿದಾಗ ಅಳಿಸಲಾಗಿದೆ ಎಂದು ಈಗ ತಿಳಿಸುತ್ತದೆ.',
    },
    {
        date: '2026-12-08',
        area: 'site',
        en: 'On phones the top menu strip and the side menu now reach the very top of the screen, behind the clock and notch, and the side menu reaches the bottom edge; the menu button and links stay below the notch. The admin header, admin side menu and full-screen notes do the same.',
        kn: 'ಪೋನುಗಳಲ್ಲಿ ಮೇಲಿನ ಪಟ್ಟಿಯ ಪಟ್ಟೆ ಮತ್ತು ಬದಿಯ ಪಟ್ಟಿ ಈಗ ಗಡಿಯಾರ ಮತ್ತು ಕಚ್ಚಿನ ಹಿಂದೆ ತೆರೆಯ ತುತ್ತತುದಿಯವರೆಗೂ ಹರಡುತ್ತವೆ, ಮತ್ತು ಬದಿಯ ಪಟ್ಟಿ ಕೆಳಗಿನ ಅಂಚಿನವರೆಗೂ ಇಳಿಯುತ್ತದೆ; ಪಟ್ಟಿಯ ಗುಂಡಿ ಮತ್ತು ಕೊಂಡಿಗಳು ಕಚ್ಚಿನ ಕೆಳಗೇ ಉಳಿಯುತ್ತವೆ. ಆಡಳಿತದ ತಲೆಪಟ್ಟಿ, ಆಡಳಿತದ ಬದಿಯ ಪಟ್ಟಿ ಮತ್ತು ತೆರೆತುಂಬಿದ ಟಿಪ್ಪಣಿಗಳೂ ಹಾಗೆಯೇ.',
    },
    // 2026-12-07
    {
        date: '2026-12-07',
        area: 'todo',
        en: 'Completed task cards are easy to read again: the card is no longer faded, the struck-through title is in the muted text colour instead of being faded twice, and the edit and delete buttons on every card are darker.',
        kn: 'ಮುಗಿದ ಕೆಲಸಗಳ ಚೀಟಿಗಳನ್ನು ಮತ್ತೆ ಸುಲಬವಾಗಿ ಓದಬಹುದು: ಚೀಟಿ ಇನ್ನು ಮಸುಕಾಗಿಲ್ಲ, ಹೊಡೆದುಹಾಕಿದ ತಲೆಬರಹ ಎರಡು ಸಲ ಮಸುಕಾಗುವ ಬದಲು ತಿಳಿ ಬರಹದ ಬಣ್ಣದಲ್ಲಿದೆ, ಮತ್ತು ಎಲ್ಲ ಚೀಟಿಗಳ ತಿದ್ದುವ ಹಾಗೂ ಅಳಿಸುವ ಗುಂಡಿಗಳು ಹೆಚ್ಚು ಕಪ್ಪಾಗಿವೆ.',
    },
    {
        date: '2026-12-07',
        area: 'cms',
        en: 'The home page and About Me are fixed in code again, as they were before today: the CMS no longer has a Page layout card of blocks, and the MCP description no longer mentions a layout field. A layout saved earlier today is ignored.',
        kn: 'ಮನೆಪುಟ ಮತ್ತು ನನ್ನ ಬಗ್ಗೆ ಪುಟಗಳು ಇಂದಿನ ಮೊದಲಿನಂತೆಯೇ ಮತ್ತೆ ಸಂಕೇತದಲ್ಲಿ ಕಟ್ಟಿಹಾಕಿವೆ: ಒಳವಿಶಯದಲ್ಲಿ ತುಣುಕುಗಳ ಜೋಡಣೆಯ ಬಾಗ ಇನ್ನಿಲ್ಲ, ಮತ್ತು ಎಮ್.ಸಿ.ಪಿ. ವಿವರಣೆ ಜೋಡಣೆಯನ್ನು ಇನ್ನು ಹೇಳುವುದಿಲ್ಲ. ಇಂದು ಉಳಿಸಿದ ಜೋಡಣೆಯನ್ನು ಬಿಟ್ಟುಬಿಡಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-07',
        area: 'site',
        en: 'The rain easter egg now falls out of the band under the menu instead of from the top of the window, so no drops cross the menu.',
        kn: 'ಮಳೆಯ ಗುಟ್ಟು ಈಗ ಕಿಟಕಿಯ ಮೇಲ್ತುದಿಯಿಂದಲ್ಲ, ಪಟ್ಟಿಯ ಕೆಳಗಿನ ಪಟ್ಟೆಯಿಂದ ಸುರಿಯುತ್ತದೆ, ಹಾಗಾಗಿ ಹನಿಗಳು ಪಟ್ಟಿಯ ಮೇಲೆ ಬೀಳುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-07',
        area: 'admin',
        en: 'Every admin colour now comes from the shared palette, in both modes: the old grey-blue and teal text, the navy To-Do column titles, the bright green “all caught up” line, the pink urgent border, the delete buttons and the changelog’s area dots all use the site’s own colours. A check of every public and admin page found no colour left outside the palette.',
        kn: 'ಆಡಳಿತದ ಎಲ್ಲಾ ಬಣ್ಣಗಳು ಈಗ ಎರಡೂ ಬಣ್ಣಗಳಲ್ಲಿ ಹಂಚಿಕೊಂಡ ಬಣ್ಣಪಟ್ಟಿಯಿಂದಲೇ ಬರುತ್ತವೆ: ಹಳೆಯ ಬೂದು ನೀಲಿ ಮತ್ತು ನೀಲಿ ಹಸಿರಿನ ಬರಹ, ಕೆಲಸಗಳ ಕಡು ನೀಲಿ ಲಂಬಸಾಲಿನ ತಲೆಬರಹಗಳು, ಹೊಳೆಯುವ ಹಸಿರಿನ “ಎಲ್ಲವೂ ಮುಗಿದಿದೆ” ಸಾಲು, ತುರ್ತಿನ ಗುಲಾಬಿ ಗೆರೆ, ಅಳಿಸುವ ಗುಂಡಿಗಳು ಮತ್ತು ಬದಲಾವಣೆಗಳ ಪಟ್ಟಿಯ ಬಾಗದ ಚುಕ್ಕೆಗಳು ಜಾಲತಾಣದ ಬಣ್ಣಗಳನ್ನೇ ಬಳಸುತ್ತವೆ. ಜಾಲತಾಣ ಮತ್ತು ಆಡಳಿತದ ಎಲ್ಲಾ ಪುಟಗಳನ್ನು ಒರೆಹಚ್ಚಿದಾಗ ಬಣ್ಣಪಟ್ಟಿಯ ಹೊರಗಿನ ಯಾವ ಬಣ್ಣವೂ ಸಿಗಲಿಲ್ಲ.',
    },
    {
        date: '2026-12-07',
        area: 'site',
        en: 'In light mode the line beside the home page bio is red oxide, like the section headings and the band under the menu, instead of sky blue.',
        kn: 'ತಿಳಿ ಬಣ್ಣದಲ್ಲಿ ಮನೆಪುಟದ ಪರಿಚಯದ ಪಕ್ಕದ ಗೆರೆ ಬಾನಿನ ನೀಲಿಯ ಬದಲು ಕೆಂಪು ಕಾವಿ ಬಣ್ಣದಲ್ಲಿದೆ, ಬಾಗದ ತಲೆಬರಹಗಳು ಮತ್ತು ಪಟ್ಟಿಯ ಕೆಳಗಿನ ಪಟ್ಟೆಯಂತೆ.',
    },
    {
        date: '2026-12-07',
        area: 'site',
        en: 'In light mode the squares behind project and research pictures are a warm lime-wash beige instead of pale blue, so they match the rest of the page.',
        kn: 'ತಿಳಿ ಬಣ್ಣದಲ್ಲಿ ಯೋಜನೆ ಮತ್ತು ಸಂಶೋದನೆಯ ಚಿತ್ರಗಳ ಹಿಂದಿನ ಚೌಕಗಳು ಮಸುಕು ನೀಲಿಯ ಬದಲು ಬೆಚ್ಚನೆಯ ಸುಣ್ಣದ ಬಣ್ಣದಲ್ಲಿವೆ, ಹಾಗಾಗಿ ಅವು ಪುಟದ ಉಳಿದ ಬಾಗಕ್ಕೆ ಹೊಂದುತ್ತವೆ.',
    },
    {
        date: '2026-12-07',
        area: 'site',
        en: 'Light mode is now a bright Malnad morning, so it no longer looks like a paler dark mode: a lime-wash white ground, section headings and buttons in red oxide, areca-green links, and a sky blue for focus rings and the line beside the home bio. It applies to the public site and the admin alike. The home title’s colour cycle uses the new colours. Dark mode is unchanged.',
        kn: 'ತಿಳಿ ಬಣ್ಣ ಈಗ ಬೆಳಗಿನ ಮಲೆನಾಡು, ಹಾಗಾಗಿ ಅದು ಇನ್ನು ಮಸುಕಾದ ಕಪ್ಪು ಬಣ್ಣದಂತೆ ಕಾಣುವುದಿಲ್ಲ: ಸುಣ್ಣದ ಬಿಳಿ ನೆಲ, ಕೆಂಪು ಕಾವಿಯ ಬಾಗದ ತಲೆಬರಹಗಳು ಮತ್ತು ಗುಂಡಿಗಳು, ಅಡಿಕೆ ಹಸಿರಿನ ಕೊಂಡಿಗಳು, ಮತ್ತು ಆಯ್ದ ಗುರುತಿಗೂ ಮನೆಪುಟದ ಪರಿಚಯದ ಪಕ್ಕದ ಗೆರೆಗೂ ಬಾನಿನ ನೀಲಿ. ಇದು ಜಾಲತಾಣಕ್ಕೂ ಆಡಳಿತಕ್ಕೂ ಒಂದೇ. ಮನೆಪುಟದ ತಲೆಬರಹದ ಬಣ್ಣದ ಸುತ್ತು ಹೊಸ ಬಣ್ಣಗಳನ್ನು ಬಳಸುತ್ತದೆ. ಕಪ್ಪು ಬಣ್ಣ ಬದಲಾಗಿಲ್ಲ.',
    },
    {
        date: '2026-12-07',
        area: 'site',
        en: 'One theme for the whole site. Light mode is now monsoon mist instead of sand: a cool mist-white ground, darker wet laterite, forest green links and moss green section headings, with brass kept for small touches. The admin reads the same palette as the public pages in both modes, so its old teal buttons are forest green and its leftover grey dark mode is gone, and the colour cycle on “Hello World!” walks through the site’s own colours instead of a rainbow.',
        kn: 'ಇಡೀ ಜಾಲತಾಣಕ್ಕೆ ಒಂದೇ ಬಣ್ಣದ ಹೊದಿಕೆ. ತಿಳಿ ಬಣ್ಣ ಈಗ ಮರಳಿನ ಬದಲು ಮಳೆಗಾಲದ ಮಂಜು: ತಣ್ಣನೆಯ ಮಂಜು-ಬಿಳುಪಿನ ನೆಲ, ಒದ್ದೆಯಾದ ಗಾಡ ಕೆಂಪು ಮಣ್ಣು, ಕಾಡು-ಹಸಿರು ಕೊಂಡಿಗಳು ಮತ್ತು ಪಾಚಿ-ಹಸಿರು ಬಾಗದ ತಲೆಬರಹಗಳು; ಹಿತ್ತಾಳೆ ಬಣ್ಣ ಸಣ್ಣ ಕಡೆಗಳಲ್ಲಿ ಮಾತ್ರ. ಆಡಳಿತದ ಪುಟಗಳೂ ಎರಡೂ ಬಣ್ಣಗಳಲ್ಲಿ ಇದೇ ಬಣ್ಣಗಳನ್ನು ಬಳಸುತ್ತವೆ: ಹಳೆಯ ನೀಲಿ-ಹಸಿರು ಗುಂಡಿಗಳು ಈಗ ಕಾಡು-ಹಸಿರು, ಉಳಿದಿದ್ದ ಬೂದು ಕಪ್ಪು ಬಣ್ಣ ಇನ್ನಿಲ್ಲ. “Hello World!” ಮೇಲಿನ ಬಣ್ಣಗಳ ಸುತ್ತು ಕಾಮನಬಿಲ್ಲಿನ ಬದಲು ಜಾಲತಾಣದ ಬಣ್ಣಗಳಲ್ಲೇ ಸಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-07',
        area: 'cms',
        en: 'The Collections editor has more room again: each item has space above and below, the remove button sits right after the link, and the note is a quiet “↳” line under the item that only shows a border when you point at it or type in it. An archived item’s badge sits beside its note.',
        kn: 'ಸಂಗ್ರಹಗಳ ಸಂಪಾದಕದಲ್ಲಿ ಮತ್ತೆ ಹೆಚ್ಚು ಜಾಗವಿದೆ: ಪ್ರತಿಯೊಂದು ಅಂಶದ ಮೇಲೆ ಕೆಳಗೆ ಜಾಗವಿದೆ, ತೆಗೆಯುವ ಗುಂಡಿ ಕೊಂಡಿಯ ಪಕ್ಕದಲ್ಲೇ ಇದೆ, ಮತ್ತು ಟಿಪ್ಪಣಿ ಅಂಶದ ಕೆಳಗಿನ ಸದ್ದಿಲ್ಲದ “↳” ಸಾಲು; ಅದರ ಮೇಲೆ ಮೌಸ್ ಇಟ್ಟಾಗ ಅಥವಾ ಬರೆಯುವಾಗ ಮಾತ್ರ ಗೆರೆ ಕಾಣುತ್ತದೆ. ಹಿಂದಿನ ಅಂಶದ ಗುರುತು ಅದರ ಟಿಪ್ಪಣಿಯ ಪಕ್ಕದಲ್ಲಿದೆ.',
    },
    {
        date: '2026-12-07',
        area: 'cms',
        en: 'The Collections editor is more compact: the field names show once at the top of each section, each item is one row (what it is, date, link, remove) with its note on a single line under it that grows as you type, and the section title sits on one line with its buttons.',
        kn: 'ಸಂಗ್ರಹಗಳ ಸಂಪಾದಕ ಈಗ ಒತ್ತಾಗಿದೆ: ಪ್ರತಿ ಬಾಗದ ಮೇಲೆ ಒಮ್ಮೆ ಮಾತ್ರ ಹೆಸರುಗಳು ಕಾಣುತ್ತವೆ, ಪ್ರತಿಯೊಂದು ಅಂಶ ಒಂದೇ ಸಾಲು (ಏನು, ದಿನಾಂಕ, ಕೊಂಡಿ, ತೆಗೆಯಿರಿ), ಅದರ ಕೆಳಗೆ ಟಿಪ್ಪಣಿ ಒಂದು ಸಾಲಿನಲ್ಲಿ, ಬರೆದಂತೆ ಉದ್ದವಾಗುತ್ತದೆ; ಬಾಗದ ತಲೆಬರಹ ಅದರ ಗುಂಡಿಗಳೊಂದಿಗೆ ಒಂದೇ ಸಾಲಿನಲ್ಲಿದೆ.',
    },
    {
        date: '2026-12-07',
        area: 'cms',
        en: 'The home page and About Me are no longer fixed in code: each is a list of blocks in the CMS (introduction, featured projects, featured experience, skills, links, the About title, the closing line, and free text blocks). Blocks can be reordered, hidden, removed, added, set to full or half width (half-width blocks sit side by side, on the left or right), and the links can be a short list or rows. A page with no saved layout looks as it did before. The API and the MCP tools carry the new layout field.',
        kn: 'ಮನೆಪುಟ ಮತ್ತು ನನ್ನ ಬಗ್ಗೆ ಪುಟಗಳು ಇನ್ನು ಸಂಕೇತದಲ್ಲಿ ಕಟ್ಟಿಹಾಕಿಲ್ಲ: ಪ್ರತಿಯೊಂದೂ ಒಳವಿಶಯದಲ್ಲಿ ತುಣುಕುಗಳ ಪಟ್ಟಿ (ಪರಿಚಯ, ಬೆಳಗಿಸಿದ ಯೋಜನೆಗಳು, ಬೆಳಗಿಸಿದ ಅನುಬವಗಳು, ಕಲಿಕೆಗಳು, ಕೊಂಡಿಗಳು, ನನ್ನ ಬಗ್ಗೆ ತಲೆಬರಹ, ಕೊನೆಯ ಸಾಲು, ಮತ್ತು ಬರಹದ ತುಣುಕುಗಳು). ತುಣುಕುಗಳ ಸರದಿ ಬದಲಿಸಬಹುದು, ಮರೆಮಾಡಬಹುದು, ತೆಗೆಯಬಹುದು, ಸೇರಿಸಬಹುದು, ಪೂರ್ತಿ ಅಥವಾ ಅರ್ಧ ಅಗಲ ಮಾಡಬಹುದು (ಅರ್ಧ ಅಗಲದವು ಎಡಕ್ಕೆ ಅಥವಾ ಬಲಕ್ಕೆ ಅಕ್ಕಪಕ್ಕ ಕೂರುತ್ತವೆ), ಮತ್ತು ಕೊಂಡಿಗಳು ಚಿಕ್ಕ ಪಟ್ಟಿ ಅಥವಾ ಅಡ್ಡಸಾಲುಗಳಾಗಿರಬಹುದು. ಜೋಡಣೆ ಉಳಿಸದ ಪುಟ ಮೊದಲಿನಂತೆಯೇ ಕಾಣುತ್ತದೆ. ಏ.ಪಿ.ಐ. ಮತ್ತು ಎಮ್.ಸಿ.ಪಿ. ಉಪಕರಣಗಳು ಹೊಸ ಜೋಡಣೆಯನ್ನು ಹೊತ್ತೊಯ್ಯುತ್ತವೆ.',
    },
    {
        date: '2026-12-07',
        area: 'cms',
        en: 'Each Collections section keeps its 10 newest picks on the current page; adding an 11th moves the oldest to /collections/archive on its own, so the CMS no longer has a “Past” box. An archived item shows a small “Archived” tag instead. The MCP description says the same, and the old past flag in saved data is ignored.',
        kn: 'ಸಂಗ್ರಹಗಳ ಪ್ರತಿ ಬಾಗವು ಹೊಸ ೧೦ ಆಯ್ಕೆಗಳನ್ನು ಮಾತ್ರ ಈಗಿನ ಪುಟದಲ್ಲಿ ಇಡುತ್ತದೆ; ೧೧ನೆಯದನ್ನು ಸೇರಿಸಿದರೆ ಅತ್ಯಂತ ಹಳೆಯದು ತಾನಾಗಿಯೇ /collections/archive ಗೆ ಹೋಗುತ್ತದೆ; ಹಾಗಾಗಿ ಒಳವಿಶಯದಲ್ಲಿ “ಹಿಂದಿನದು” ಗುರುತು ಇನ್ನಿಲ್ಲ, ಹಿಂದಿನ ಆಯ್ಕೆಯ ಪಕ್ಕ “ಹಿಂದಿನದು” ಎಂಬ ಸಣ್ಣ ಹೆಸರು ಕಾಣುತ್ತದೆ. ಎಮ್.ಸಿ.ಪಿ. ವಿವರಣೆಯೂ ಇದನ್ನೇ ಹೇಳುತ್ತದೆ, ಮತ್ತು ಉಳಿಸಿದ ಮಾಹಿತಿಯಲ್ಲಿನ ಹಳೆಯ ಗುರುತನ್ನು ಬಿಟ್ಟುಬಿಡಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-07',
        area: 'site',
        en: 'About Me matches the rest of the site: the links are a plain list under the laterite rule, label on the left and link on the right, in place of the boxed cards, and the closing line is plain text. The gap under the title is smaller.',
        kn: 'ನನ್ನ ಬಗ್ಗೆ ಪುಟ ಈಗ ಜಾಲತಾಣದ ಉಳಿದ ಪುಟಗಳಂತೆಯೇ ಇದೆ: ಡಬ್ಬಿಗಳ ಬದಲು ಕೊಂಡಿಗಳು ಕೆಂಪು ಗೆರೆಯ ಕೆಳಗೆ ಸರಳ ಪಟ್ಟಿಯಾಗಿವೆ, ಎಡಕ್ಕೆ ಹೆಸರು ಬಲಕ್ಕೆ ಕೊಂಡಿ; ಕೊನೆಯ ಸಾಲು ಸರಳ ಬರಹವಾಗಿದೆ. ತಲೆಬರಹದ ಕೆಳಗಿನ ಜಾಗವೂ ಕಡಿಮೆಯಾಗಿದೆ.',
    },
    {
        date: '2026-12-07',
        area: 'site',
        en: 'Collections is compact again: at most two sections side by side, tighter rows, and each note sits right under its item.',
        kn: 'ಸಂಗ್ರಹಗಳು ಮತ್ತೆ ಒತ್ತಾಗಿವೆ: ಒಂದು ಸಾಲಿನಲ್ಲಿ ಹೆಚ್ಚೆಂದರೆ ಎರಡು ಬಾಗಗಳು, ಹತ್ತಿರದ ಸಾಲುಗಳು, ಮತ್ತು ಪ್ರತಿಯೊಂದು ಟಿಪ್ಪಣಿ ಅದರ ಅಂಶದ ಕೆಳಗೇ ಇದೆ.',
    },
    {
        date: '2026-12-07',
        area: 'site',
        en: 'A new easter egg: type “rain” or “male” on any page of the site, in either language, and a short Malenadu shower falls for a few seconds. It stays still for visitors who ask their device for less motion.',
        kn: 'ಹೊಸ ಗುಟ್ಟು: ಜಾಲತಾಣದ ಯಾವುದೇ ಪುಟದಲ್ಲಿ, ಯಾವ ನುಡಿಯಲ್ಲಾದರೂ “rain” ಅಥವಾ “male” ಎಂದು ಬರೆದರೆ ಕೆಲವು ಗಳಿಗೆ ಮಲೆನಾಡಿನ ಮಳೆ ಸುರಿಯುತ್ತದೆ. ಕಡಿಮೆ ಚಲನೆ ಬೇಕೆಂದು ಸಾದನದಲ್ಲಿ ಹೇಳಿದವರಿಗೆ ಮಳೆ ಬರುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-07',
        area: 'site',
        en: 'Collections is now a snapshot at /collections/now: only the current picks, under their section headings, with each note read as the reason it mattered. The filters and view switch are gone. Older picks move to /collections/archive, a month-by-month page that is not in the menu and is linked only from the bottom of Collections. /collections still opens the current page.',
        kn: 'ಸಂಗ್ರಹಗಳು ಈಗ /collections/now ನಲ್ಲಿರುವ ಒಂದು ಚಿತ್ರಣ: ಈಗಿನ ಆಯ್ಕೆಗಳು ಮಾತ್ರ, ಬಾಗಗಳ ತಲೆಬರಹಗಳ ಕೆಳಗೆ, ಪ್ರತಿಯೊಂದರ ಟಿಪ್ಪಣಿ ಅದು ಏಕೆ ಮುಕ್ಯವಾಯಿತು ಎಂದು ಹೇಳುತ್ತದೆ. ಸೋಸುವ ಮತ್ತು ನೋಟ ಬದಲಿಸುವ ಆಯ್ಕೆಗಳು ಇನ್ನಿಲ್ಲ. ಹಳೆಯ ಆಯ್ಕೆಗಳು /collections/archive ಗೆ ಹೋಗುತ್ತವೆ; ಅದು ತಿಂಗಳ ಪ್ರಕಾರದ ಪುಟ, ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲ, ಸಂಗ್ರಹಗಳ ಕೆಳಗಿನ ಕೊಂಡಿಯಿಂದ ಮಾತ್ರ ಸಿಗುತ್ತದೆ. /collections ಈಗಲೂ ಈಗಿನ ಪುಟವನ್ನೇ ತೆರೆಯುತ್ತದೆ.',
    },
    {
        date: '2026-12-07',
        area: 'cms',
        en: 'Each Collections item in the CMS has a “Past” box: ticking it moves the item to the archive page instead of deleting it. The API, the MCP tools and backups (format version 5) carry the new past flag; items saved before it count as current picks.',
        kn: 'ಒಳವಿಶಯದಲ್ಲಿ ಸಂಗ್ರಹಗಳ ಪ್ರತಿಯೊಂದು ಅಂಶಕ್ಕೂ “ಹಿಂದಿನದು” ಎಂಬ ಗುರುತು ಇದೆ: ಅದನ್ನು ಗುರುತಿಸಿದರೆ ಅಂಶ ಅಳಿಯುವ ಬದಲು ಹಿಂದಿನ ಆಯ್ಕೆಗಳ ಪುಟಕ್ಕೆ ಹೋಗುತ್ತದೆ. ಏ.ಪಿ.ಐ., ಎಮ್.ಸಿ.ಪಿ. ಉಪಕರಣಗಳು ಮತ್ತು ಉಳಿಸಿಟ್ಟ ಪ್ರತಿಗಳು (ಆವೃತ್ತಿ ೫) ಈ ಹೊಸ ಗುರುತನ್ನು ಹೊತ್ತೊಯ್ಯುತ್ತವೆ; ಅದಕ್ಕಿಂತ ಮೊದಲು ಉಳಿಸಿದ ಅಂಶಗಳು ಈಗಿನ ಆಯ್ಕೆಗಳಾಗಿಯೇ ಉಳಿಯುತ್ತವೆ.',
    },
    {
        date: '2026-12-07',
        area: 'site',
        en: 'The name in the menu is a plain link to the home page again: tapping it three times or holding it no longer opens the admin sign-in, and its text can be selected.',
        kn: 'ಪಟ್ಟಿಯಲ್ಲಿನ ಹೆಸರು ಮತ್ತೆ ಮನೆಪುಟಕ್ಕೆ ಸರಳ ಕೊಂಡಿಯಾಗಿದೆ: ಮೂರು ಸಲ ಒತ್ತಿದರೆ ಅಥವಾ ಒತ್ತಿ ಹಿಡಿದರೆ ಆಡಳಿತದ ಒಳಬರುವ ಪುಟ ತೆರೆಯುವುದಿಲ್ಲ, ಮತ್ತು ಅದರ ಬರಹವನ್ನು ಆರಿಸಬಹುದು.',
    },
    {
        date: '2026-12-07',
        area: 'site',
        en: 'Collections has a calmer header: the kinds are plain text tabs on one line, with a small Sections | Timeline switch at the right, in place of the buttons and chips.',
        kn: 'ಸಂಗ್ರಹಗಳ ಮೇಲ್ಬಾಗ ಈಗ ಸರಳವಾಗಿದೆ: ಗುಂಡಿಗಳ ಬದಲು ಬಗೆಗಳು ಒಂದೇ ಸಾಲಿನಲ್ಲಿ ಬರಹವಾಗಿ ಕಾಣುತ್ತವೆ, ಬಲಬದಿಯಲ್ಲಿ ಬಾಗಗಳಾಗಿ | ಕಾಲರೇಕೆ ಎಂಬ ಸಣ್ಣ ಆಯ್ಕೆ ಇದೆ.',
    },
    // 2026-12-06
    {
        date: '2026-12-06',
        area: 'admin',
        en: 'Saving in the CMS no longer reloads every tab: the page stays where it is and only the saved part updates.',
        kn: 'ಒಳವಿಶಯದಲ್ಲಿ ಉಳಿಸಿದಾಗ ಎಲ್ಲಾ ಬಾಗಗಳೂ ಮತ್ತೆ ತುಂಬುವುದಿಲ್ಲ: ಪುಟ ಇದ್ದಲ್ಲೇ ಇರುತ್ತದೆ, ಉಳಿಸಿದ ಬಾಗ ಮಾತ್ರ ಬದಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'Collections shows at most two sections side by side, and each date sits under its title so long titles have room.',
        kn: 'ಸಂಗ್ರಹಗಳಲ್ಲಿ ಒಂದು ಸಾಲಿನಲ್ಲಿ ಹೆಚ್ಚೆಂದರೆ ಎರಡು ಬಾಗಗಳು ಕಾಣುತ್ತವೆ, ಮತ್ತು ದಿನಾಂಕ ತಲೆಬರಹದ ಕೆಳಗೆ ಇರುವುದರಿಂದ ಉದ್ದದ ತಲೆಬರಹಗಳಿಗೆ ಜಾಗ ಸಿಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'admin',
        en: 'In the CMS Collections tab, items no longer have up and down arrows: each section lists them newest first by date.',
        kn: 'ಒಳವಿಶಯದ ಸಂಗ್ರಹಗಳ ಬಾಗದಲ್ಲಿ ಅಂಶಗಳಿಗೆ ಇನ್ನು ಮೇಲೆ ಕೆಳಗೆ ಸರಿಸುವ ಗುಂಡಿಗಳಿಲ್ಲ: ಪ್ರತಿ ಬಾಗವೂ ಅವನ್ನು ದಿನಾಂಕದ ಪ್ರಕಾರ ಹೊಸದರಿಂದ ಹಳೆಯದಕ್ಕೆ ತೋರಿಸುತ್ತದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'admin',
        en: 'Fixed: saving the Collections tab in the CMS no longer crashes the page when an item has no note.',
        kn: 'ಸರಿಪಡಿಸಲಾಗಿದೆ: ಒಳವಿಶಯದಲ್ಲಿ ಸಂಗ್ರಹಗಳ ಬಾಗವನ್ನು ಉಳಿಸಿದಾಗ, ಟಿಪ್ಪಣಿ ಇಲ್ಲದ ಅಂಶವಿದ್ದರೆ ಪುಟ ಇನ್ನು ಮುರಿಯುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-06',
        area: 'admin',
        en: 'The Collections tab in the CMS shows how many items it holds, like the other tabs.',
        kn: 'ಒಳವಿಶಯದಲ್ಲಿ ಸಂಗ್ರಹಗಳ ಬಾಗವೂ ಉಳಿದ ಬಾಗಗಳಂತೆ ಅದರಲ್ಲಿ ಎಶ್ಟು ಅಂಶಗಳಿವೆ ಎಂದು ತೋರಿಸುತ್ತದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'Collections reads as a running account: every item keeps the date it was added and can carry a short note. The page still shows sections, and adds a Timeline view grouped by month plus filters by section. Older backups are upgraded to give their items the page date.',
        kn: 'ಸಂಗ್ರಹಗಳು ಈಗ ನಡೆಯುತ್ತಿರುವ ದಾಕಲೆಯಂತೆ ಓದುತ್ತದೆ: ಪ್ರತಿಯೊಂದು ಅಂಶವೂ ಅದನ್ನು ಸೇರಿಸಿದ ದಿನವನ್ನು ನೆನಪಿಟ್ಟುಕೊಳ್ಳುತ್ತದೆ, ಅದಕ್ಕೆ ಸಣ್ಣ ಟಿಪ್ಪಣಿಯನ್ನೂ ಸೇರಿಸಬಹುದು. ಪುಟ ಬಾಗಗಳನ್ನು ಹಾಗೆಯೇ ತೋರಿಸುತ್ತದೆ; ತಿಂಗಳುಗಳಾಗಿ ಹೊಂದಿಸಿದ ಕಾಲರೇಕೆಯ ನೋಟ ಮತ್ತು ಬಾಗಗಳ ಸೋಸಿಗಳು ಹೊಸದಾಗಿ ಬಂದಿವೆ. ಹಳೆಯ ಉಳಿಸಿಟ್ಟ ಪ್ರತಿಗಳನ್ನು ಮರಳಿ ತಂದಾಗ ಅವುಗಳ ಅಂಶಗಳಿಗೆ ಪುಟದ ದಿನವೇ ಸಿಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'About Me shows each link as a card: the label as a small caption, the link below it, and a lift on hover. The closing line sits in a highlighted note.',
        kn: 'ನನ್ನ ಬಗ್ಗೆ ಪುಟದಲ್ಲಿ ಪ್ರತಿಯೊಂದು ಕೊಂಡಿಯೂ ಒಂದು ಚೀಟಿಯಂತೆ ಕಾಣುತ್ತದೆ: ಹೆಸರು ಮೇಲೆ ಸಣ್ಣದಾಗಿ, ಕೊಂಡಿ ಅದರ ಕೆಳಗೆ, ಮೇಲೆ ತಂದಾಗ ಸ್ವಲ್ಪ ಮೇಲೇಳುತ್ತದೆ. ಕೊನೆಯ ಸಾಲು ಎದ್ದುಕಾಣುವ ಟಿಪ್ಪಣಿಯಲ್ಲಿದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The old /now address is gone: Collections lives only at /collections, and its CMS tab at /admin/cms/collections.',
        kn: 'ಹಳೆಯ /now ವಿಳಾಸ ಇನ್ನಿಲ್ಲ: ಸಂಗ್ರಹಗಳು /collections ನಲ್ಲಿ ಮಾತ್ರ ಇದೆ, ಅದರ ಒಳವಿಶಯದ ಬಾಗ /admin/cms/collections ನಲ್ಲಿ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The Now page is renamed Collections and moves to /collections (old /now links still work). It is linked from About Me, and the CMS tab, page title and storage label follow the new name.',
        kn: 'ಈಗ ಪುಟದ ಹೆಸರು ಸಂಗ್ರಹಗಳು ಎಂದಾಗಿದೆ, ಅದು /collections ಗೆ ಹೋಗಿದೆ (ಹಳೆಯ /now ಕೊಂಡಿಗಳೂ ನಡೆಯುತ್ತವೆ). ನನ್ನ ಬಗ್ಗೆ ಪುಟದಲ್ಲಿ ಅದರ ಕೊಂಡಿ ಇದೆ; ಒಳವಿಶಯದ ಬಾಗ, ಪುಟದ ಹೆಸರು ಮತ್ತು ಸಂಗ್ರಹಣೆಯ ಹೆಸರೂ ಹೊಸ ಹೆಸರನ್ನೇ ಬಳಸುತ್ತವೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The Now page is linked from About Me instead of the top menu.',
        kn: 'ಈಗ ಪುಟದ ಕೊಂಡಿ ಮೇಲ್ಗಡೆಯ ಪಟ್ಟಿಯ ಬದಲು ನನ್ನ ಬಗ್ಗೆ ಪುಟದಲ್ಲಿದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'cms',
        en: 'The CMS tabs follow the order of the site’s menu: Home, Projects, Experiences, Research, Blog, Photography, Now, About.',
        kn: 'ಒಳವಿಶಯದ ಬಾಗಗಳು ಈಗ ಜಾಲತಾಣದ ಪಟ್ಟಿಯ ಸಾಲನ್ನೇ ಅನುಸರಿಸುತ್ತವೆ: ಮನೆ, ಯೋಜನೆಗಳು, ಅನುಬವಗಳು, ಸಂಶೋದನೆ, ಮಿಂಬರಹ, ಚಿತ್ರಶಾಲೆ, ಈಗ, ನನ್ನ ಬಗ್ಗೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The programming skills on the home page flow as one row that wraps to the screen width, instead of two fixed half-rows that left the right side empty.',
        kn: 'ಮನೆಪುಟದ ಹಮ್ಮುಗಾರಿಕೆಯ ಕಲಿಕೆಗಳು ಈಗ ಒಂದೇ ಸಾಲಾಗಿ ಹರಿದು ಪರದೆಯ ಅಗಲಕ್ಕೆ ತಕ್ಕಂತೆ ಕೆಳಗಿನ ಸಾಲಿಗೆ ಇಳಿಯುತ್ತವೆ; ಬಲಬದಿಯನ್ನು ಕಾಲಿ ಬಿಡುತ್ತಿದ್ದ ಎರಡು ಅರೆ ಸಾಲುಗಳು ಇನ್ನಿಲ್ಲ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'Every public page now lines up the same way: titles, the line under them, the About and 404 pages and single entries (like the one on Research) are left-aligned and start at the same edge, on phones and wide screens alike. The dictionary no longer sits further in than other pages, and no text is centered or justified any more.',
        kn: 'ಎಲ್ಲರಿಗೂ ಕಾಣುವ ಪುಟಗಳು ಈಗ ಒಂದೇ ತರಹ ಸಾಲುಗೊಂಡಿವೆ: ತಲೆಬರಹಗಳು, ಅವುಗಳ ಕೆಳಗಿನ ಸಾಲು, ನನ್ನ ಬಗ್ಗೆ ಮತ್ತು ೪೦೪ ಪುಟಗಳು, ಹಾಗೂ ಒಂದೇ ಬರಹವಿರುವ ಪಟ್ಟಿಗಳು (ಅರಕೆ ಪುಟದಂತೆ) ಎಡಕ್ಕಿದ್ದು ಒಂದೇ ಅಂಚಿನಿಂದ ಶುರುವಾಗುತ್ತವೆ, ದೂರವಾಣಿಗಳಲ್ಲೂ ಅಗಲವಾದ ಪರದೆಗಳಲ್ಲೂ. ಪದನೆರಕೆ ಇನ್ನು ಉಳಿದ ಪುಟಗಳಿಗಿಂತ ಒಳಗೆ ಸರಿದಿಲ್ಲ, ಮತ್ತು ಯಾವ ಬರಹವೂ ಇನ್ನು ನಡುವಿನಲ್ಲಿಲ್ಲ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'New Now page (/now, in the menu): what I’m reading, learning and building right now, with the date it was last updated. Sections without items stay hidden.',
        kn: 'ಹೊಸ ಈಗ ಪುಟ (/now, ಪಟ್ಟಿಯಲ್ಲಿ): ಈಗ ನಾನು ಓದುತ್ತಿರುವುದು, ಕಲಿಯುತ್ತಿರುವುದು ಮತ್ತು ಕಟ್ಟುತ್ತಿರುವುದು, ಕೊನೆಯದಾಗಿ ಬದಲಿಸಿದ ದಿನದೊಂದಿಗೆ. ಏನೂ ಇಲ್ಲದ ಬಾಗಗಳು ಕಾಣಿಸುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-06',
        area: 'cms',
        en: 'A Now tab in the CMS edits the Now page in both languages: the title, the line under it, and sections of items with optional links, all reorderable. Saving stamps today’s date. The MCP content tools, the sitemap and the storage view know about it too.',
        kn: 'ಒಳವಿಶಯದಲ್ಲಿ ಹೊಸ ಈಗ ಬಾಗವು ಎರಡೂ ನುಡಿಗಳಲ್ಲಿ ಈಗ ಪುಟವನ್ನು ಬದಲಿಸಲು ಬಿಡುತ್ತದೆ: ತಲೆಬರಹ, ಅದರ ಕೆಳಗಿನ ಸಾಲು, ಮತ್ತು ಬೇಕಿದ್ದರೆ ಕೊಂಡಿಯಿರುವ ಬಾಗಗಳು; ಎಲ್ಲವನ್ನೂ ಮೇಲೆ ಕೆಳಗೆ ಸರಿಸಬಹುದು. ಉಳಿಸಿದಾಗ ಇಂದಿನ ದಿನ ಗುರುತಾಗುತ್ತದೆ. MCP, ಜಾಲತಾಣದ ಪುಟಗಳ ಪಟ್ಟಿ ಮತ್ತು ದತ್ತಸಂಚಯದ ಅಳವಡಿಕೆಗಳಲ್ಲೂ ಇದು ಸೇರಿದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The name easter egg now cycles through nine languages, in this order on both sites: Kannada, Telugu, Tamil, Malayalam, Sanskrit, Sinhala, Javanese, Thai and English, where the name is written in IPA.',
        kn: 'ಹೆಸರಿನ ಗುಟ್ಟು ಈಗ ಒಂಬತ್ತು ನುಡಿಗಳನ್ನು ಸುತ್ತುತ್ತದೆ, ಜಾಲತಾಣದ ಎರಡೂ ನುಡಿಗಳಲ್ಲಿ ಇದೇ ಸಾಲಿನಲ್ಲಿ: ಕನ್ನಡ, ತೆಲುಗು, ತಮಿಳು, ಮಲಯಾಳ, ಸಂಸ್ಕ್ರುತ, ಸಿಂಹಳ, ಜಾವಾ, ತಾಯ್ ಮತ್ತು ಆಂಗ್ಲ; ಆಂಗ್ಲದಲ್ಲಿ ಹೆಸರು IPA ಲಿಪಿಯಲ್ಲಿ ಮೂಡುತ್ತದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The name easter egg now runs through 25 languages in one fixed order on both the English and Kannada sites, and translates “I’m” along with the name (Kannada, Telugu, Tamil, Malayalam, Hindi, Marathi, Gujarati, Punjabi, Bengali, Odia, Urdu, Sinhala, Javanese, Thai, Chinese, Japanese, Korean, Russian, Greek, Arabic, Hebrew, Spanish, French and German). Right-to-left lines stay in place.',
        kn: 'ಹೆಸರಿನ ಗುಟ್ಟು ಈಗ ೨೫ ನುಡಿಗಳನ್ನು ಒಂದೇ ಸಾಲಿನಲ್ಲಿ ಸುತ್ತುತ್ತದೆ, ಜಾಲತಾಣದ ಎರಡೂ ನುಡಿಗಳಲ್ಲಿ; ಹೆಸರಿನ ಜೊತೆಗೆ “ನಾನು” ಕೂಡ ಆಯಾ ನುಡಿಗೆ ಬದಲಾಗುತ್ತದೆ. ಬಲದಿಂದ ಎಡಕ್ಕೆ ಬರೆಯುವ ನುಡಿಗಳೂ ಅದೇ ಜಾಗದಲ್ಲಿ ಉಳಿಯುತ್ತವೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'A new easter egg on the home page: click the name next to “I’m” and it steps through other scripts (Kannada, IPA, Latin, Telugu, Devanagari, Tamil, Malayalam and Javanese), in both English and Kannada.',
        kn: 'ಮನೆಪುಟದಲ್ಲಿ ಹೊಸ ಗುಟ್ಟು: “ನಾನು” ಪಕ್ಕದ ಹೆಸರನ್ನು ಒತ್ತಿದರೆ ಅದು ಒಂದರ ಮೇಲೊಂದರಂತೆ ಬೇರೆ ಬೇರೆ ಲಿಪಿಗಳಲ್ಲಿ (ಕನ್ನಡ, ತೆಲುಗು, ದೇವನಾಗರಿ, ತಮಿಳು, ಮಲಯಾಳ, ಜಾವಾ ಮತ್ತು ಇತರವು) ಮೂಡುತ್ತದೆ, ಎರಡೂ ನುಡಿಗಳಲ್ಲಿ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The Research page is tidier: its single entry sits centered under the title, with some room between them.',
        kn: 'ಅರಕೆ ಪುಟ ಈಗ ಅಚ್ಚುಕಟ್ಟಾಗಿದೆ: ಅದರ ಒಂದೇ ಬರಹ ತಲೆಬರಹದ ಕೆಳಗೆ ನಡುವಿನಲ್ಲಿದೆ, ಎರಡರ ನಡುವೆ ತುಸು ಜಾಗವಿದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The little airplane is back in the browser console on the home page.',
        kn: 'ಮನೆಪುಟವನ್ನು ತೆರೆದಾಗ ಜಾಲವೀಕ್ಶಕದ ಒಳನೋಟದಲ್ಲಿ ಪುಟ್ಟ ಬಾನೋಡ ಮತ್ತೆ ಕಾಣಿಸುತ್ತದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'admin',
        en: 'The last white and blue-grey panels in admin (the notes board, the expense history, the monthly plan, the Konami toolbar and others) now use the same warm paper tones as the rest.',
        kn: 'ಆಡಳಿತದಲ್ಲಿ ಉಳಿದಿದ್ದ ಬಿಳಿ ಮತ್ತು ನೀಲಿ-ಬೂದು ತುಣುಕುಗಳೂ (ಟಿಪ್ಪಣಿಗಳ ಹಾಳೆ, ಹಿಂದಿನ ಕರ್ಚುಗಳು, ತಿಂಗಳ ಯೋಜನೆ, ಕೊನಾಮಿಯ ಗುಂಡಿಗಳ ಪಟ್ಟಿ ಮತ್ತು ಇತರವು) ಈಗ ಉಳಿದವುಗಳಂತೆಯೇ ಬೆಚ್ಚನೆಯ ಹಾಳೆಯ ಬಣ್ಣದಲ್ಲಿವೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'On phones, the menu button sits in a slim strip at the top so the page scrolls under it instead of beside it, and the programming skills wrap as small chips instead of a tall column.',
        kn: 'ಸಣ್ಣ ಪರದೆಗಳಲ್ಲಿ ಪಟ್ಟಿಯ ಗುಂಡಿ ಮೇಲ್ಗಡೆಯ ತೆಳುವಾದ ಪಟ್ಟಿಯಲ್ಲಿ ಕೂರುತ್ತದೆ, ಹಾಗಾಗಿ ಪುಟ ಅದರ ಪಕ್ಕದಲ್ಲಲ್ಲ, ಕೆಳಗೆ ಸರಿಯುತ್ತದೆ; ಹಮ್ಮುಗಾರಿಕೆಯ ಕಲಿಕೆಗಳು ಉದ್ದನೆಯ ಕಂಬದ ಬದಲು ಸಣ್ಣ ಚೀಟಿಗಳಾಗಿ ಸಾಲುಗಟ್ಟುತ್ತವೆ.',
    },
    {
        date: '2026-12-06',
        area: 'admin',
        en: 'The admin pages take on the new site colors and font: misty-teal buttons, warm paper surfaces in light mode, deep forest greens in dark mode, a laterite mark on the open tab and the red-and-brass band under the header. Layouts are unchanged.',
        kn: 'ಆಡಳಿತ ಪುಟಗಳು ಜಾಲತಾಣದ ಹೊಸ ಬಣ್ಣ ಮತ್ತು ಅಕ್ಕರಗಳನ್ನು ಪಡೆದಿವೆ: ಮಂಜಿನ ಹಸಿರುನೀಲಿ ಗುಂಡಿಗಳು, ತಿಳಿ ಬಣ್ಣದಲ್ಲಿ ಬೆಚ್ಚನೆಯ ಹಾಳೆಯಂತಹ ಹಿನ್ನೆಲೆ, ಕಪ್ಪು ಬಣ್ಣದಲ್ಲಿ ದಟ್ಟ ಕಾಡಿನ ಹಸಿರು, ತೆರೆದ ಪುಟದ ಮೇಲೆ ಕೆಂಪುಕಲ್ಲಿನ ಗುರುತು ಮತ್ತು ತಲೆಪಟ್ಟಿಯ ಕೆಳಗೆ ಕೆಂಪು-ಹಿತ್ತಾಳೆಯ ಅಂಚು. ಜೋಡಣೆ ಬದಲಾಗಿಲ್ಲ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'Page titles are centered, and the About and 404 pages are centered too, while lists stay left-aligned. The Research page cards are fixed. The light/dark switch and language choice in the footer are stacked. Dictionary entries sit in tidy cards.',
        kn: 'ಪುಟಗಳ ತಲೆಬರಹಗಳು ನಡುವಿನಲ್ಲಿವೆ, ನನ್ನ ಬಗ್ಗೆ ಮತ್ತು ೪೦೪ ಪುಟಗಳೂ ನಡುವಿನಲ್ಲಿವೆ; ಪಟ್ಟಿಗಳು ಎಡಕ್ಕೇ ಉಳಿದಿವೆ. ಅರಕೆ ಪುಟದ ಚೀಟಿಗಳನ್ನು ಸರಿಪಡಿಸಲಾಗಿದೆ. ಅಡಿಬರಹದಲ್ಲಿನ ತಿಳಿ/ಕಪ್ಪು ಗುಂಡಿ ಮತ್ತು ನುಡಿಯ ಆಯ್ಕೆ ಒಂದರ ಮೇಲೊಂದಿವೆ. ಪದನೆರಕೆಯ ಪದಗಳು ಅಚ್ಚುಕಟ್ಟಾದ ಚೀಟಿಗಳಲ್ಲಿವೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The light/dark switch and language choice move from the top menu to the footer, on every screen size, so the menu holds just your name and the page links. The quote on the blog page sits below the title again, spanning the width of the post list. Opening a photo full screen keeps the site colors instead of plain black or white. Projects without a link (such as Northland) now have the same spacing as the rest.',
        kn: 'ತಿಳಿ/ಕಪ್ಪು ಬಣ್ಣದ ಗುಂಡಿ ಮತ್ತು ನುಡಿಯ ಆಯ್ಕೆ ಮೇಲ್ಗಡೆಯ ಪಟ್ಟಿಯಿಂದ ಅಡಿಬರಹಕ್ಕೆ ಹೋಗಿವೆ, ಎಲ್ಲ ಪರದೆಗಳಲ್ಲೂ; ಪಟ್ಟಿಯಲ್ಲಿ ಈಗ ಹೆಸರು ಮತ್ತು ಪುಟಗಳ ಕೊಂಡಿಗಳು ಮಾತ್ರ. ಮಿಂಬರಹ ಪುಟದ ನುಡಿಮುತ್ತು ಮತ್ತೆ ತಲೆಬರಹದ ಕೆಳಗೆ, ಮಿಂಬರಹಗಳ ಪಟ್ಟಿಯಶ್ಟೇ ಅಗಲವಾಗಿ ಇದೆ. ಚಿತ್ರವನ್ನು ಪೂರ್ಣ ಪರದೆಯಲ್ಲಿ ತೆರೆದಾಗ ಬರೀ ಕಪ್ಪು ಅಥವಾ ಬಿಳಿಯ ಬದಲು ಜಾಲತಾಣದ ಬಣ್ಣಗಳೇ ಉಳಿಯುತ್ತವೆ. ಕೊಂಡಿಯಿಲ್ಲದ ಯೋಜನೆಗಳಿಗೂ (ಬಡಗನಾಡಿನಂತೆ) ಈಗ ಉಳಿದವುಗಳಶ್ಟೇ ಜಾಗವಿದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The light/dark switch in the menu is smaller and quieter: an outlined track with a small knob that turns brass when dark mode is on, and a clear outline when reached with the keyboard.',
        kn: 'ಪಟ್ಟಿಯಲ್ಲಿರುವ ತಿಳಿ/ಕಪ್ಪು ಬಣ್ಣದ ಗುಂಡಿ ಈಗ ಚಿಕ್ಕದು ಮತ್ತು ಸೌಮ್ಯ: ಅಂಚುಗೆರೆಯ ದಾರಿಯಲ್ಲಿ ಒಂದು ಸಣ್ಣ ಗುಂಡು, ಕಪ್ಪು ಬಣ್ಣ ಆರಿಸಿದಾಗ ಹಿತ್ತಾಳೆಯ ಬಣ್ಣಕ್ಕೆ ತಿರುಗುತ್ತದೆ, ಮತ್ತು ಕೀಲಿಮಣೆಯಿಂದ ತಲುಪಿದಾಗ ಎದ್ದುಕಾಣುವ ಗೆರೆ ಮೂಡುತ್ತದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'On wider screens, the top of the home page and the blog page now use the full width: the title and intro sit on the left, with the description (home) or the quote (blog) beside them on the right, lined up with the two-column lists below. Phones are unchanged.',
        kn: 'ಅಗಲವಾದ ಪರದೆಗಳಲ್ಲಿ ಮನೆಪುಟ ಮತ್ತು ಮಿಂಬರಹ ಪುಟದ ಮೇಲ್ಬಾಗ ಈಗ ಪೂರ್ತಿ ಅಗಲವನ್ನು ಬಳಸುತ್ತದೆ: ತಲೆಬರಹ ಮತ್ತು ಪರಿಚಯ ಎಡಕ್ಕೆ, ಅದರ ಪಕ್ಕ ಬಲಕ್ಕೆ ವಿವರಣೆ (ಮನೆಪುಟ) ಅಥವಾ ನುಡಿಮುತ್ತು (ಮಿಂಬರಹ), ಕೆಳಗಿನ ಎರಡು ಕಂಬಸಾಲಿನ ಪಟ್ಟಿಗಳಿಗೆ ಹೊಂದಿಕೊಂಡು. ದೂರವಾಣಿಗಳಲ್ಲಿ ಏನೂ ಬದಲಾಗಿಲ್ಲ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The top menu is tidier: your name sits on the left, the page links are grouped on the right, and the light/dark switch and language choice sit together after a thin divider. The page you are on is underlined instead of bold, so the links no longer shift. On medium screens the settings move to a neat second row instead of squeezing the links.',
        kn: 'ಮೇಲ್ಗಡೆಯ ಪಟ್ಟಿ ಈಗ ಅಚ್ಚುಕಟ್ಟಾಗಿದೆ: ಹೆಸರು ಎಡಕ್ಕೆ, ಪುಟಗಳ ಕೊಂಡಿಗಳು ಬಲಕ್ಕೆ ಒಟ್ಟಾಗಿ, ಮತ್ತು ತಿಳಿ/ಕಪ್ಪು ಬಣ್ಣದ ಗುಂಡಿ ಹಾಗೂ ನುಡಿಯ ಆಯ್ಕೆ ಒಂದು ತೆಳು ಗೆರೆಯ ನಂತರ ಜೊತೆಯಾಗಿ ಇವೆ. ನೀವಿರುವ ಪುಟ ದಪ್ಪ ಅಕ್ಶರಗಳ ಬದಲು ಅಡಿಗೆರೆಯಿಂದ ಗುರುತಾಗುತ್ತದೆ, ಹಾಗಾಗಿ ಕೊಂಡಿಗಳು ಸರಿದಾಡುವುದಿಲ್ಲ. ನಡುಗಾತ್ರದ ಪರದೆಗಳಲ್ಲಿ ಅಳವಡಿಕೆಗಳು ಕೊಂಡಿಗಳನ್ನು ಒತ್ತದೆ ಕೆಳಗಿನ ಸಾಲಿಗೆ ಹೋಗುತ್ತವೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The public pages have a new look drawn from the Western Ghats: misty blue-green hills, lime-washed walls, laterite red and brass. The side menu is now a bar along the top (phones keep the slide-out menu), text is set in a new typeface made for both Kannada and English, and projects, research and blog posts are laid out as calm lists. Light or dark mode follows your device until you pick one yourself. No words on the pages have changed. On phones, tapping outside the open menu now closes it.',
        kn: 'ಎಲ್ಲರಿಗೂ ಕಾಣುವ ಪುಟಗಳಿಗೆ ಪಡುವಣ ಗಟ್ಟಗಳಿಂದ ಪಡೆದ ಹೊಸ ನೋಟ: ಮಂಜು ಕವಿದ ನೀಲಿ-ಹಸಿರು ಬೆಟ್ಟಗಳು, ಸುಣ್ಣ ಬಳಿದ ಗೋಡೆಗಳು, ಕೆಂಪುಕಲ್ಲಿನ ಕೆಂಪು ಮತ್ತು ಹಿತ್ತಾಳೆಯ ಬಣ್ಣ. ಪಕ್ಕದ ಪಟ್ಟಿ ಈಗ ಮೇಲ್ಗಡೆಯ ಪಟ್ಟಿಯಾಗಿದೆ (ದೂರವಾಣಿಗಳಲ್ಲಿ ಜಾರುವ ಪಟ್ಟಿಯೇ ಉಳಿದಿದೆ), ಬರಹ ಕನ್ನಡ ಮತ್ತು ಆಂಗ್ಲ ಎರಡಕ್ಕೂ ಮಾಡಿದ ಹೊಸ ಅಕ್ಶರಗಳಲ್ಲಿದೆ, ಮತ್ತು ಯೋಜನೆಗಳು, ಸಂಶೋದನೆ ಮತ್ತು ಮಿಂಬರಹಗಳು ಶಾಂತವಾದ ಪಟ್ಟಿಗಳಾಗಿ ಕಾಣುತ್ತವೆ. ನೀವೇ ಆರಿಸುವವರೆಗೂ ತಿಳಿ ಅಥವಾ ಕಪ್ಪು ಬಣ್ಣ ನಿಮ್ಮ ಸಾದನವನ್ನು ಅನುಸರಿಸುತ್ತದೆ. ಪುಟಗಳ ಯಾವ ಪದವೂ ಬದಲಾಗಿಲ್ಲ. ದೂರವಾಣಿಗಳಲ್ಲಿ ತೆರೆದ ಪಟ್ಟಿಯ ಹೊರಗೆ ಒತ್ತಿದರೆ ಅದು ಮುಚ್ಚುತ್ತದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The public pages go back to their earlier look: the side menu, text sizes, cards, buttons and colors are as they were before today. What stays: every link and button shows a clear outline when reached with the keyboard, animations calm down when the device asks for less motion, dropdowns and other built-in controls follow light and dark mode, the side menu settings never spill out of the menu, and on small screens the menu button no longer covers the name. The admin pages keep their shared look.',
        kn: 'ಎಲ್ಲರಿಗೂ ಕಾಣುವ ಪುಟಗಳು ಮೊದಲಿನಂತೆಯೇ ಕಾಣುತ್ತವೆ: ಪಕ್ಕದ ಪಟ್ಟಿ, ಬರಹದ ಗಾತ್ರ, ಚೀಟಿಗಳು, ಗುಂಡಿಗಳು ಮತ್ತು ಬಣ್ಣಗಳು ಇಂದಿಗಿಂತ ಮೊದಲು ಇದ್ದಂತೆಯೇ ಇವೆ. ಉಳಿದಿರುವವು: ಕೀಲಿಮಣೆಯಿಂದ ತಲುಪಿದಾಗ ಎಲ್ಲ ಕೊಂಡಿಗಳು ಮತ್ತು ಗುಂಡಿಗಳ ಸುತ್ತ ಎದ್ದುಕಾಣುವ ಗೆರೆ ಮೂಡುತ್ತದೆ, ಸಾದನವು ಕಡಿಮೆ ಚಲನೆ ಕೇಳಿದರೆ ಚಲನೆಗಳು ತಣ್ಣಗಾಗುತ್ತವೆ, ಆಯ್ಕೆಗಳ ಪಟ್ಟಿಗಳು ಮತ್ತು ಜಾಲವೀಕ್ಶಕದ ಇತರ ಅಂಶಗಳು ತಿಳಿ ಮತ್ತು ಕಪ್ಪು ಬಣ್ಣಕ್ಕೆ ಹೊಂದುತ್ತವೆ, ಪಕ್ಕದ ಪಟ್ಟಿಯ ಅಳವಡಿಕೆಗಳು ಪಟ್ಟಿಯಿಂದ ಹೊರಚೆಲ್ಲುವುದಿಲ್ಲ, ಮತ್ತು ಚಿಕ್ಕ ಪರದೆಗಳಲ್ಲಿ ಪಟ್ಟಿಯ ಗುಂಡಿ ಇನ್ನು ಹೆಸರನ್ನು ಮುಚ್ಚುವುದಿಲ್ಲ. ಆಡಳಿತ ಪುಟಗಳು ತಮ್ಮ ಒಂದೇ ತರಹದ ನೋಟವನ್ನು ಉಳಿಸಿಕೊಳ್ಳುತ್ತವೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The public pages and the admin pages now share one look. Both use the same colors in light and dark mode (the admin pages drop their bluish dark grays), the same cards, the same title and heading sizes, the same corner rounding, buttons and fields. Text on the public pages is left-aligned and easier to read, the side menu marks the page you are on, its settings no longer get cut off, and every link and button shows a clear outline when reached with the keyboard. Animations calm down when the device asks for less motion.',
        kn: 'ಎಲ್ಲರಿಗೂ ಕಾಣುವ ಪುಟಗಳು ಮತ್ತು ಆಡಳಿತ ಪುಟಗಳು ಈಗ ಒಂದೇ ತರಹ ಕಾಣುತ್ತವೆ. ಎರಡೂ ತಿಳಿ ಮತ್ತು ಕಪ್ಪು ಬಣ್ಣದಲ್ಲಿ ಒಂದೇ ಬಣ್ಣಗಳನ್ನು ಬಳಸುತ್ತವೆ (ಆಡಳಿತ ಪುಟಗಳ ನೀಲಿಗಪ್ಪು ಬೂದು ಬಣ್ಣಗಳು ಇನ್ನಿಲ್ಲ), ಒಂದೇ ತರಹದ ಚೀಟಿಗಳು, ತಲೆಬರಹಗಳ ಒಂದೇ ಗಾತ್ರ, ಮೂಲೆಗಳ ಒಂದೇ ದುಂಡಗೆ, ಗುಂಡಿಗಳು ಮತ್ತು ಬರೆಯುವ ಪೆಟ್ಟಿಗೆಗಳು. ಎಲ್ಲರಿಗೂ ಕಾಣುವ ಪುಟಗಳ ಬರಹ ಈಗ ಎಡಕ್ಕೆ ಹೊಂದಿಸಿದ್ದು ಓದಲು ಸುಲಬ, ಪಕ್ಕದ ಪಟ್ಟಿ ನೀವಿರುವ ಪುಟವನ್ನು ಗುರುತಿಸುತ್ತದೆ, ಅದರ ಅಳವಡಿಕೆಗಳು ಇನ್ನು ಕತ್ತರಿಸಿಹೋಗುವುದಿಲ್ಲ, ಮತ್ತು ಕೀಲಿಮಣೆಯಿಂದ ತಲುಪಿದಾಗ ಎಲ್ಲ ಕೊಂಡಿಗಳು ಮತ್ತು ಗುಂಡಿಗಳ ಸುತ್ತ ಎದ್ದುಕಾಣುವ ಗೆರೆ ಮೂಡುತ್ತದೆ. ಸಾದನವು ಕಡಿಮೆ ಚಲನೆ ಕೇಳಿದರೆ ಚಲನೆಗಳು ತಣ್ಣಗಾಗುತ್ತವೆ.',
    },
    {
        date: '2026-12-06',
        area: 'admin',
        en: 'The keyboard shortcuts list drops its introductory sentence and goes straight to the shortcuts.',
        kn: 'ಸುಲಬ ಕೀಲಿಗಳ ಪಟ್ಟಿಯಲ್ಲಿ ಮೊದಲಿನ ಪರಿಚಯದ ಸಾಲು ಇನ್ನಿಲ್ಲ; ಅದು ನೇರವಾಗಿ ಸುಲಬ ಕೀಲಿಗಳನ್ನು ತೋರಿಸುತ್ತದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'admin',
        en: 'Every admin shortcut now holds Ctrl (Cmd on a Mac), so they work while typing and never fire by accident. Ctrl+/ shows the list, Ctrl+K searches the page, Ctrl+G then a letter jumps to another page, and page actions use Ctrl+Alt: N for new, [ and ] for tabs, S for dashboard settings, F for full screen in Notes. Ctrl+F is left to the browser\'s own Find.',
        kn: 'ಆಡಳಿತದ ಎಲ್ಲ ಸುಲಬ ಕೀಲಿಗಳಲ್ಲೂ ಈಗ Ctrl (ಅಥವಾ ⌘) ಇರುತ್ತದೆ, ಹಾಗಾಗಿ ಬರೆಯುತ್ತಿರುವಾಗಲೂ ಅವು ಕೆಲಸ ಮಾಡುತ್ತವೆ ಮತ್ತು ತಪ್ಪಿ ಒತ್ತಿದರೂ ಏನೂ ಆಗುವುದಿಲ್ಲ. Ctrl+/ ಪಟ್ಟಿಯನ್ನು ತೋರಿಸುತ್ತದೆ, Ctrl+K ಪುಟದಲ್ಲಿ ಹುಡುಕುತ್ತದೆ, Ctrl+G ಆಮೇಲೆ ಒಂದು ಅಕ್ಶರ ಬೇರೆ ಪುಟಕ್ಕೆ ಕರೆದೊಯ್ಯುತ್ತದೆ, ಮತ್ತು ಪುಟದ ಕೆಲಸಗಳಿಗೆ Ctrl+Alt: ಹೊಸದಕ್ಕೆ N, ಬಾಗಗಳಿಗೆ [ ಮತ್ತು ], ಹಲಗೆಯ ಅಳವಡಿಕೆಗಳಿಗೆ S, ಟಿಪ್ಪಣಿಗಳಲ್ಲಿ ಪೂರ್ತಿ ಪರದೆಗೆ F. Ctrl+F ಜಾಲವೀಕ್ಶಕದ ಹುಡುಕಾಟಕ್ಕೇ ಉಳಿದಿದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'admin',
        en: 'Confirmations and warnings across the admin pages now open in the site\'s own dialog instead of the browser pop-up. It matches light and dark mode, follows the site language, labels the button for what it does (Delete, Clear), starts on Cancel for deletes, and Esc closes only the dialog, not the window behind it.',
        kn: 'ಆಡಳಿತ ಪುಟಗಳಲ್ಲಿನ ಕಾತರಿ ಕೇಳುವಿಕೆಗಳು ಮತ್ತು ಎಚ್ಚರಿಕೆಗಳು ಈಗ ಜಾಲವೀಕ್ಶಕದ ಪುಟ್ಟ ಕಿಟಕಿಯ ಬದಲು ಜಾಲತಾಣದ್ದೇ ಕಿಟಕಿಯಲ್ಲಿ ತೆರೆಯುತ್ತವೆ. ಇದು ತಿಳಿ ಮತ್ತು ಕಪ್ಪು ಬಣ್ಣಕ್ಕೆ ಹೊಂದುತ್ತದೆ, ಜಾಲತಾಣದ ನುಡಿಯನ್ನೇ ಬಳಸುತ್ತದೆ, ಗುಂಡಿಯ ಮೇಲೆ ಅದು ಏನು ಮಾಡುತ್ತದೆ ಎಂದು ಬರೆದಿರುತ್ತದೆ (ಅಳಿಸಿ, ತೆರವುಗೊಳಿಸಿ), ಅಳಿಸುವಾಗ ರದ್ದುಮಾಡಿ ಗುಂಡಿಯಿಂದ ಶುರುವಾಗುತ್ತದೆ, ಮತ್ತು Esc ಹಿಂದಿನ ಕಿಟಕಿಯನ್ನಲ್ಲದೆ ಇದನ್ನು ಮಾತ್ರ ಮುಚ್ಚುತ್ತದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'admin',
        en: 'Keyboard shortcuts across the admin pages. Press ? to see them all, grouped by page with the current page first. New: / searches the page, n starts a new task, note, contact or entry, [ and ] switch tabs, g then a letter jumps to another page, f toggles full screen in Notes, s opens the dashboard settings, and Ctrl+S saves a Konami level. The existing Notes and Konami shortcuts work as before and now live in the same list.',
        kn: 'ಆಡಳಿತ ಪುಟಗಳಲ್ಲಿ ಕೀಲಿಮಣೆಯ ಸುಲಬ ಕೀಲಿಗಳು. ಎಲ್ಲವನ್ನೂ ನೋಡಲು ? ಒತ್ತಿ; ಅವು ಪುಟವಾರು ಗುಂಪಾಗಿವೆ, ಈಗಿನ ಪುಟ ಮೊದಲು. ಹೊಸವು: / ಪುಟದಲ್ಲಿ ಹುಡುಕುತ್ತದೆ, n ಹೊಸ ಕೆಲಸ, ಟಿಪ್ಪಣಿ, ನಂಟು ಅಥವಾ ದಾಕಲೆಯನ್ನು ಶುರುಮಾಡುತ್ತದೆ, [ ಮತ್ತು ] ಬಾಗಗಳನ್ನು ಬದಲಿಸುತ್ತವೆ, g ಆಮೇಲೆ ಒಂದು ಅಕ್ಶರ ಬೇರೆ ಪುಟಕ್ಕೆ ಕರೆದೊಯ್ಯುತ್ತದೆ, ಟಿಪ್ಪಣಿಗಳಲ್ಲಿ f ಪೂರ್ತಿ ಪರದೆಯನ್ನು ತೆರೆಯುತ್ತದೆ/ಮುಚ್ಚುತ್ತದೆ, s ಹಲಗೆಯ ಅಳವಡಿಕೆಗಳನ್ನು ತೆರೆಯುತ್ತದೆ, ಮತ್ತು Ctrl+S ಕೊನಮಿ ಹಂತವನ್ನು ಉಳಿಸುತ್ತದೆ. ಟಿಪ್ಪಣಿಗಳು ಮತ್ತು ಕೊನಮಿಯ ಹಳೆಯ ಸುಲಬ ಕೀಲಿಗಳು ಮೊದಲಿನಂತೆಯೇ ಕೆಲಸ ಮಾಡುತ್ತವೆ, ಈಗ ಅದೇ ಪಟ್ಟಿಯಲ್ಲಿವೆ.',
    },
    {
        date: '2026-12-06',
        area: 'notes',
        en: 'Notes can be downloaded as a PDF. Download PDF lays the note out like the pinned note on the dashboard (empty widgets left out, on white, with the title, folder and last-saved time on top) and saves it straight away as an A4 file named after the note, with pages breaking between widgets. Empty notes do not show the button. The note editor\'s top bar is also tidied into groups: Full screen and Download PDF, then Pin, Archive and Delete, then Save note.',
        kn: 'ಟಿಪ್ಪಣಿಗಳನ್ನು ಈಗ ಪಿಡಿಎಫ್ ಆಗಿ ಇಳಿಸಿಕೊಳ್ಳಬಹುದು. ಪಿಡಿಎಫ್ ಇಳಿಸಿಕೊಳ್ಳಿ ಒತ್ತಿದರೆ ಟಿಪ್ಪಣಿಯು ಹಲಗೆಯ ಸಿಕ್ಕಿಸಿದ ಟಿಪ್ಪಣಿಯಂತೆಯೇ (ಕಾಲಿ ತುಣುಕುಗಳಿಲ್ಲದೆ, ಬಿಳಿ ಹಿನ್ನೆಲೆಯಲ್ಲಿ, ಮೇಲೆ ತಲೆಬರಹ, ಕೋಶ ಮತ್ತು ಕೊನೆಯ ಉಳಿಕೆಯ ಹೊತ್ತಿನೊಂದಿಗೆ) ಜೋಡಣೆಯಾಗುತ್ತದೆ, ಮತ್ತು ಟಿಪ್ಪಣಿಯ ಹೆಸರಿನ A4 ಕಡತವಾಗಿ ಕೂಡಲೇ ಇಳಿಯುತ್ತದೆ; ಹಾಳೆಗಳು ತುಣುಕುಗಳ ನಡುವೆ ಮುರಿಯುತ್ತವೆ. ಕಾಲಿ ಟಿಪ್ಪಣಿಗಳಲ್ಲಿ ಈ ಗುಂಡಿ ಕಾಣುವುದಿಲ್ಲ. ಟಿಪ್ಪಣಿ ಸಂಪಾದಕದ ಮೇಲಿನ ಗುಂಡಿಗಳನ್ನೂ ಗುಂಪುಗಳಾಗಿ ಓರಣಗೊಳಿಸಲಾಗಿದೆ: ಪೂರ್ತಿ ಪರದೆ ಮತ್ತು ಪಿಡಿಎಫ್ ಇಳಿಸಿಕೊಳ್ಳಿ, ಬಳಿಕ ಸಿಕ್ಕಿಸಿ, ಪಕ್ಕಕ್ಕಿಡಿ ಮತ್ತು ಅಳಿಸಿ, ಬಳಿಕ ಟಿಪ್ಪಣಿ ಉಳಿಸಿ.',
    },
    {
        date: '2026-12-06',
        area: 'budget',
        en: 'The expense and income search box has a Search caption, so it lines up with the filter captions beside it.',
        kn: 'ಕರ್ಚು ಮತ್ತು ವರಮಾನದ ಹುಡುಕಾಟದ ಪೆಟ್ಟಿಗೆಗೆ ಈಗ ಹುಡುಕಾಟ ಎಂಬ ಹೆಸರಿದೆ, ಹಾಗಾಗಿ ಅದು ಪಕ್ಕದ ಸೋಸುವಿಕೆಗಳ ಹೆಸರುಗಳ ಸಾಲಿಗೆ ಹೊಂದುತ್ತದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'budget',
        en: 'The expense and income search boxes are now a plain text search over the item and category. Filters beside them narrow the list by category (expenses) or income type (income), a date range and an amount range, and Clear filters resets them all.',
        kn: 'ಕರ್ಚು ಮತ್ತು ವರಮಾನದ ಹುಡುಕಾಟದ ಪೆಟ್ಟಿಗೆಗಳು ಈಗ ವಿವರ ಮತ್ತು ಬಗೆಯಲ್ಲಿ ಮಾತ್ರ ಸರಳವಾಗಿ ಹುಡುಕುತ್ತವೆ. ಅವುಗಳ ಪಕ್ಕದ ಸೋಸುವಿಕೆಗಳು ಪಟ್ಟಿಯನ್ನು ಬಗೆ (ಕರ್ಚುಗಳಿಗೆ) ಅಥವಾ ವರಮಾನದ ಮಾದರಿ (ವರಮಾನಕ್ಕೆ), ದಿನಗಳ ನಡುವಿನ ಅವದಿ ಮತ್ತು ಮೊತ್ತದ ಮಿತಿಯಿಂದ ಕಿರಿದಾಗಿಸುತ್ತವೆ; ಸೋಸುವಿಕೆ ತೆರವುಗೊಳಿಸಿ ಎಲ್ಲವನ್ನೂ ಮೊದಲಿನಂತೆ ಮಾಡುತ್ತದೆ.',
    },
    {
        date: '2026-12-06',
        area: 'notes',
        en: 'Clicking a widget\'s own controls works again: flashcards flip on click, and anything clickable inside a widget responds instead of only selecting the widget. Drag a widget from its frame to move it.',
        kn: 'ತುಣುಕಿನ ಒಳಗಿನ ಗುಂಡಿಗಳನ್ನು ಒತ್ತುವುದು ಮತ್ತೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ: ಒತ್ತಿದಾಗ ನೆನಪಿನ ಚೀಟಿಗಳು ತಿರುಗುತ್ತವೆ, ಮತ್ತು ತುಣುಕಿನೊಳಗೆ ಒತ್ತಬಹುದಾದ ಯಾವುದೂ ತುಣುಕನ್ನು ಆಯ್ಕೆ ಮಾಡುವುದಶ್ಟೇ ಅಲ್ಲದೆ ತನ್ನ ಕೆಲಸ ಮಾಡುತ್ತದೆ. ತುಣುಕನ್ನು ಸರಿಸಲು ಅದರ ಅಂಚಿನಿಂದ ಎಳೆಯಿರಿ.',
    },
    {
        date: '2026-12-06',
        area: 'notes',
        en: 'The Text styling row has Left, Center and Right buttons. They align the selected text in a text widget, or a whole heading widget. Everything is left-aligned unless you change it, and headings on pinned notes are no longer centered.',
        kn: 'ಬರಹದ ಬಗೆಯ ಸಾಲಿನಲ್ಲಿ ಈಗ ಎಡ, ನಡು ಮತ್ತು ಬಲ ಗುಂಡಿಗಳಿವೆ. ಇವು ಬರಹದ ತುಣುಕಿನಲ್ಲಿ ಆಯ್ದ ಬರಹವನ್ನು ಅಥವಾ ಇಡೀ ತಲೆಬರಹದ ತುಣುಕನ್ನು ಆ ಕಡೆಗೆ ಸರಿಸುತ್ತವೆ. ನೀವು ಬದಲಿಸದಿದ್ದರೆ ಎಲ್ಲವೂ ಎಡಕ್ಕೆ ಇರುತ್ತದೆ, ಮತ್ತು ಸಿಕ್ಕಿಸಿದ ಟಿಪ್ಪಣಿಗಳ ತಲೆಬರಹಗಳು ಇನ್ನು ನಡುವಿನಲ್ಲಿ ಬರುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-06',
        area: 'mcp',
        en: 'The site\'s page list is now in the API and MCP: /api/site/pages returns the same pages as the sitemap as JSON (admin pages included when signed in), and the new list_site_pages tool lets AI apps look up any page\'s address.',
        kn: 'ಜಾಲತಾಣದ ಪುಟಗಳ ಪಟ್ಟಿ ಈಗ API ಮತ್ತು MCPಯಲ್ಲೂ ಇದೆ: /api/site/pages ಮಿಂಪುಟಗಳ ಪಟ್ಟಿಯಲ್ಲಿರುವ ಪುಟಗಳನ್ನೇ JSON ಆಗಿ ಕೊಡುತ್ತದೆ (ಒಳಬಂದಿದ್ದರೆ ಆಡಳಿತದ ಪುಟಗಳೂ ಸೇರಿ), ಮತ್ತು ಹೊಸ list_site_pages ಉಪಕರಣದಿಂದ AI ಆಪ್‌ಗಳು ಯಾವುದೇ ಪುಟದ ಏ.ಸಂ.ಸ್ತ.ವನ್ನು ಹುಡುಕಬಹುದು.',
    },
    {
        date: '2026-12-06',
        area: 'notes',
        en: 'Every note widget now shares one layout: an optional title on the left, its controls on the right, and content that scrolls instead of being cut off. Widgets match in light and dark mode, and blank titles or fields no longer leave odd gaps.',
        kn: 'ಟಿಪ್ಪಣಿಯ ಎಲ್ಲಾ ತುಣುಕುಗಳೂ ಈಗ ಒಂದೇ ವಿನ್ಯಾಸದಲ್ಲಿವೆ: ಎಡಕ್ಕೆ ಬೇಕಿದ್ದರೆ ತಲೆಬರಹ, ಬಲಕ್ಕೆ ಅದರ ಹಿಡಿತಗಳು, ಮತ್ತು ಒಳಗಿನದು ಕತ್ತರಿಸಿಹೋಗುವ ಬದಲು ಸರಿಯುತ್ತದೆ. ತಿಳಿ ಮತ್ತು ಕಪ್ಪು ಬಣ್ಣದಲ್ಲಿ ತುಣುಕುಗಳು ಒಂದೇ ಹಾಗೆ ಕಾಣುತ್ತವೆ, ಮತ್ತು ಕಾಲಿ ತಲೆಬರಹ ಅಥವಾ ಕಾಲಿ ಜಾಗಗಳು ಇನ್ನು ವಿಚಿತ್ರ ಕಾಲಿ ಜಾಗ ಬಿಡುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-06',
        area: 'notes',
        en: 'The checklist widget can be edited again: type in items, add them with + or Enter, and remove them. It shows how many are done. The timeline widget is back, with milestones you can add, edit and mark as started or done.',
        kn: 'ಪರಿಶೀಲನಾ ಪಟ್ಟಿಯನ್ನು ಮತ್ತೆ ತಿದ್ದಬಹುದು: ಅಂಶಗಳನ್ನು ಬರೆಯಿರಿ, + ಅಥವಾ Enter ಒತ್ತಿ ಸೇರಿಸಿ, ಮತ್ತು ತೆಗೆದುಹಾಕಿ. ಎಶ್ಟು ಮುಗಿದಿವೆ ಎಂದು ತೋರಿಸುತ್ತದೆ. ಕಾಲರೇಕೆಯ ತುಣುಕು ಮರಳಿ ಬಂದಿದೆ: ಮೈಲಿಗಲ್ಲುಗಳನ್ನು ಸೇರಿಸಿ, ತಿದ್ದಿ, ಮತ್ತು ನಡೆಯುತ್ತಿದೆ ಅಥವಾ ಮುಗಿದಿದೆ ಎಂದು ಗುರುತಿಸಿ.',
    },
    {
        date: '2026-12-06',
        area: 'notes',
        en: 'New quality-of-life touches for note widgets. Enter adds a list item and Backspace on an empty one removes it. Double-clicking a widget\'s resize corner fits its height to the content. Adding table rows grows the widget, and Tab indents in code. Lists, checklists and charts start at a size that fits, and code blocks and tables can have an optional title.',
        kn: 'ಟಿಪ್ಪಣಿಯ ತುಣುಕುಗಳಿಗೆ ಹೊಸ ಅನುಕೂಲಗಳು. Enter ಒತ್ತಿದರೆ ಪಟ್ಟಿಗೆ ಹೊಸ ಅಂಶ ಸೇರುತ್ತದೆ, ಕಾಲಿ ಅಂಶದಲ್ಲಿ Backspace ಒತ್ತಿದರೆ ಅದು ತೆಗೆದುಹೋಗುತ್ತದೆ. ತುಣುಕಿನ ಅಳತೆಯ ಮೂಲೆಯನ್ನು ಎರಡು ಬಾರಿ ಒತ್ತಿದರೆ ಅದರ ಎತ್ತರ ಒಳಗಿನದಕ್ಕೆ ಹೊಂದಿಕೊಳ್ಳುತ್ತದೆ. ಕೋಶ್ಟಕಕ್ಕೆ ಅಡ್ಡಸಾಲು ಸೇರಿಸಿದರೆ ತುಣುಕು ದೊಡ್ಡದಾಗುತ್ತದೆ, ಮತ್ತು ಸಂಕೇತದಲ್ಲಿ Tab ಒಳಸರಿಸುತ್ತದೆ. ಪಟ್ಟಿ, ಪರಿಶೀಲನಾ ಪಟ್ಟಿ ಮತ್ತು ನಕ್ಶೆಗಳು ಹೊಂದುವ ಅಳತೆಯಲ್ಲಿ ಶುರುವಾಗುತ್ತವೆ, ಮತ್ತು ಸಂಕೇತದ ತುಣುಕು ಹಾಗೂ ಕೋಶ್ಟಕಕ್ಕೆ ಬೇಕಿದ್ದರೆ ತಲೆಬರಹ ಕೊಡಬಹುದು.',
    },
    {
        date: '2026-12-06',
        area: 'notes',
        en: 'The Widgets, Text styling and Options rows above a note now line up under one label column, and their buttons share a single size and style. Undo, Redo and Paste are no longer in capitals.',
        kn: 'ಟಿಪ್ಪಣಿಯ ಮೇಲಿರುವ ತುಣುಕುಗಳು, ಬರಹದ ಶೈಲಿ ಮತ್ತು ಆಯ್ಕೆಗಳ ಸಾಲುಗಳು ಈಗ ಒಂದೇ ಹೆಸರಿನ ಲಂಬಸಾಲಿನ ಅಡಿಯಲ್ಲಿ ಸರಿಯಾಗಿ ಹೊಂದಿಕೊಂಡಿವೆ, ಮತ್ತು ಅವುಗಳ ಗುಂಡಿಗಳು ಒಂದೇ ಅಳತೆ ಮತ್ತು ಶೈಲಿಯಲ್ಲಿವೆ.',
    },
    {
        date: '2026-12-06',
        area: 'dashboard',
        en: 'Pinned notes on the dashboard now show every widget as read-only, with no stray edit boxes, and leave out widgets that are empty, closing the space they took. Linked-note widgets show the note they point to, and code blocks show their code.',
        kn: 'ಹಲಗೆಯಲ್ಲಿ ಸಿಕ್ಕಿಸಿದ ಟಿಪ್ಪಣಿಗಳು ಈಗ ಎಲ್ಲಾ ತುಣುಕುಗಳನ್ನು ಓದಲು ಮಾತ್ರ ತೋರಿಸುತ್ತವೆ, ತಿದ್ದುವ ಪೆಟ್ಟಿಗೆಗಳಿಲ್ಲದೆ, ಮತ್ತು ಕಾಲಿ ತುಣುಕುಗಳನ್ನು ಬಿಟ್ಟು ಅವು ಹಿಡಿದಿದ್ದ ಜಾಗವನ್ನು ಮುಚ್ಚುತ್ತವೆ. ನಂಟಿನ ಟಿಪ್ಪಣಿಯ ತುಣುಕು ಅದು ತೋರಿಸುವ ಟಿಪ್ಪಣಿಯನ್ನು ತೋರಿಸುತ್ತದೆ, ಮತ್ತು ಸಂಕೇತದ ತುಣುಕುಗಳು ತಮ್ಮ ಸಂಕೇತವನ್ನು ತೋರಿಸುತ್ತವೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'When you are signed in as admin, /sitemap.xml also lists the admin pages, including each content and budget tab. Search engines and visitors still see only the public pages.',
        kn: 'ಆಡಳಿತಗಾರರಾಗಿ ಒಳಬಂದಿದ್ದರೆ, /sitemap.xml ಈಗ ಆಡಳಿತದ ಪುಟಗಳನ್ನೂ ಪಟ್ಟಿಮಾಡುತ್ತದೆ, ಒಳವಿಶಯ ಮತ್ತು ಮುಂಗಡಪತ್ರದ ಪ್ರತಿ ಬಾಗವನ್ನೂ ಸೇರಿಸಿ. ಹುಡುಕುವ ಯಂತ್ರಗಳಿಗೆ ಮತ್ತು ನೋಡುಗರಿಗೆ ಎಲ್ಲರಿಗೂ ಕಾಣುವ ಪುಟಗಳು ಮಾತ್ರ ಕಾಣುತ್ತವೆ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'Opening a Substack post\'s address on this site (such as /blog/shanti) now takes you straight to the post on Substack instead of a blank page with only the title. The sitemap no longer lists these posts.',
        kn: 'ಸಬ್‌ಸ್ಟಾಕ್ ಮಿಂಬರಹದ ಏ.ಸಂ.ಸ್ತ.ವನ್ನು ಈ ಜಾಲತಾಣದಲ್ಲಿ ತೆರೆದರೆ (/blog/shanti ಹಾಗೆ) ಈಗ ತಲೆಬರಹ ಮಾತ್ರ ಇರುವ ಕಾಲಿ ಪುಟದ ಬದಲು ನೇರವಾಗಿ ಸಬ್‌ಸ್ಟಾಕ್‌ನಲ್ಲಿರುವ ಮಿಂಬರಹಕ್ಕೆ ಕರೆದೊಯ್ಯುತ್ತದೆ. ಮಿಂಪುಟಗಳ ಪಟ್ಟಿಯಲ್ಲಿ ಈ ಮಿಂಬರಹಗಳು ಇನ್ನು ಇಲ್ಲ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The sitemap now lists only each page\'s address and, for posts, when it last changed. The priority and update-frequency hints are gone, since search engines ignore them.',
        kn: 'ಮಿಂಪುಟಗಳ ಪಟ್ಟಿಯಲ್ಲಿ ಈಗ ಪ್ರತಿ ಪುಟದ ಏ.ಸಂ.ಸ್ತ. ಮತ್ತು, ಮಿಂಬರಹಗಳಿಗೆ, ಕೊನೆಯ ಬಾರಿ ಮಾರ್ಪಾಡಾದ ದಿನ ಮಾತ್ರ ಇದೆ. ಆದ್ಯತೆ ಮತ್ತು ಎಶ್ಟು ಬಾರಿ ಮಾರ್ಪಾಡಾಗುತ್ತದೆ ಎಂಬ ಸುಳಿವುಗಳನ್ನು ತೆಗೆಯಲಾಗಿದೆ, ಏಕೆಂದರೆ ಹುಡುಕುವ ಯಂತ್ರಗಳು ಅವನ್ನು ಬಳಸುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-06',
        area: 'site',
        en: 'The site now has a sitemap at /sitemap.xml for search engines, listing every public page along with each public blog post and research article. A new robots.txt points to it and keeps the admin pages out of search results.',
        kn: 'ಜಾಲತಾಣದಲ್ಲಿ ಈಗ ಹುಡುಕುವ ಯಂತ್ರಗಳಿಗಾಗಿ /sitemap.xml ಇದೆ: ಎಲ್ಲರಿಗೂ ಕಾಣುವ ಎಲ್ಲಾ ಮಿಂಪುಟಗಳು, ಹಾಗೂ ಪ್ರತಿ ಮಿಂಬರಹ ಮತ್ತು ಸಂಶೋದನೆಯ ಲೇಖನದ ಪಟ್ಟಿ. ಹೊಸ robots.txt ಈ ಪಟ್ಟಿಯ ಕಡೆ ತೋರಿಸುತ್ತದೆ ಮತ್ತು ಆಡಳಿತದ ಪುಟಗಳನ್ನು ಹುಡುಕಾಟದಲ್ಲಿ ಬರದಂತೆ ಇಡುತ್ತದೆ.',
    },
    // 2026-12-05
    {
        date: '2026-12-05',
        area: 'networking',
        en: 'An open contact card now takes two columns instead of the whole row, and the other cards fill in around it.',
        kn: 'ತೆರೆದ ಸಂಪರ್ಕದ ಚೀಟಿ ಈಗ ಇಡೀ ಅಡ್ಡಸಾಲಿನ ಬದಲು ಎರಡು ಲಂಬಸಾಲುಗಳನ್ನು ಮಾತ್ರ ತೆಗೆದುಕೊಳ್ಳುತ್ತದೆ, ಉಳಿದ ಚೀಟಿಗಳು ಅದರ ಸುತ್ತ ತುಂಬಿಕೊಳ್ಳುತ್ತವೆ.',
    },
    {
        date: '2026-12-05',
        area: 'networking',
        en: 'An open contact card now has a history panel down its right side, with past interactions as a timeline and a button to close it. The empty footer and gap are gone.',
        kn: 'ತೆರೆದ ಸಂಪರ್ಕದ ಚೀಟಿಯ ಬಲಬದಿಯಲ್ಲಿ ಈಗ ಹಿಂದಿನ ಮಾತುಕತೆಗಳ ಬಾಗ ಇದೆ: ಮಾತುಕತೆಗಳು ಹೊತ್ತಿನ ಸಾಲಿನಂತೆ ಕಾಣುತ್ತವೆ, ಮತ್ತು ಮುಚ್ಚಲು ಒಂದು ಗುಂಡಿ ಇದೆ. ಕಾಲಿ ಅಡಿಪಟ್ಟಿ ಮತ್ತು ನಡುವಿನ ಕಾಲಿ ಜಾಗ ಇನ್ನಿಲ್ಲ.',
    },
    // 2026-12-04
    {
        date: '2026-12-04',
        area: 'budget',
        en: 'The planner\'s spending summary no longer shows a count next to each category, just the bar and the total.',
        kn: 'ಹಮ್ಮುಗೆಯ ಕರ್ಚಿನ ಸಾರಾಂಶದಲ್ಲಿ ಪ್ರತಿ ಬಗೆಯ ಪಕ್ಕ ಈಗ ಎಣಿಕೆ ಇಲ್ಲ, ಪಟ್ಟಿ ಮತ್ತು ಒಟ್ಟು ಮಾತ್ರ.',
    },
    {
        date: '2026-12-04',
        area: 'budget',
        en: 'In the budget planner, planned expenses now come right after the month\'s budget, above the forecast and spending summary.',
        kn: 'ಮುಂಗಡಪತ್ರದ ಹಮ್ಮುಗೆಯಲ್ಲಿ ಹಮ್ಮಿದ ಕರ್ಚುಗಳು ಈಗ ತಿಂಗಳ ಮುಂಗಡಪತ್ರದ ಕೂಡಲೇ, ಮುನ್ಸೂಚನೆ ಮತ್ತು ಕರ್ಚಿನ ಸಾರಾಂಶಕ್ಕಿಂತ ಮೇಲೆ ಬರುತ್ತವೆ.',
    },
    {
        date: '2026-12-04',
        area: 'budget',
        en: 'The budget planner forecasts the current month\'s total from your spending pace so far, and shows how much you can still spend each day. Each month also has a spending summary: totals by category and the largest expenses, with the full list one click away.',
        kn: 'ಮುಂಗಡಪತ್ರದ ಹಮ್ಮುಗೆ ಈಗ ಇಲ್ಲಿಯವರೆಗಿನ ಕರ್ಚಿನ ವೇಗದಿಂದ ಈ ತಿಂಗಳ ಒಟ್ಟು ಕರ್ಚಿನ ಮುನ್ಸೂಚನೆ ನೀಡುತ್ತದೆ, ಮತ್ತು ದಿನಕ್ಕೆ ಇನ್ನೂ ಎಶ್ಟು ಕರ್ಚು ಮಾಡಬಹುದು ಎಂದು ತೋರಿಸುತ್ತದೆ. ಪ್ರತಿ ತಿಂಗಳಿಗೂ ಕರ್ಚಿನ ಸಾರಾಂಶ ಇದೆ: ಬಗೆವಾರು ಒಟ್ಟು ಮತ್ತು ದೊಡ್ಡ ಕರ್ಚುಗಳು, ಹಾಗೂ ಒಂದೇ ಒತ್ತಿನಲ್ಲಿ ಪೂರ್ತಿ ಪಟ್ಟಿ.',
    },
    {
        date: '2026-12-04',
        area: 'budget',
        en: 'The Planner tab now comes before Statistics.',
        kn: 'ಮುಂಗಡಪತ್ರದಲ್ಲಿ ಹಮ್ಮುಗೆ ಈಗ ಅಂಕಿಅಂಶಗಳಿಗಿಂತ ಮೊದಲು ಬರುತ್ತದೆ.',
    },
    {
        date: '2026-12-04',
        area: 'mcp',
        en: 'Apps connected through MCP can now manage reminders and sub-tasks, correct or delete budget entries, read the budget page\'s figures and the budget plan, edit or delete logged conversations, delete contacts, and link tasks to contacts. The daily briefing now includes upcoming reminders.',
        kn: 'MCP ಮೂಲಕ ಜೋಡಿಸಿದ ತಂತ್ರಾಂಶಗಳು ಈಗ ನೆನಪುಗಳು ಮತ್ತು ಸಣ್ಣ ಕೆಲಸಗಳನ್ನು ನೋಡಿಕೊಳ್ಳಬಹುದು, ಮುಂಗಡಪತ್ರದ ದಾಕಲೆಗಳನ್ನು ಸರಿಪಡಿಸಬಹುದು ಅಥವಾ ಅಳಿಸಬಹುದು, ಮುಂಗಡಪತ್ರ ಪುಟದ ಎಣಿಕೆಗಳನ್ನು ಮತ್ತು ಮುಂಗಡಪತ್ರದ ಯೋಜನೆಯನ್ನು ಓದಬಹುದು, ಬರೆದಿಟ್ಟ ಮಾತುಕತೆಗಳನ್ನು ಬದಲಿಸಬಹುದು ಅಥವಾ ಅಳಿಸಬಹುದು, ನಂಟುಗಳನ್ನು ಅಳಿಸಬಹುದು, ಮತ್ತು ಕೆಲಸಗಳನ್ನು ನಂಟುಗಳಿಗೆ ಜೋಡಿಸಬಹುದು. ದಿನದ ಸಾರಾಂಶದಲ್ಲಿ ಈಗ ಮುಂಬರುವ ನೆನಪುಗಳೂ ಇರುತ್ತವೆ.',
    },
    {
        date: '2026-12-04',
        area: 'admin',
        en: 'The changelog is no longer in the admin menu; it is still at /admin/changelog. The admin "page not found" page now sits in a tidy card.',
        kn: 'ಮಾರ್ಪಾಡುಗಳ ಪಟ್ಟಿ ಈಗ ಆಡಳಿತದ ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲ; ಅದು /admin/changelog ವಿಳಾಸದಲ್ಲಿ ಇನ್ನೂ ಇದೆ. ಆಡಳಿತದ "ಪುಟ ಸಿಗಲಿಲ್ಲ" ಪುಟ ಈಗ ಅಚ್ಚುಕಟ್ಟಾದ ಚೌಕಟ್ಟಿನಲ್ಲಿ ಕಾಣುತ್ತದೆ.',
    },
    {
        date: '2026-12-04',
        area: 'admin',
        en: 'The changelog page is easier to scan: a colored dot for each area, counts on every filter and day, and a lighter list.',
        kn: 'ಮಾರ್ಪಾಡುಗಳ ಪಟ್ಟಿಯ ಪುಟವನ್ನು ಈಗ ಸುಲಬವಾಗಿ ಓದಬಹುದು: ಪ್ರತಿ ಬಾಗಕ್ಕೂ ಒಂದು ಬಣ್ಣದ ಚುಕ್ಕೆ, ಪ್ರತಿ ಸೋಸಿ ಮತ್ತು ದಿನದ ಪಕ್ಕ ಎಣಿಕೆ, ಮತ್ತು ಹಗುರವಾದ ಪಟ್ಟಿ.',
    },
    {
        date: '2026-12-04',
        area: 'admin',
        en: 'An admin address that does not exist now shows an admin "page not found" page with links to every admin page, instead of the public site\'s error page.',
        kn: 'ಇಲ್ಲದ ಆಡಳಿತ ವಿಳಾಸಕ್ಕೆ ಹೋದರೆ ಈಗ ಎಲ್ಲರಿಗೂ ಕಾಣುವ ಜಾಲತಾಣದ ತಪ್ಪು ಪುಟದ ಬದಲು, ಎಲ್ಲಾ ಆಡಳಿತ ಪುಟಗಳ ಕೊಂಡಿಗಳಿರುವ ಆಡಳಿತದ "ಪುಟ ಸಿಗಲಿಲ್ಲ" ಪುಟ ಕಾಣುತ್ತದೆ.',
    },
    {
        date: '2026-12-04',
        area: 'site',
        en: 'After an update, the first visit now loads the new version of the site. Before, it could load the previous version until the page was reloaded.',
        kn: 'ಜಾಲತಾಣ ಹೊಸದಾದ ಮೇಲೆ ಮೊದಲ ಬಾರಿ ತೆರೆದಾಗಲೇ ಈಗ ಹೊಸ ಆವೃತ್ತಿ ಬರುತ್ತದೆ. ಮೊದಲು, ಪುಟವನ್ನು ಮತ್ತೆ ತೆರೆಯುವವರೆಗೆ ಹಳೆಯ ಆವೃತ್ತಿ ಬರಬಹುದಿತ್ತು.',
    },
    {
        date: '2026-12-04',
        area: 'mcp',
        en: 'Apps connected through MCP now save through the same checks as the website, so contacts, budget entries and notes added from them show up correctly. New tools update contacts and show month-by-month budget trends.',
        kn: 'MCP ಮೂಲಕ ಜೋಡಿಸಿದ ತಂತ್ರಾಂಶಗಳು ಈಗ ಜಾಲತಾಣದ ಅದೇ ಒರೆಹಚ್ಚುವಿಕೆಗಳ ಮೂಲಕ ಮಾಹಿತಿ ಉಳಿಸುತ್ತವೆ, ಹಾಗಾಗಿ ಅವುಗಳಿಂದ ಸೇರಿಸಿದ ನಂಟುಗಳು, ಮುಂಗಡಪತ್ರದ ದಾಕಲೆಗಳು ಮತ್ತು ಟಿಪ್ಪಣಿಗಳು ಸರಿಯಾಗಿ ಕಾಣುತ್ತವೆ. ನಂಟುಗಳನ್ನು ಬದಲಿಸುವ ಮತ್ತು ತಿಂಗಳುವಾರು ಮುಂಗಡಪತ್ರವನ್ನು ತೋರಿಸುವ ಹೊಸ ಸಾದನಗಳನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },
    {
        date: '2026-12-04',
        area: 'admin',
        en: 'Behind-the-scenes cleanup: every admin page now gets its data from one consistent set of addresses, and old unused parts were removed.',
        kn: 'ಒಳಗಿನ ಸ್ವಚ್ಚತೆ: ಆಡಳಿತದ ಪ್ರತಿಯೊಂದು ಪುಟವೂ ಈಗ ಒಂದೇ ಬಗೆಯ ವಿಳಾಸಗಳಿಂದ ಮಾಹಿತಿ ಪಡೆಯುತ್ತದೆ, ಮತ್ತು ಬಳಕೆಯಲ್ಲಿರದ ಹಳೆಯ ಬಾಗಗಳನ್ನು ತೆಗೆದುಹಾಕಲಾಯಿತು.',
    },
    {
        date: '2026-12-04',
        area: 'admin',
        en: 'Added this changelog page.',
        kn: 'ಈ ಮಾರ್ಪಾಡುಗಳ ಪಟ್ಟಿಯ ಪುಟವನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },
    {
        date: '2026-12-04',
        area: 'dashboard',
        en: 'Removed the AI assistant.',
        kn: 'ಕೃತಕ ಬುದ್ದಿಮತ್ತೆಯ ಸಹಾಯಕನನ್ನು ತೆಗೆದುಹಾಕಲಾಯಿತು.',
    },
    {
        date: '2026-12-04',
        area: 'data',
        en: 'Database settings list every collection in use, with up-to-date names and categories.',
        kn: 'ದತ್ತಸಂಚಯದ ಅಳವಡಿಕೆಗಳಲ್ಲಿ ಬಳಕೆಯಲ್ಲಿರುವ ಎಲ್ಲಾ ಸಂಗ್ರಹಗಳೂ ಸರಿಯಾದ ಹೆಸರು ಮತ್ತು ಬಗೆಗಳೊಂದಿಗೆ ಕಾಣುತ್ತವೆ.',
    },
    {
        date: '2026-12-04',
        area: 'data',
        en: 'Restores are prepared and checked on the side before they replace anything, backups download in pages, and every backup file is checked for damage.',
        kn: 'ಮರಳಿ ತರುವ ಮಾಹಿತಿಯನ್ನು ಮೊದಲು ಬೇರೆಡೆ ಸಿದ್ದಪಡಿಸಿ ಒರೆಹಚ್ಚಿದ ಮೇಲೆಯೇ ಹಳೆಯದರ ಜಾಗಕ್ಕೆ ತರಲಾಗುತ್ತದೆ, ಉಳಿಸಿಟ್ಟ ಪ್ರತಿಗಳು ತುಣುಕುಗಳಾಗಿ ಇಳಿಯುತ್ತವೆ, ಮತ್ತು ಪ್ರತಿಯೊಂದು ಕಡತವೂ ಹಾಳಾಗಿಲ್ಲ ಎಂದು ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-04',
        area: 'data',
        en: 'Sign-in tokens for connected apps are left out of backups unless you choose to include them.',
        kn: 'ನೀವು ಆರಿಸದ ಹೊರತು ಜೋಡಿಸಿದ ತಂತ್ರಾಂಶಗಳ ಪ್ರವೇಶ ಚೀಟಿಗಳನ್ನು ಉಳಿಸಿಟ್ಟ ಪ್ರತಿಯಲ್ಲಿ ಸೇರಿಸುವುದಿಲ್ಲ.',
    },
    {
        date: '2026-12-04',
        area: 'data',
        en: 'Backups carry a format version, and older backup files are upgraded automatically when restored.',
        kn: 'ಉಳಿಸಿಟ್ಟ ಪ್ರತಿಗಳಿಗೆ ಈಗ ಆವೃತ್ತಿ ಸಂಕ್ಯೆ ಇದೆ, ಮತ್ತು ಹಳೆಯ ಪ್ರತಿಗಳನ್ನು ಮರಳಿ ತರುವಾಗ ಅವು ತಾನಾಗಿಯೇ ಹೊಸ ರೂಪಕ್ಕೆ ಬದಲಾಗುತ್ತವೆ.',
    },
    {
        date: '2026-12-04',
        area: 'todo',
        en: 'The Pending count leaves out tasks scheduled for a later day.',
        kn: '"ಬಾಕಿ ಇವೆ" ಎಣಿಕೆಯಲ್ಲಿ ಮುಂದಿನ ದಿನಕ್ಕೆ ನಿಗದಿಯಾದ ಕೆಲಸಗಳನ್ನು ಸೇರಿಸುವುದಿಲ್ಲ.',
    },

    // 2026-12-02
    {
        date: '2026-12-02',
        area: 'networking',
        en: 'Open contact cards are tidier: notes fill the space, and long notes fold behind Show more.',
        kn: 'ತೆರೆದ ನಂಟಿನ ಚೀಟಿಗಳು ಅಚ್ಚುಕಟ್ಟಾಗಿವೆ: ಟಿಪ್ಪಣಿಗಳು ಜಾಗವನ್ನು ತುಂಬುತ್ತವೆ, ಉದ್ದದ ಟಿಪ್ಪಣಿಗಳು "ಇನ್ನಶ್ಟು ತೋರಿಸಿ" ಹಿಂದೆ ಮಡಚಿಕೊಳ್ಳುತ್ತವೆ.',
    },

    // 2026-12-01
    {
        date: '2026-12-01',
        area: 'dashboard',
        en: 'Notifications can be marked as read. Contacts getting cold come back 30 days after being marked read, and the Show read choice is remembered.',
        kn: 'ಸೂಚನೆಗಳನ್ನು ಓದಿದೆ ಎಂದು ಗುರುತಿಸಬಹುದು. ಓದಿದೆ ಎಂದು ಗುರುತಿಸಿದ, ತುಂಬಾ ದಿನದಿಂದ ಮಾತಾಡದ ನಂಟುಗಳು ೩೦ ದಿನಗಳ ಬಳಿಕ ಮತ್ತೆ ಕಾಣುತ್ತವೆ, ಮತ್ತು ಓದಿದವುಗಳನ್ನು ತೋರಿಸುವ ಆಯ್ಕೆಯನ್ನು ನೆನಪಿಡಲಾಗುತ್ತದೆ.',
    },
    {
        date: '2026-12-01',
        area: 'dashboard',
        en: 'Added the Notifications widget: tasks, reminders, follow-ups, contacts getting cold and budget alerts in one list.',
        kn: 'ಸೂಚನೆಗಳ ತುಣುಕನ್ನು ಸೇರಿಸಲಾಯಿತು: ಕೆಲಸಗಳು, ನೆನಪುಗಳು, ಮರುಸಂಪರ್ಕಗಳು, ತುಂಬಾ ದಿನದಿಂದ ಮಾತಾಡದ ನಂಟುಗಳು ಮತ್ತು ಮುಂಗಡಪತ್ರದ ಎಚ್ಚರಿಕೆಗಳು ಒಂದೇ ಪಟ್ಟಿಯಲ್ಲಿ.',
    },
    {
        date: '2026-12-01',
        area: 'dashboard',
        en: 'Added reminders for one-time and recurring dates (birthdays, payments, appointments), with a manager that lists them by month and can be searched.',
        kn: 'ಒಮ್ಮೆ ಬರುವ ಮತ್ತು ಮರುಕಳಿಸುವ ದಿನಗಳಿಗೆ (ಹುಟ್ಟುಹಬ್ಬಗಳು, ಪಾವತಿಗಳು, ಬೇಟಿಗಳು) ನೆನಪುಗಳನ್ನು ಸೇರಿಸಲಾಯಿತು; ಅವನ್ನು ತಿಂಗಳುವಾರು ಪಟ್ಟಿಮಾಡಿ ಹುಡುಕಬಹುದು.',
    },
    {
        date: '2026-12-01',
        area: 'todo',
        en: 'Task board columns always show, even when empty.',
        kn: 'ಕೆಲಸಗಳ ಹಲಗೆಯ ಲಂಬಸಾಲುಗಳು ಕಾಲಿಯಿದ್ದರೂ ಯಾವಾಗಲೂ ಕಾಣುತ್ತವೆ.',
    },
    {
        date: '2026-12-01',
        area: 'networking',
        en: 'An expanded contact card spans the full row and shows the full notes while its history is open.',
        kn: 'ಹಿಗ್ಗಿಸಿದ ನಂಟಿನ ಚೀಟಿ ಇಡೀ ಅಡ್ಡಸಾಲನ್ನು ಆವರಿಸುತ್ತದೆ, ಮತ್ತು ಹಿಂದಿನ ಮಾತುಕತೆಗಳು ತೆರೆದಿರುವಾಗ ಎಲ್ಲಾ ಟಿಪ್ಪಣಿಗಳನ್ನು ತೋರಿಸುತ್ತದೆ.',
    },
    {
        date: '2026-12-01',
        area: 'data',
        en: 'Collection names and categories in database settings are shown in both languages.',
        kn: 'ದತ್ತಸಂಚಯದ ಅಳವಡಿಕೆಗಳಲ್ಲಿ ಸಂಗ್ರಹಗಳ ಹೆಸರುಗಳು ಮತ್ತು ಬಗೆಗಳು ಎರಡೂ ನುಡಿಗಳಲ್ಲಿ ಕಾಣುತ್ತವೆ.',
    },

    // 2026-11-30
    {
        date: '2026-11-30',
        area: 'networking',
        en: 'Redesigned contact cards, with each contact’s history shown right on the card.',
        kn: 'ನಂಟಿನ ಚೀಟಿಗಳನ್ನು ಹೊಸದಾಗಿ ವಿನ್ಯಾಸಗೊಳಿಸಲಾಯಿತು; ಹಿಂದಿನ ಮಾತುಕತೆಗಳು ಚೀಟಿಯಲ್ಲೇ ಕಾಣುತ್ತವೆ.',
    },
    {
        date: '2026-11-30',
        area: 'admin',
        en: 'Rewrote the admin’s Kannada to match the public site, and every admin string now exists in both languages.',
        kn: 'ಆಡಳಿತ ಪುಟಗಳ ಕನ್ನಡವನ್ನು ಜಾಲತಾಣದ ಶೈಲಿಗೆ ತಕ್ಕಂತೆ ಮರಳಿ ಬರೆಯಲಾಯಿತು, ಮತ್ತು ಆಡಳಿತದ ಪ್ರತಿಯೊಂದು ಬರಹವೂ ಎರಡೂ ನುಡಿಗಳಲ್ಲಿ ಇದೆ.',
    },

    // 2026-11-24
    {
        date: '2026-11-24',
        area: 'budget',
        en: 'Revamped the budget statistics page.',
        kn: 'ಮುಂಗಡಪತ್ರದ ಅಂಕಿಅಂಶಗಳ ಪುಟವನ್ನು ಹೊಸದಾಗಿ ರೂಪಿಸಲಾಯಿತು.',
    },

    // 2026-11-20
    {
        date: '2026-11-20',
        area: 'todo',
        en: 'Task details open in place without the edit window, and links in descriptions can be clicked.',
        kn: 'ಕೆಲಸದ ವಿವರಗಳು ತಿದ್ದುವ ಕಿಟಕಿಯಿಲ್ಲದೆ ಅಲ್ಲೇ ತೆರೆಯುತ್ತವೆ, ಮತ್ತು ವಿವರಣೆಗಳಲ್ಲಿನ ಕೊಂಡಿಗಳನ್ನು ಒತ್ತಬಹುದು.',
    },

    // 2026-11-19
    {
        date: '2026-11-19',
        area: 'admin',
        en: 'One shared look for every admin page in light and dark mode, with admin text in both languages.',
        kn: 'ಬೆಳಕಿನ ಮತ್ತು ಕತ್ತಲಿನ ಬಣ್ಣಗಳಲ್ಲಿ ಎಲ್ಲಾ ಆಡಳಿತ ಪುಟಗಳಿಗೂ ಒಂದೇ ನೋಟ, ಮತ್ತು ಆಡಳಿತದ ಬರಹಗಳು ಎರಡೂ ನುಡಿಗಳಲ್ಲಿ.',
    },

    // 2026-11-11
    {
        date: '2026-11-11',
        area: 'budget',
        en: 'Budget tables can be edited in place, Repayment is the default income type, and Income was added as a type.',
        kn: 'ಮುಂಗಡಪತ್ರದ ಕೋಶ್ಟಕಗಳನ್ನು ಅಲ್ಲೇ ತಿದ್ದಬಹುದು, ಮರುಪಾವತಿ ವರಮಾನದ ಮೊದಲಿನ ಬಗೆಯಾಗಿದೆ, ಮತ್ತು ವರಮಾನ ಎಂಬ ಹೊಸ ಬಗೆಯನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },

    // 2026-10-14
    {
        date: '2026-10-14',
        area: 'mcp',
        en: 'Added an MCP server with OAuth sign-in, so AI apps can read and update notes, tasks, budget, contacts and site content.',
        kn: 'OAuth ಒಳಬರುವಿಕೆಯೊಂದಿಗೆ MCP ಪರಿಚಾರಕವನ್ನು ಸೇರಿಸಲಾಯಿತು; ಕೃತಕ ಬುದ್ದಿಮತ್ತೆಯ ತಂತ್ರಾಂಶಗಳು ಟಿಪ್ಪಣಿಗಳು, ಕೆಲಸಗಳು, ಮುಂಗಡಪತ್ರ, ನಂಟುಗಳು ಮತ್ತು ಜಾಲತಾಣದ ಒಳವಿಶಯವನ್ನು ಓದಬಹುದು ಮತ್ತು ಬದಲಿಸಬಹುದು.',
    },
    {
        date: '2026-10-14',
        area: 'budget',
        en: 'Expenses and income are numbered automatically.',
        kn: 'ಕರ್ಚು ಮತ್ತು ವರಮಾನದ ನಮೂದುಗಳಿಗೆ ತಾನಾಗಿಯೇ ಸಂಕ್ಯೆ ಕೊಡಲಾಗುತ್ತದೆ.',
    },

    // 2026-09-22
    {
        date: '2026-09-22',
        area: 'networking',
        en: 'Added the Networking page for contacts, follow-ups and past interactions.',
        kn: 'ನಂಟುಗಳು, ಮರುಸಂಪರ್ಕಗಳು ಮತ್ತು ಹಿಂದಿನ ಮಾತುಕತೆಗಳಿಗಾಗಿ ನಂಟುಗಳ ಪುಟವನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },
    {
        date: '2026-09-22',
        area: 'dashboard',
        en: 'The dashboard shows today’s calendar, the weather and the news.',
        kn: 'ಹಲಗೆಯಲ್ಲಿ ಇಂದಿನ ಹೊತ್ತುಪಟ್ಟಿ, ಹವಾಮಾನ ಮತ್ತು ಸುದ್ದಿ ಕಾಣುತ್ತವೆ.',
    },

    // 2026-09-13
    {
        date: '2026-09-13',
        area: 'konami',
        en: 'Fleshed out the Konami game with generated levels and a level editor.',
        kn: 'ಕೊನಮಿ ಆಟಕ್ಕೆ ತಾನಾಗಿಯೇ ಕಟ್ಟುವ ಹಂತಗಳು ಮತ್ತು ಹಂತ ಸಂಪಾದಕವನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },

    // 2026-09-12
    {
        date: '2026-09-12',
        area: 'site',
        en: 'The site can be installed as an app (PWA).',
        kn: 'ಜಾಲತಾಣವನ್ನು ಒಂದು ತಂತ್ರಾಂಶದಂತೆ (PWA) ಅಳವಡಿಸಿಕೊಳ್ಳಬಹುದು.',
    },

    // 2026-09-11
    {
        date: '2026-09-11',
        area: 'cms',
        en: 'Editors for the blog, research and experience sections, with picture uploads.',
        kn: 'ಮಿಂಬರಹ, ಸಂಶೋದನೆ ಮತ್ತು ಅನುಬವದ ಬಾಗಗಳಿಗೆ ಸಂಪಾದಕಗಳು; ಚಿತ್ರಗಳನ್ನೂ ಏರಿಸಬಹುದು.',
    },

    // 2026-09-08
    {
        date: '2026-09-08',
        area: 'cms',
        en: 'Added a content manager, so the public pages can be edited from the admin.',
        kn: 'ಒಳವಿಶಯ ನೋಡಿಕೊಳ್ಳುವಿಕೆಯನ್ನು ಸೇರಿಸಲಾಯಿತು; ಜಾಲತಾಣದ ಪುಟಗಳನ್ನು ಆಡಳಿತದಿಂದಲೇ ತಿದ್ದಬಹುದು.',
    },

    // 2026-09-03
    {
        date: '2026-09-03',
        area: 'dashboard',
        en: 'Added an AI assistant (removed on December 4, 2026).',
        kn: 'ಕೃತಕ ಬುದ್ದಿಮತ್ತೆಯ ಸಹಾಯಕನನ್ನು ಸೇರಿಸಲಾಯಿತು (ಡಿಸೆಂಬರ್ ೪, ೨೦೨೬ ರಂದು ತೆಗೆದುಹಾಕಲಾಯಿತು).',
    },

    // 2026-08-19
    {
        date: '2026-08-19',
        area: 'notes',
        en: 'Added Notes to the admin, with folders, pinning and rich blocks.',
        kn: 'ಆಡಳಿತಕ್ಕೆ ಟಿಪ್ಪಣಿಗಳನ್ನು ಸೇರಿಸಲಾಯಿತು; ಕೋಶಗಳು, ಸಿಕ್ಕಿಸುವಿಕೆ ಮತ್ತು ಬಗೆಬಗೆಯ ತುಣುಕುಗಳೊಂದಿಗೆ.',
    },

    // 2026-08-18
    {
        date: '2026-08-18',
        area: 'todo',
        en: 'Added the to-do list and day planner.',
        kn: 'ಕೆಲಸಗಳ ಪಟ್ಟಿ ಮತ್ತು ದಿನದ ಹಮ್ಮುಗೆಯನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },
    {
        date: '2026-08-18',
        area: 'budget',
        en: 'Added the budget planner and richer statistics.',
        kn: 'ಮುಂಗಡಪತ್ರದ ಹಮ್ಮುಗೆ ಮತ್ತು ಹೆಚ್ಚಿನ ಅಂಕಿಅಂಶಗಳನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },

    // 2026-08-17
    {
        date: '2026-08-17',
        area: 'budget',
        en: 'Added the password-protected admin, starting with the budget tracker.',
        kn: 'ಗುಪ್ತಪದದಿಂದ ಕಾಪಾಡಿದ ಆಡಳಿತ ಬಾಗವನ್ನು ಸೇರಿಸಲಾಯಿತು, ಮುಂಗಡಪತ್ರದಿಂದ ಮೊದಲುಗೊಂಡು.',
    },

    // 2026-01-08
    {
        date: '2026-01-08',
        area: 'site',
        en: 'Blog posts come from Substack.',
        kn: 'ಮಿಂಬರಹಗಳು ಸಬ್‌ಸ್ಟಾಕ್‌ನಿಂದ ಬರುತ್ತವೆ.',
    },

    // 2025
    {
        date: '2025-07-07',
        area: 'site',
        en: 'Added dark mode and refreshed the look.',
        kn: 'ಕತ್ತಲಿನ ಬಣ್ಣವನ್ನು ಸೇರಿಸಿ, ನೋಟವನ್ನು ಹೊಸದಾಗಿಸಲಾಯಿತು.',
    },
    {
        date: '2025-07-05',
        area: 'site',
        en: 'The home page became a single scrolling page.',
        kn: 'ಮನೆಪುಟ ಒಂದೇ ಉರುಳುವ ಪುಟವಾಯಿತು.',
    },
    {
        date: '2025-06-26',
        area: 'site',
        en: 'Added the photography gallery.',
        kn: 'ಚಿತ್ರಶಾಲೆಯನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },
    {
        date: '2025-06-20',
        area: 'site',
        en: 'Added the research section and its first article.',
        kn: 'ಸಂಶೋದನೆಯ ಬಾಗ ಮತ್ತು ಅದರ ಮೊದಲ ಲೇಖನವನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },
    {
        date: '2025-06-16',
        area: 'site',
        en: 'The site works better on phones and small screens.',
        kn: 'ಜಾಲತಾಣ ಈಗ ಸಣ್ಣ ತೆರೆಗಳಲ್ಲೂ ಚೆನ್ನಾಗಿ ಕಾಣುತ್ತದೆ.',
    },
    {
        date: '2025-06-15',
        area: 'site',
        en: 'Added a page-not-found page.',
        kn: 'ಪುಟ ಸಿಗಲಿಲ್ಲ ಎಂದು ತಿಳಿಸುವ ಪುಟವನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },
    {
        date: '2025-06-14',
        area: 'site',
        en: 'Added the blog with its first post, and moved the site to Vercel.',
        kn: 'ಮೊದಲ ಮಿಂಬರಹದೊಂದಿಗೆ ಮಿಂಬರಹಗಳ ಬಾಗವನ್ನು ಸೇರಿಸಿ, ಜಾಲತಾಣವನ್ನು Vercel ಗೆ ಸರಿಸಲಾಯಿತು.',
    },
    {
        date: '2025-06-13',
        area: 'site',
        en: 'Rebuilt the website with React.',
        kn: 'ಜಾಲತಾಣವನ್ನು ರಿಯಾಕ್ಟ್‌ನಲ್ಲಿ ಮರಳಿ ಕಟ್ಟಲಾಯಿತು.',
    },

    // 2024
    {
        date: '2024-08-23',
        area: 'site',
        en: 'Added a Kannada version of the site.',
        kn: 'ಜಾಲತಾಣದ ಕನ್ನಡ ಆವೃತ್ತಿಯನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },
    {
        date: '2024-08-13',
        area: 'site',
        en: 'Added a language selector that remembers your choice, and a footer.',
        kn: 'ನಿಮ್ಮ ಆಯ್ಕೆಯನ್ನು ನೆನಪಿಡುವ ನುಡಿ ಆಯ್ಕೆ ಮತ್ತು ಅಡಿಬರಹವನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },
    {
        date: '2024-08-12',
        area: 'site',
        en: 'Added the Projects and Blog pages.',
        kn: 'ಯೋಜನೆಗಳು ಮತ್ತು ಮಿಂಬರಹಗಳ ಪುಟಗಳನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },
    {
        date: '2024-08-11',
        area: 'site',
        en: 'Added the Contact page.',
        kn: 'ಸಂಪರ್ಕದ ಪುಟವನ್ನು ಸೇರಿಸಲಾಯಿತು.',
    },
    {
        date: '2024-08-10',
        area: 'site',
        en: 'First version of the website.',
        kn: 'ಜಾಲತಾಣದ ಮೊದಲ ಆವೃತ್ತಿ.',
    },
];
