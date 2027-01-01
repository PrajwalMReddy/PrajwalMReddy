import React, { useEffect, useState } from 'react';
import { useContent } from '../../../../utils/ContentContext';
import { useAuth } from '../../../../utils/AuthContext';
import { listSavedBooks } from '../../../../utils/savedBooks';
import { RetryButton } from '../../../LoadError';
import AdminDialogHost from '../../AdminDialogHost';
import { BookIcon } from '../icons';
import ListenBar from './ListenBar';
import { durationText } from './duration';
import '../../../../admin-library.css';

/** Shown in place of the sign-in page when there is no internet: the books kept on this device to listen to. */
const SavedBooks = ({ children }) => {
    const { t, formatNumber } = useContent();
    const { checkSession } = useAuth();
    const [books, setBooks] = useState(null);
    const [openId, setOpenId] = useState(null);

    useEffect(() => {
        listSavedBooks().then((all) => {
            // The one listened to last comes first and is open
            const sorted = [...all].sort((a, b) => (b.place?.at || 0) - (a.place?.at || 0));
            setBooks(sorted);
            setOpenId(sorted[0]?.id);
        }, () => setBooks([]));
    }, []);

    const shown = Boolean(books?.length);
    useEffect(() => {
        if (shown) document.title = t('pageTitles.adminLibrary');
    }, [shown, t]);

    if (!books) return null;
    if (!shown) return children;

    const text = (key, values) => t(`admin.library.listen.${key}`, values);
    /** Which pages are kept, and how long they are */
    const about = ({ pages = [] }) => {
        if (!pages.length) return '';
        const numbers = pages.map(([page]) => page);
        const from = Math.min(...numbers);
        const to = Math.max(...numbers);
        const range = from === to
            ? text('page', { n: formatNumber(from) })
            : text('pages', { from: formatNumber(from), to: formatNumber(to) });
        return `${range} · ${durationText(pages.reduce((sum, [, seconds]) => sum + seconds, 0), { t, formatNumber })}`;
    };

    return (
        <div className="admin-page">
            <AdminDialogHost />
            <header className="admin-header-bar">
                <div className="admin-header library-saved-header">
                    <div className="admin-mobile-header-brand"><span>{text('savedTitle')}</span></div>
                </div>
            </header>
            <main className="admin-main library-saved">
                <div className="admin-page-header-row">
                    <h1 className="admin-page-title">{text('savedTitle')}</h1>
                </div>
                <section className="library-saved-offline" role="status">
                    <div>
                        <h2>{text('offlineTitle')}</h2>
                        <p>{text('offline')}</p>
                    </div>
                    <RetryButton onRetry={checkSession} />
                </section>
                <ul>
                    {books.map((book) => {
                        const isOpen = book.id === openId;
                        return (
                            <li key={book.id} className={isOpen ? 'is-open' : undefined}>
                                <button type="button" className="library-saved-book" aria-expanded={isOpen} onClick={() => setOpenId(book.id)}>
                                    <BookIcon />
                                    <span>
                                        <strong title={book.name}>{book.name}</strong>
                                        <small>{about(book)}</small>
                                    </span>
                                </button>
                                {isOpen && <ListenBar item={book} />}
                            </li>
                        );
                    })}
                </ul>
            </main>
        </div>
    );
};

export default SavedBooks;
