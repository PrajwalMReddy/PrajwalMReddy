import React, { useEffect, useState } from 'react';
import { useContent } from '../../utils/ContentContext';
import { confirmAction, notify } from '../../utils/adminDialog';
import { discardRefused, offlineStatus, onOfflineChange, retryRefused } from '../../utils/offline';
import { RetryButton } from '../LoadError';
import '../../admin-desktop.css';

/** In the desktop app: says when there is no internet, and what is not uploaded yet. */
const OfflineStatus = () => {
    const { t, formatNumber } = useContent();
    const [status, setStatus] = useState({ offline: false, waiting: 0, refused: [] });
    const { offline, waiting, refused } = status;

    useEffect(() => {
        const word = (key) => t(`admin.desktop.offline.${key}`);
        const update = () => offlineStatus().then(setStatus).catch(() => {});
        update();
        return onOfflineChange((done) => {
            update();
            if (done?.uploaded) notify(done.uploaded === 1 ? word('uploadedOne') : word('uploaded').replace('{count}', formatNumber(done.uploaded)));
            done?.copies.forEach(({ title }) => notify(word('keptBoth').replace('{title}', title), { type: 'info', duration: 10000 }));
        });
    }, [t, formatNumber]);

    if (!offline && !waiting && !refused.length) return null;
    const words = (key) => t(`admin.desktop.offline.${key}`);
    const names = [...new Set(refused.map(({ name, body }) => name || body.title || body.name || body.item || body.url || words('unnamed')))];

    const discard = async () => {
        if (await confirmAction(words('discardConfirm'), { itemName: names.join(', '), confirmLabel: words('discard') })) discardRefused();
    };

    return (
        <div className="desktop-offline" role="status">
            {offline && (
                <p>
                    <strong>{words('title')}</strong> {words('help')}
                    {waiting > 0 && <> {waiting === 1 ? words('waitingOne') : words('waiting').replace('{count}', formatNumber(waiting))}</>}
                </p>
            )}
            {!offline && waiting > 0 && <p>{words('uploading')}</p>}
            {refused.length > 0 && (
                <p>
                    {words('refused').replace('{names}', names.join(', '))}
                    <RetryButton onRetry={retryRefused} />
                    <button type="button" onClick={discard}>{words('discard')}</button>
                </p>
            )}
        </div>
    );
};

export default OfflineStatus;
