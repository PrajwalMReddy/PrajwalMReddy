import React from 'react';
import { useContent } from '../../../utils/ContentContext';

/** The one button that puts something on the home page, or takes it off, on every CMS tab. */
const FeatureButton = ({ featured, onToggle }) => {
    const { t } = useContent();
    return (
        <button
            type="button"
            className={`cms-star-btn${featured ? ' active' : ''}`}
            onClick={onToggle}
            aria-pressed={Boolean(featured)}
            aria-label={t('admin.cmsToast.featureHint')}
            title={featured ? t('admin.cmsToast.unfeatureHint') : t('admin.cmsToast.featureHint')}
        >
            <span aria-hidden="true">{featured ? '★' : '☆'}</span>
            <span className="cms-star-label">{featured ? t('admin.actions.featured') : t('admin.actions.feature')}</span>
        </button>
    );
};

/** Shows only what is on the home page; pressed again, everything. */
export const FeaturedFilter = ({ active, count, onToggle }) => {
    const { t, formatNumber } = useContent();
    return (
        <button type="button" className={`cms-filter-pill${active ? ' active' : ''}`} aria-pressed={active}
            onClick={onToggle} title={t('admin.ui.featuredFilterHint')}>
            ★ {t('admin.filters.featured')} ({formatNumber(count)})
        </button>
    );
};

export default FeatureButton;
