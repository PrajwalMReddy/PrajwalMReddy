import React, { useState } from 'react';
import { useContent } from '../../../../utils/ContentContext';
import { findMeaning, sourcePages } from '../../../../utils/wordMeaning';
import { Failed, Loading, OutsideLink } from './parts';
import { useAnswer } from './useAnswer';

const FIRST_ENTRIES = 2;
const FIRST_MEANINGS = 3;
const KINDS = { noun: 'noun', 'proper noun': 'noun', verb: 'verb', adjective: 'adjective', adverb: 'adverb', pronoun: 'pronoun' };

const Entry = ({ entry, showWord }) => {
    const { t, language } = useContent();
    const kind = entry.kind.toLowerCase();
    let about = [kind, !['English', 'Kannada'].includes(entry.language) && entry.language, entry.note].filter(Boolean).join(' · ');
    if (entry.source === 'kn-wiktionary') about = entry.kind;
    else if (language === 'kn') about = KINDS[kind] ? t(`admin.library.selection.kinds.${KINDS[kind]}`) : '';
    return (
        <section>
            {(showWord || about) && (
                <h4>
                    {showWord && <strong>{entry.word}</strong>}
                    {about && <span>{about}</span>}
                </h4>
            )}
            <ol>{entry.meanings.map((meaning) => <li key={meaning}>{meaning}</li>)}</ol>
        </section>
    );
};

/** What a word means, in the site's language. */
const Meaning = ({ word }) => {
    const { t, language } = useContent();
    const { status, answer, retry } = useAnswer((signal) => findMeaning(word, language, signal));
    const [all, setAll] = useState(false);

    if (status === 'loading') return <Loading />;
    if (status === 'error') return <Failed message={t('admin.library.selection.meaningFailed')} onRetry={retry} />;

    const { translation, entries, incomplete } = answer;
    const shown = all ? entries : entries.slice(0, FIRST_ENTRIES).map((entry) => ({ ...entry, meanings: entry.meanings.slice(0, FIRST_MEANINGS) }));
    const hasMore = entries.length > shown.length || shown.some((entry, n) => entry.meanings.length < entries[n].meanings.length);
    return (
        <div lang={language}>
            {translation && <p className="library-lookup-main">{translation}</p>}
            {incomplete && <Failed message={t('admin.library.selection.meaningFailed')} onRetry={retry} />}
            {!incomplete && !entries.length && <p className="library-lookup-quiet">{t(`admin.library.selection.${translation ? 'onlyTranslation' : 'noMeaning'}`)}</p>}
            {shown.map((entry, n) => (
                <Entry
                    key={n}
                    entry={entry}
                    // Its listed form, when that isn't what was selected: ಜನ for ಜನಗಳನ್ನು
                    showWord={entry.word !== shown[n - 1]?.word && entry.word.toLowerCase() !== word.toLowerCase()}
                />
            ))}
            {entries.length > 0 && (
                <div className="library-lookup-foot">
                    {hasMore && <button type="button" onClick={() => setAll(true)}>{t('admin.library.selection.moreMeanings')}</button>}
                    {sourcePages(entries).map(({ name, url }) => <OutsideLink key={url} href={url}>{name}</OutsideLink>)}
                </div>
            )}
        </div>
    );
};

export default Meaning;
