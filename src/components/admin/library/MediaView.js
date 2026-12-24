import React, { useEffect, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { loadFile } from '../../../utils/libraryApi';

/** An uploaded picture, sound or video. */
const MediaView = ({ item }) => {
    const { t } = useContent();
    const [src, setSrc] = useState(null);
    const [failed, setFailed] = useState(false);
    const [progress, setProgress] = useState(0);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const abort = new AbortController();
        const { signal } = abort;
        let href = null;
        setSrc(null);
        setFailed(false);
        setProgress(0);
        loadFile(item, { signal, onProgress: (value) => !signal.aborted && setProgress(value) })
            .then((blob) => {
                if (signal.aborted) return;
                href = URL.createObjectURL(blob);
                setSrc(href);
            })
            .catch(() => !signal.aborted && setFailed(true));
        return () => {
            abort.abort();
            if (href) URL.revokeObjectURL(href);
        };
    }, [item.id, attempt]);

    if (failed) {
        return (
            <div className="library-placeholder" role="alert">
                <p>{t('admin.library.openFailed')}</p>
                <button type="button" className="library-btn" onClick={() => setAttempt((n) => n + 1)}>{t('admin.library.retry')}</button>
            </div>
        );
    }
    if (!src) {
        return (
            <div className="library-placeholder" role="status">
                <p>{t('admin.library.opening')}</p>
                <progress value={progress} max="1" aria-label={t('admin.library.opening')} />
            </div>
        );
    }
    const onError = () => setFailed(true);
    return (
        <div className="library-media">
            {item.type === 'image' && <img src={src} alt={item.name} onError={onError} />}
            {item.type === 'audio' && <audio src={src} controls onError={onError} />}
            {item.type === 'video' && <video src={src} controls playsInline onError={onError} />}
        </div>
    );
};

export default MediaView;
