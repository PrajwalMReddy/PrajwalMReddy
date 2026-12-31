# Kannada style for this site

Kannada strings follow the style of the public pages (`home.js`, `about.js`, `sideNav.js`, `settings.js`).
English and Kannada are co-official: every string exists in both languages, and code never falls back to
hardcoded text in either language (a missing key shows the key, never English).

The KannadaDisco pages (`kannadadisco.js`) are the exception: they use standard Kannada, with the usual
spelling (ಭಾಷೆ, ಸುಲಭ, ವರ್ಷ) and everyday words such as ಆ್ಯಪ್ and ಇಮೇಲ್. The rules below don't apply there.

## Rules

1. **No English loanwords.** Proper names and formats stay as they are: MongoDB, JSON, RSS, GPS, ಗಿಟ್‌ಹಬ್, ರಿಯಾಕ್ಟ್, ಮಾರ್ಕ್‌ಡೌನ್.
2. **Don't coin words.** Use words already in use. Prefer a native word when it is common (ಕೆಲಸ, ಹೊತ್ತು, ತಲೆಬರಹ);
   when the native word is niche or not otherwise used, the established Sanskrit-derived term is fine
   (ಸಂಕೇತ, ದತ್ತಸಂಚಯ, ಆದ್ಯತೆ, ಪರಿಚಾರಕ). The site's own words (ಮಿಂಬರಹ, ಮಿಂಪುಟ, ಹೊತ್ತುಪಟ್ಟಿ, ಏ.ಸಂ.ಸ್ತ., ಹಮ್ಮುಗ) are always fine.
3. **No aspirated letters** in Sanskrit-derived words: ಅನುಬವ, ಸಂಶೋದನೆ, ಅರ್ತ, ಇಶ್ಟ, ಮುಕ್ಯ, ಕಾಲಿ. ಷ is written ಶ.
   Exceptions are words the public site writes with aspirates: ಲೇಖನ, ಅಥವಾ, ಸಭೆ.
4. **Use Kannada numerals** in running text (೧, ೨೦೨೬). Keyboard shortcuts and example values stay as they are.

## Glossary

