import React from 'react';
import { useContent } from '../../../utils/ContentContext';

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
                <button type="submit" className="cms-btn cms-btn-primary">{t('admin.actions.done')}</button>
            )}
        </div>
    );
};
