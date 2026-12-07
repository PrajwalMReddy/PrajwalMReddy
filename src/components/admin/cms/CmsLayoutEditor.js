import React, { useEffect, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { confirmAction, showAlert } from '../../../utils/adminDialog';
import { BLOCK_TYPES, DEFAULT_LAYOUTS, REPEATABLE_TYPES, normalizeLayout } from '../../../utils/pageLayout';

const TYPE_LABEL_KEYS = {
    hero: 'admin.layout.typeHero',
    featuredProjects: 'admin.layout.typeFeaturedProjects',
    featuredExperience: 'admin.layout.typeFeaturedExperience',
    skills: 'admin.layout.typeSkills',
    aboutIntro: 'admin.layout.typeAboutIntro',
    links: 'admin.layout.typeLinks',
    notice: 'admin.layout.typeNotice',
    text: 'admin.layout.typeText',
};

const EMPTY_TEXT = { heading: { en: '', kn: '' }, body: { en: '', kn: '' } };

/**
 * Edits a page's layout (Home or About): the order of its blocks, which are shown, how
 * wide each is, and free text blocks. Every change saves right away, like reordering skills.
 */
const CmsLayoutEditor = ({ page, layout, onSaveLayout, saving }) => {
    const { t, language } = useContent();
    const [blocks, setBlocks] = useState(() => normalizeLayout(layout, page));
    const [textModal, setTextModal] = useState(null); // { idx: number | null, draft, lang }

    useEffect(() => {
        setBlocks(normalizeLayout(layout, page));
    }, [layout, page]);

    useEffect(() => {
        if (!textModal) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') setTextModal(null); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [textModal]);

    const commit = async (next, message = t('admin.layout.saved')) => {
        setBlocks(next);
        await onSaveLayout(next, message);
    };

    const update = (idx, changes) => commit(blocks.map((b, i) => (i === idx ? { ...b, ...changes } : b)));

    const move = (idx, dir) => {
        const target = idx + dir;
        if (target < 0 || target >= blocks.length) return;
        const next = [...blocks];
        const [moved] = next.splice(idx, 1);
        next.splice(target, 0, moved);
        commit(next, t('admin.cmsToast.reordered'));
    };

    const remove = async (idx) => {
        if (!(await confirmAction(t('admin.layout.confirmRemove')))) return;
        commit(blocks.filter((_, i) => i !== idx));
    };

    const reset = async () => {
        if (!(await confirmAction(t('admin.layout.confirmReset')))) return;
        commit(normalizeLayout(DEFAULT_LAYOUTS[page], page));
    };

    const present = new Set(blocks.map((b) => b.type));
    const addable = BLOCK_TYPES.filter((type) => REPEATABLE_TYPES.includes(type) || !present.has(type));

    const add = (type) => {
        if (!type) return;
        if (type === 'text') {
            setTextModal({ idx: null, draft: EMPTY_TEXT, lang: language || 'kn' });
            return;
        }
        const block = { id: `${type}-${Date.now()}`, type };
        if (type === 'links') block.style = page === 'about' ? 'rows' : 'compact';
        commit(normalizeLayout([...blocks, block], page));
    };

    const saveText = (e) => {
        e.preventDefault();
        const { idx, draft } = textModal;
        const has = (f) => (draft[f].en || '').trim() || (draft[f].kn || '').trim();
        if (!has('heading') && !has('body')) {
            showAlert(t('admin.layout.textRequired'));
            return;
        }
        const next = idx === null
            ? normalizeLayout([...blocks, { id: `text-${Date.now()}`, type: 'text', ...draft }], page)
            : blocks.map((b, i) => (i === idx ? { ...b, ...draft } : b));
        setTextModal(null);
        commit(next);
    };

    const setDraft = (field, value) => setTextModal((m) => ({
        ...m,
        draft: { ...m.draft, [field]: { ...m.draft[field], [m.lang]: value } },
    }));

    const blockName = (block) => {
        const typeLabel = t(TYPE_LABEL_KEYS[block.type]);
        if (block.type !== 'text') return typeLabel;
        const own = block.heading?.[language] || block.heading?.en || block.heading?.kn
            || (block.body?.[language] || block.body?.en || block.body?.kn || '').slice(0, 60);
        return own ? `${typeLabel}: ${own}` : typeLabel;
    };

    return (
        <div className="cms-form-card">
            <div className="cms-form-card-header" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div style={{ flex: '1 1 320px' }}>
                    <h3 className="cms-form-heading" style={{ fontSize: '1.05rem', margin: 0 }}>{t('admin.layout.title')}</h3>
                    <p className="cms-form-card-sub">{t(page === 'home' ? 'admin.layout.descHome' : 'admin.layout.descAbout')}</p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <select
                        className="cms-select"
                        value=""
                        onChange={(e) => add(e.target.value)}
                        disabled={saving}
                        aria-label={t('admin.layout.addBlock')}
                    >
                        <option value="">{t('admin.layout.addBlock')}</option>
                        {addable.map((type) => (
                            <option key={type} value={type}>{t(TYPE_LABEL_KEYS[type])}</option>
                        ))}
                    </select>
                    <button type="button" className="cms-btn cms-btn-sm cms-btn-secondary" onClick={reset} disabled={saving}>
                        {t('admin.layout.reset')}
                    </button>
                </div>
            </div>

            <div className="cms-list">
                {blocks.map((block, idx) => (
                    <div key={block.id} className="cms-item-row" style={block.hidden ? { opacity: 0.55 } : undefined}>
                        <div className="cms-item-main">
                            <div className="cms-item-content">
                                <div className="cms-item-header">
                                    <h4 className="cms-item-title">{blockName(block)}</h4>
                                    {block.hidden && <span className="cms-tag">{t('admin.layout.hiddenBadge')}</span>}
                                </div>
                                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.4rem' }}>
                                    <select
                                        className="cms-select"
                                        value={block.width}
                                        onChange={(e) => update(idx, { width: e.target.value })}
                                        disabled={saving}
                                    >
                                        <option value="full">{t('admin.layout.widthFull')}</option>
                                        <option value="half">{t('admin.layout.widthHalf')}</option>
                                    </select>
                                    {block.width === 'half' && (
                                        <select
                                            className="cms-select"
                                            value={block.side}
                                            onChange={(e) => update(idx, { side: e.target.value })}
                                            disabled={saving}
                                        >
                                            <option value="left">{t('admin.layout.sideLeft')}</option>
                                            <option value="right">{t('admin.layout.sideRight')}</option>
                                        </select>
                                    )}
                                    {block.type === 'links' && (
                                        <select
                                            className="cms-select"
                                            value={block.style}
                                            onChange={(e) => update(idx, { style: e.target.value })}
                                            disabled={saving}
                                        >
                                            <option value="compact">{t('admin.layout.linksCompact')}</option>
                                            <option value="rows">{t('admin.layout.linksRows')}</option>
                                        </select>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="cms-item-actions">
                            <button type="button" className="cms-btn-icon" onClick={() => move(idx, -1)} disabled={idx === 0 || saving} title={t('admin.actions.moveUp')}>▲</button>
                            <button type="button" className="cms-btn-icon" onClick={() => move(idx, 1)} disabled={idx === blocks.length - 1 || saving} title={t('admin.actions.moveDown')}>▼</button>
                            {block.type === 'text' && (
                                <button
                                    type="button"
                                    className="cms-btn cms-btn-sm cms-btn-secondary"
                                    onClick={() => setTextModal({ idx, draft: { heading: { ...block.heading }, body: { ...block.body } }, lang: language || 'kn' })}
                                >
                                    {t('admin.actions.edit')}
                                </button>
                            )}
                            <button type="button" className="cms-btn cms-btn-sm cms-btn-secondary" onClick={() => update(idx, { hidden: !block.hidden })} disabled={saving}>
                                {block.hidden ? t('admin.layout.show') : t('admin.layout.hide')}
                            </button>
                            <button type="button" className="cms-btn cms-btn-sm cms-btn-danger" onClick={() => remove(idx)} disabled={saving}>
                                {t('admin.layout.remove')}
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {textModal && (
                <div className="cms-modal-backdrop" onClick={() => setTextModal(null)}>
                    <div className="cms-modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '560px' }}>
                        <div className="cms-modal-header">
                            <h3 className="cms-modal-title">{textModal.idx === null ? t('admin.layout.newText') : t('admin.layout.editText')}</h3>
                            <button type="button" className="cms-modal-close-btn" onClick={() => setTextModal(null)}>✕</button>
                        </div>
                        <form onSubmit={saveText}>
                            <div className="cms-modal-body">
                                <div className="cms-lang-pills" style={{ marginBottom: '1.25rem' }}>
                                    {['en', 'kn'].map((lang) => (
                                        <button
                                            key={lang}
                                            type="button"
                                            className={`cms-lang-pill-btn ${textModal.lang === lang ? 'active' : ''}`}
                                            onClick={() => setTextModal((m) => ({ ...m, lang }))}
                                        >
                                            {lang === 'en' ? t('admin.labels.english') : t('admin.labels.kannada')}
                                        </button>
                                    ))}
                                </div>
                                <div className="cms-form-group" style={{ marginBottom: '0.85rem' }}>
                                    <label className="cms-form-label">{t('admin.layout.textHeading')}</label>
                                    <input
                                        type="text"
                                        className="cms-input"
                                        value={textModal.draft.heading[textModal.lang] || ''}
                                        onChange={(e) => setDraft('heading', e.target.value)}
                                        autoFocus
                                    />
                                </div>
                                <div className="cms-form-group">
                                    <label className="cms-form-label">{t('admin.layout.textBody')}</label>
                                    <textarea
                                        className="cms-textarea"
                                        rows={7}
                                        value={textModal.draft.body[textModal.lang] || ''}
                                        onChange={(e) => setDraft('body', e.target.value)}
                                    />
                                    <span style={{ fontSize: '0.75rem', color: 'var(--ui-text-muted)', marginTop: '0.25rem', display: 'block' }}>
                                        {t('admin.layout.textBodyHelp')}
                                    </span>
                                </div>
                            </div>
                            <div className="cms-modal-footer">
                                <button type="button" className="cms-btn cms-btn-secondary" onClick={() => setTextModal(null)}>{t('admin.actions.cancel')}</button>
                                <button type="submit" className="cms-btn cms-btn-primary">{t('admin.actions.save')}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CmsLayoutEditor;
