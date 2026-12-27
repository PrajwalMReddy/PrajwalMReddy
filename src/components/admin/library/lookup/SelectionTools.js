import React, { useRef, useState } from 'react';
import { useContent } from '../../../../utils/ContentContext';
import { languageOf, wordToLookUp } from '../../../../utils/selectedText';
import { BookIcon, CloseIcon, SearchIcon, TranslateIcon } from '../icons';
import Meaning from './Meaning';
import Translation from './Translation';
import { CopyButton, ReadButton } from './parts';
import { usePdfSelection } from './usePdfSelection';
import { usePlacement } from './usePlacement';

const LANGUAGES = ['en', 'kn'];
const searchPage = (text) => `https://www.google.com/search?${new URLSearchParams({ q: text.slice(0, 1000) })}`;

/** One card: the buttons, and the answer to the one that is on. */
const Card = ({ cardRef, containerRef, selected: { text, range }, selecting }) => {
    const { t, language } = useContent();
    const [view, setView] = useState(null); // 'meaning' | 'translation'
    const [chosen, setChosen] = useState(null); // the language to translate to, once one is picked
    const word = wordToLookUp(text);
    const open = view === 'meaning' && !word ? null : view;
    // Into the site's language, or out of it when the text is in it already
    const target = chosen || (languageOf(text) === language ? LANGUAGES.find((one) => one !== language) : language);
    const { className, ...placement } = usePlacement(cardRef, containerRef, range, Boolean(open));

    const viewButton = (name, Icon, label) => (
        <button type="button" className="library-lookup-view" aria-expanded={open === name} onClick={() => setView(open === name ? null : name)}>
            <Icon />
            <span>{label}</span>
        </button>
    );
    return (
        <div
            ref={cardRef}
            className={`library-lookup ${selecting ? 'is-hidden' : ''} ${className}`}
            {...placement}
            // Pressing a button must not take the selection away
            onMouseDown={(e) => e.target.closest('button, a') && e.preventDefault()}
        >
            <div className="library-lookup-bar" role="toolbar" aria-label={t('admin.library.selection.title')}>
                {word && viewButton('meaning', BookIcon, t('admin.library.selection.meaning'))}
                {viewButton('translation', TranslateIcon, t('admin.library.selection.translate'))}
                <ReadButton text={text} />
                <CopyButton text={text} />
                <a className="library-icon-btn" href={searchPage(text)} target="_blank" rel="noopener noreferrer" title={t('admin.library.selection.search')} aria-label={t('admin.library.selection.search')}>
                    <SearchIcon />
                </a>
            </div>
            {open && (
                <div className="library-lookup-answer" role="region" aria-live="polite" aria-label={t(`admin.library.selection.${open === 'meaning' ? 'meaning' : 'translate'}`)}>
                    <div className="library-lookup-head">
                        {open === 'meaning' ? <h3>{word}</h3> : (
                            <div className="library-lookup-languages" role="group" aria-label={t('admin.library.selection.translateTo')}>
                                {LANGUAGES.map((one) => (
                                    <button key={one} type="button" aria-pressed={one === target} onClick={() => setChosen(one)}>
                                        {t(`admin.library.selection.languages.${one}`)}
                                    </button>
                                ))}
                            </div>
                        )}
                        <button type="button" className="library-icon-btn" onClick={() => setView(null)} title={t('admin.library.selection.close')} aria-label={t('admin.library.selection.close')}>
                            <CloseIcon />
                        </button>
                    </div>
                    {open === 'meaning'
                        ? <Meaning key={`${language}:${word}`} word={word} />
                        : <Translation key={`${target}:${text}`} text={text} target={target} />}
                </div>
            )}
        </div>
    );
};

/** For text selected in a PDF: its meaning and translation, reading it aloud, copying it and searching for it. */
const SelectionTools = ({ containerRef }) => {
    const cardRef = useRef(null);
    const [selected, selecting] = usePdfSelection(containerRef, cardRef);
    return selected && <Card cardRef={cardRef} containerRef={containerRef} selected={selected} selecting={selecting} />;
};

export default SelectionTools;
