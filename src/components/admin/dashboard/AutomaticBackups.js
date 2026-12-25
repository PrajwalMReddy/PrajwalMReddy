import React, { useCallback, useEffect, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { backupStatus, chooseBackupFolder, stopBackups } from '../../../utils/desktop';
import { showAlert } from '../../../utils/adminDialog';
import '../../../admin-desktop.css';

/** Weekly backups made by the desktop app, into a folder of this computer. Shown only in the app. */
const AutomaticBackups = () => {
    const { t, formatDate } = useContent();
    const [status, setStatus] = useState(null);

    const refresh = useCallback(() => backupStatus().then(setStatus, () => {}), []);

    useEffect(() => {
        refresh();
        // The backup itself is made in the background, soon after a folder is chosen
        const timer = setInterval(refresh, 5000);
        return () => clearInterval(timer);
    }, [refresh]);

    const run = async (action) => {
        try {
            await action();
        } catch {
            showAlert(t('admin.settings.data.automatic.failed'));
        }
        refresh();
    };

    if (!status) return null;
    const { folder, found, last } = status;
    const label = (key) => t(`admin.settings.data.automatic.${key}`);

    let state = label('none');
    if (!found) state = label('folderMissing');
    else if (last) state = formatDate(new Date(`${last}T00:00`));

    return (
        <div className="admin-data-automatic">
            <h5>{label('title')}</h5>
            <p className="admin-settings-help-text">{label('help')}</p>
            {folder && (
                <dl>
                    <dt>{label('folder')}</dt>
                    <dd>{folder}</dd>
                    <dt>{label('state')}</dt>
                    <dd>{state}</dd>
                </dl>
            )}
            <div className="admin-data-action-row">
                <button type="button" className="admin-settings-btn-secondary" onClick={() => run(chooseBackupFolder)}>
                    {label(folder ? 'change' : 'choose')}
                </button>
                {folder && (
                    <button type="button" className="admin-settings-btn-secondary" onClick={() => run(stopBackups)}>
                        {label('stop')}
                    </button>
                )}
            </div>
        </div>
    );
};

export default AutomaticBackups;