| English | Kannada |
|---|---|
| admin | ಆಡಳಿತ |
| blog / post | ಮಿಂಬರಹ |
| website / site | ಜಾಲತಾಣ |
| webpage | ಮಿಂಪುಟ |
| email | ಮಿನ್ನಂಚೆ |
| browser | ಜಾಲವೀಕ್ಶಕ |
| server | ಪರಿಚಾರಕ |
| URL | ಏ.ಸಂ.ಸ್ತ. |
| link | ಕೊಂಡಿ |
| calendar | ಹೊತ್ತುಪಟ್ಟಿ |
| home (page) | ಮನೆ / ಮನೆಪುಟ |
| photography (section) | ಚಿತ್ರಶಾಲೆ |
| featured / to feature | ಬೆಳಗಿಸಿದ / ಬೆಳಗಿಸಿ |
| experience | ಅನುಬವ |
| research | ಸಂಶೋದನೆ |
| skills | ಕಲಿಕೆಗಳು |
| programming / programmer | ಹಮ್ಮುಗಾರಿಕೆ / ಹಮ್ಮುಗ |
| code | ಸಂಕೇತ |
| programming language | ಹಮ್ಮುಗಾರಿಕೆಯ ನುಡಿ |
| software | ತಂತ್ರಾಂಶ |
| language | ನುಡಿ |
| English | ಆಂಗ್ಲ |
| change | ಮಾರ್ಪಾಡು / ಮಾರ್ಪಾಡಿಸಿ |
| edit / editor | ತಿದ್ದಿ / ಸಂಪಾದಕ |
| loading | ತುಂಬುತ್ತಿದೆ / ತುಂಬಿಸಲಾಗುತ್ತಿದೆ |
| refresh | ತಾಜಾಗೊಳಿಸಿ |
| click | ಒತ್ತಿ |
| error | ತಪ್ಪು |
| failed to X | X ಆಗಲಿಲ್ಲ |
| not found | ಸಿಗಲಿಲ್ಲ |
| required | ಬೇಕು |
| optional | ಬೇಕಿದ್ದರೆ |
| valid / invalid | ಸರಿಯಾದ / ತಪ್ಪಾದ |
| verify / test | ಒರೆಹಚ್ಚಿ |
| title / subtitle | ತಲೆಬರಹ / ಉಪಶೀರ್ಶಿಕೆ |
| section | ಬಾಗ |
| category | ಬಗೆ |
| item | ಅಂಶ |
| status | ಸ್ತಿತಿ |
| priority | ಆದ್ಯತೆ |
| task / subtask / to-do | ಕೆಲಸ / ಸಣ್ಣ ಕೆಲಸ / ಕೆಲಸಗಳು |
| event | ಕಾರ್ಯಕ್ರಮ |
| time | ಹೊತ್ತು |
| duration | ಕಾಲ |
| timeline | ಕಾಲರೇಕೆ |
| recurring | ಮರುಕಳಿಸುವ |
| plan / planner | ಹಮ್ಮುಗೆ |
| budget | ಮುಂಗಡಪತ್ರ |
| expense / income | ಕರ್ಚು / ವರಮಾನ |
| statistics | ಅಂಕಿಅಂಶಗಳು |
| networking | ನಂಟುಗಳು |
| follow-up | ಮರುಸಂಪರ್ಕ |
| interaction history | ಹಿಂದಿನ ಮಾತುಕತೆಗಳು |
| CMS / content | ಒಳವಿಶಯ |
| settings | ಅಳವಡಿಕೆಗಳು |
| data / database | ಮಾಹಿತಿ / ದತ್ತಸಂಚಯ |
| collection / storage | ಸಂಗ್ರಹ / ಸಂಗ್ರಹಣೆ |
| backup | ಉಳಿಸಿಟ್ಟ ಪ್ರತಿ |
| restore | ಮರಳಿ ತನ್ನಿ |
| export | ಹೊರತೆಗೆಯಿರಿ |
| download / upload | ಇಳಿಸಿಕೊಳ್ಳಿ / ಏರಿಸಿ |
| file / folder | ಕಡತ / ಕೋಶ |
| tag | ಹಣೆಪಟ್ಟಿ |
| filter | ಸೋಸಿ |
| feed | ಹರಿವು |
| badge | ಬಿಲ್ಲೆ |
| widget / block | ತುಣುಕು |
| component | ಬಿಡಿಬಾಗ |
| slug | ಕೊಂಡಿಯ ಹೆಸರು |
| ID | ಗುರುತು |
| dashboard | ಹಲಗೆ |
| pin / unpin | ಸಿಕ್ಕಿಸಿ / ಬಿಡಿಸಿ |
| archive / unarchive | ಪಕ್ಕಕ್ಕಿಡಿ / ಮರಳಿ ತನ್ನಿ |
| menu | ಪಟ್ಟಿ |
| table / column / row | ಕೋಶ್ಟಕ / ಲಂಬಸಾಲು / ಅಡ್ಡಸಾಲು |
| checklist | ಪರಿಶೀಲನಾ ಪಟ್ಟಿ |
| password | ಗುಪ್ತಪದ |
| sign in / sign out | ಒಳಬನ್ನಿ / ಹೊರಬನ್ನಿ |
| temperature | ತಾಪಮಾನ |
| sunrise / sunset | ಸೂರ್ಯೋದಯ / ಸೂರ್ಯಾಸ್ತ |
| forecast | ಮುನ್ಸೂಚನೆ |
| idea | ಯೋಚನೆ |
| summary | ಸಾರಾಂಶ |
| struct (FireScript) | ರಚನೆ |
| definitions (FireScript, a note's) | ಹೆಸರುಗಳು |
