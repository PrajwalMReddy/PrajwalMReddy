import React, { useSyncExternalStore } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { onSaveStatus, saveStatus } from './cmsSaves';

/** Says that changes are saved on their own, and how the last ones fared. */
export const CmsSaveStatus = () => {
    const { t } = useContent();
    const status = useSyncExternalStore(onSaveStatus, saveStatus);
    return (
        <span className={`cms-save-status is-${status}`} role="status">
            {t(`admin.autoSave.${status}`)}
        </span>
    );
};

/** The end of every add and edit window. Something new is added with a button; edits save on their own. */
export const CmsModalFooter = ({ isNew, addLabel, onClose }) => {
    const { t } = useContent();
    return (
        <div className="cms-modal-footer">
            {isNew ? (
                <>
                    <button type="button" className="cms-btn cms-btn-secondary" onClick={onClose}>
                        {t('admin.actions.cancel')}
                    </button>
                    <button type="submit" className="cms-btn cms-btn-primary">{addLabel}</button>
                </>
            ) : (
                <>
                    <CmsSaveStatus />
                    <button type="submit" className="cms-btn cms-btn-primary">{t('admin.actions.done')}</button>
                </>
            )}
        </div>
    );
};
