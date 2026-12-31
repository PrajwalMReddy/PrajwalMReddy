import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import SideNav from './SideNav';
import Footer from './Footer';
import { useContent } from '../utils/ContentContext';
import LoadError from './LoadError';
import { useCustomData } from '../utils/useCustomData';
import './BengaluruTeluguDictionary.css';

// Endings are listed as "-ಲು", under the letter after the hyphen
const initialOf = (entry) => entry.telugu.replace(/^-/, '').charAt(0);

const groupByInitial = (entries) => {
    const groups = new Map();
    [...entries].sort((a, b) => a.telugu.localeCompare(b.telugu)).forEach((entry) => {
        const initial = initialOf(entry);
        groups.set(initial, [...(groups.get(initial) || []), entry]);
    });
    return [...groups].sort(([a], [b]) => a.localeCompare(b, 'kn'));
};

// One part of speech, or a list of them
const partsOf = (entry) => [entry.pos].flat().filter(Boolean).map((part) => part.toLowerCase());

/** The entries with the text in them: those that are it first, then those that start with it. */
const matching = (entries, text) => {
    const rank = (entry) => Math.min(...[entry.telugu, entry.ipa, ...(entry.meaning || [])].map((value) => {
        const at = (value || '').toLowerCase().indexOf(text);
        if (at < 0) return partsOf(entry).some((part) => part.startsWith(text)) ? 2 : 3;
        if (at > 0) return 2;
        return value.length === text.length ? 0 : 1;
    }));
    return entries.map((entry) => ({ entry, rank: rank(entry) }))
        .filter((found) => found.rank < 3)
        .sort((a, b) => a.rank - b.rank || a.entry.telugu.localeCompare(b.entry.telugu))
        .map((found) => found.entry);
};

/** "verb" finds the verbs, and "verb go" the verbs with "go" in them. */
const searchEntries = (entries, text) => {
    const words = text.split(/\s+/);
    const part = words.length > 1 && words.find((word) => entries.some((entry) => partsOf(entry).includes(word)));
    if (!part) return matching(entries, text);
    const rest = words.filter((word) => word !== part).join(' ');
    return matching(entries.filter((entry) => partsOf(entry).includes(part)), rest);
};

const Entry = ({ entry, entry: { telugu, ipa, meaning = [], note } }) => (
    <li className="dictionary-entry">
        <p className="dictionary-word">
            <span className="dictionary-telugu" lang="te-Knda">{telugu}</span>
            {ipa && <span className="dictionary-ipa">[{ipa}]</span>}
            {partsOf(entry).length > 0 && <span className="dictionary-pos">{partsOf(entry).join(', ')}</span>}
        </p>
        {meaning.length === 1 && <p className="dictionary-meaning">{meaning[0]}</p>}
        {meaning.length > 1 && (
            <ol className="dictionary-meaning">{meaning.map((text, n) => <li key={n}>{text}</li>)}</ol>
        )}
        {Array.isArray(note) && note.map((text, n) => <p className="dictionary-note" key={n}>{text}</p>)}
    </li>
);

const EntryList = ({ entries }) => (
    <ul className="dictionary-entries">{entries.map((entry, n) => <Entry key={n} entry={entry} />)}</ul>
);

const BengaluruTeluguDictionary = (props) => {
    const { data, loading, error, retry } = useCustomData(props, {
        type: 'research',
        slug: 'bengaluru-telugu-dictionary',
        defaultData: []
    });
    const { t, formatNumber } = useContent();
    const [search, setSearch] = useState('');
    const inputRef = useRef(null);
    const resultsRef = useRef(null);

    const entries = useMemo(() => (Array.isArray(data) ? data : []).filter((entry) => entry.telugu), [data]);
    const groups = useMemo(() => groupByInitial(entries), [entries]);
    const text = search.trim().toLowerCase();
    const found = useMemo(() => (text ? searchEntries(entries, text) : []), [entries, text]);

    useEffect(() => {
        document.title = t('pageTitles.dictionary');
    }, [t]);

    // The search box stays in view, so the page may be far down: what is found starts right under it
    const changeSearch = (value) => {
        setSearch(value);
        const results = resultsRef.current;
        if (results && results.getBoundingClientRect().top < 0) results.scrollIntoView({ behavior: 'instant' });
    };

    // Every letter is there again once the search is cleared
    const goToLetter = (initial) => {
        flushSync(() => setSearch(''));
        document.getElementById(`letter-${initial}`).scrollIntoView({ behavior: 'instant' });
    };

    const count = (n) => t(n === 1 ? 'researchDictionaryCountOne' : 'researchDictionaryCount', { count: formatNumber(n) });

    return (<div id="app-root">
        <SideNav/>
        <main className={`research-page${loading ? ' is-loading' : ''}`}>
            <h1 id="project-heading">{t('researchDictionaryTitle')}</h1>
            {loading ? (<div className="blog-post-loading">{t('loading')}</div>) : error ? (
                <LoadError centered onRetry={retry} />) : (<>
                <div className="dictionary-bar">
                    <div className="dictionary-top">
                        <div className="dictionary-search">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                                <circle cx="11" cy="11" r="7"/>
                                <line x1="16.5" y1="16.5" x2="21" y2="21"/>
                            </svg>
                            <input
                                ref={inputRef}
                                type="text"
                                inputMode="search"
                                autoComplete="off"
                                autoCapitalize="none"
                                spellCheck="false"
                                className="dictionary-search-input"
                                placeholder={t('researchDictionarySearchPlaceholder')}
                                aria-label={t('researchDictionarySearchPlaceholder')}
                                value={search}
                                onChange={(e) => changeSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Escape' && changeSearch('')}
                            />
                            {search && (
                                <button type="button" className="dictionary-clear" aria-label={t('researchDictionaryClear')}
                                    title={t('researchDictionaryClear')}
                                    onClick={() => { changeSearch(''); inputRef.current.focus(); }}>✕</button>
                            )}
                        </div>
                        <p className={`dictionary-count${text ? ' is-found' : ''}`} role="status">{count(text ? found.length : entries.length)}</p>
                    </div>
                    <nav className="dictionary-letters" aria-label={t('researchDictionaryLetters')}>
                        {groups.map(([initial]) => (
                            <button key={initial} type="button" onClick={() => goToLetter(initial)}>{initial}</button>
                        ))}
                    </nav>
                </div>
                <div className="dictionary-results" ref={resultsRef}>
                    {text && !found.length && <p className="dictionary-none">{t('researchNoResults')}</p>}
                    {text ? <EntryList entries={found} /> : groups.map(([initial, list]) => (
                        <section key={initial} id={`letter-${initial}`} className="dictionary-section">
                            <h2 className="dictionary-section-heading">{initial}</h2>
                            <EntryList entries={list} />
                        </section>
                    ))}
                </div>
            </>)}
        </main>
        <Footer/>
    </div>);
};

export default BengaluruTeluguDictionary;
