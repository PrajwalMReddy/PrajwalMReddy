import React from 'react';
import { useContent } from '../../../utils/ContentContext';
import { DownloadIcon, OpenIcon } from './icons';

/**
 * A saved web page: what it is, and a way to it. Videos that can play here do, and what looks like a
 * PDF can be brought into the Library.
 */
const LinkView = ({ item, busy, onSavePdf }) => {
    const { t } = useContent();
    return (
        <div className="library-link-view">
            <article className={`library-card${item.embed ? ' has-video' : ''}`}>
                {item.embed ? (
                    <iframe
                        className="library-embed"
                        src={item.embed}
                        title={item.name}
                        allow="fullscreen; picture-in-picture; encrypted-media"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                    />
                ) : item.image && (
                    <img
                        className="library-card-image"
                        src={item.image}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={(e) => { e.currentTarget.hidden = true; }}
                    />
                )}
                <p className="library-meta">{item.site}</p>
                <h3 className="library-card-title">{item.name}</h3>
                {item.description && <p className="library-card-text">{item.description}</p>}
                {/pdf/i.test(item.url) && (
                    <button type="button" className="library-btn" disabled={busy} onClick={onSavePdf}>
                        <DownloadIcon />
                        <span>{t('admin.library.savePdf')}</span>
                    </button>
                )}
                <a className={`library-btn${item.embed ? '' : ' library-btn-primary'}`} href={item.url} target="_blank" rel="noopener noreferrer">
                    <OpenIcon />
                    <span>{t('admin.library.openWebsite')}</span>
                </a>
                <p className="library-meta library-card-url">{item.url}</p>
            </article>
        </div>
    );
};

export default LinkView;
