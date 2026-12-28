import React, { useEffect, useState } from 'react';
import { useContent } from '../../../../utils/ContentContext';
import { useAuth } from '../../../../utils/AuthContext';
import { listSavedBooks } from '../../../../utils/savedBooks';
import { RetryButton } from '../../../LoadError';
import AdminDialogHost from '../../AdminDialogHost';
import ListenBar from './ListenBar';
import '../../../../admin-library.css';

/** Shown in place of the sign-in page when there is no internet: the books kept on this device to listen to. */
const SavedBooks = ({ children }) => {
    const { t } = useContent();
    const { checkSession } = useAuth();
    const [books, setBooks] = useState(null);
    const [openId, setOpenId] = useState(null);

    useEffect(() => {
        listSavedBooks().then((all) => {
            setBooks(all);
            // The one listened to last
            setOpenId([...all].sort((a, b) => (b.place?.at || 0) - (a.place?.at || 0))[0]?.id);
        }, () => setBooks([]));
    }, []);

    if (!books) return null;
    if (!books.length) return children;
    const open = books.find(({ id }) => id === openId);
    return (
        <div className="admin-page">
            <AdminDialogHost />
            <main className="library-saved">
                <h1>{t('admin.library.listen.savedTitle')}</h1>
                <div className="library-saved-offline">
                    <p>{t('admin.library.listen.offline')}</p>
                    <RetryButton onRetry={checkSession} />
                </div>
                <ul>
                    {books.map((book) => (
                        <li key={book.id}>
                            <button type="button" aria-pressed={book.id === openId} onClick={() => setOpenId(book.id)}>{book.name}</button>
                        </li>
                    ))}
                </ul>
                {open && <ListenBar key={open.id} item={open} />}
            </main>
        </div>
    );
};

export default SavedBooks;
