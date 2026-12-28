import React, { useState } from 'react';
import { useContent } from '../../../../utils/ContentContext';
import { findMeaning, pageOf } from '../../../../utils/wordMeaning';
import { Failed, Loading, OutsideLink } from './parts';
import { useAnswer } from './useAnswer';

const FIRST_ENTRIES = 2;
const FIRST_MEANINGS = 3;

const Entry = ({ entry, showWord }) => {
    const { t } = useContent();
    const kind = entry.kindName ? t(`admin.library.selection.kinds.${entry.kindName}`) : entry.kind.toLowerCase();
    const about = [kind, entry.from, entry.note].filter(Boolean).join(' · ');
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

/** The dictionary the meanings are from, under the word. */
const Source = ({ entry }) => {
    const { t } = useContent();
    const page = pageOf(entry);
    return (
        <p className="library-lookup-source">
            {page ? <OutsideLink href={page.url}>{page.name}</OutsideLink> : t(`admin.library.selection.sources.${entry.source}`)}
        </p>
    );
};

/** What a word means, in the site's language; its translation when it isn't in the dictionaries. */
const Meaning = ({ word }) => {
    const { t, language } = useContent();
    const { status, answer, retry } = useAnswer((signal) => findMeaning(word, language, signal));
    const [all, setAll] = useState(false);

    if (status === 'loading') return <Loading />;
    if (status === 'error') return <Failed message={t('admin.library.selection.meaningFailed')} onRetry={retry} />;

    const { translation, entries } = answer;
    const shown = all ? entries : entries.slice(0, FIRST_ENTRIES).map((entry) => ({ ...entry, meanings: entry.meanings.slice(0, FIRST_MEANINGS) }));
    const hasMore = entries.length > shown.length || shown.some((entry, n) => entry.meanings.length < entries[n].meanings.length);
    return (
        <div lang={language}>
            {entries.length > 0 && <Source entry={entries[0]} />}
            {translation && <p className="library-lookup-main">{translation}</p>}
            {!entries.length && <p className="library-lookup-quiet">{t(`admin.library.selection.${translation ? 'onlyTranslation' : 'noMeaning'}`)}</p>}
            {shown.map((entry, n) => (
                <Entry
                    key={n}
                    entry={entry}
                    // Its listed form, when that isn't what was selected: ಜನ for ಜನಗಳನ್ನು
                    showWord={entry.word !== shown[n - 1]?.word && entry.word.toLowerCase() !== word.toLowerCase()}
                />
            ))}
            {hasMore && (
                <div className="library-lookup-foot">
                    <button type="button" onClick={() => setAll(true)}>{t('admin.library.selection.moreMeanings')}</button>
                </div>
            )}
        </div>
    );
};

export default Meaning;
