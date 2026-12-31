import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { tStatic } from '../../../locales';
import { confirmAction, showAlert } from '../../../utils/adminDialog';
import useAutoSave from './useAutoSave';
import { CmsModalFooter } from './CmsSaving';

// Empty form shape: every string comes from the CMS, none are hardcoded here.
const DEFAULT_HOME_DATA = {
    title: { en: '', kn: '' },
    intro: { en: '', kn: '' },
    subtitle: { en: '', kn: '' },
    description: { en: '', kn: '' },
    skillsTitle: { en: '', kn: '' },
    skills: [],
};

const DEFAULT_SKILL = {
    id: '',
    name: { en: '', kn: '' },
};

const CmsHome = ({ data, onSave }) => {
    const { t, language, formatNumber } = useContent();

    const [formState, setFormState] = useState(() => {
        if (data && (data.title || data.skills)) {
            return {
                title: { en: data.title?.en ?? DEFAULT_HOME_DATA.title.en, kn: data.title?.kn ?? DEFAULT_HOME_DATA.title.kn },
                intro: { en: data.intro?.en ?? DEFAULT_HOME_DATA.intro.en, kn: data.intro?.kn ?? DEFAULT_HOME_DATA.intro.kn },
                subtitle: { en: data.subtitle?.en ?? DEFAULT_HOME_DATA.subtitle.en, kn: data.subtitle?.kn ?? DEFAULT_HOME_DATA.subtitle.kn },
                description: { en: data.description?.en ?? DEFAULT_HOME_DATA.description.en, kn: data.description?.kn ?? DEFAULT_HOME_DATA.description.kn },
                skillsTitle: { en: data.skillsTitle?.en ?? DEFAULT_HOME_DATA.skillsTitle.en, kn: data.skillsTitle?.kn ?? DEFAULT_HOME_DATA.skillsTitle.kn },
                skills: Array.isArray(data.skills) ? data.skills : DEFAULT_HOME_DATA.skills,
            };
        }
        return DEFAULT_HOME_DATA;
    });

    const [langTab, setLangTab] = useState(language);

    // Sync tab when global language changes
    useEffect(() => {
        if (language) {
            setLangTab(language);
        }
    }, [language]);

    // Skills state
    const [searchSkills, setSearchSkills] = useState('');
    const [isSkillModalOpen, setIsSkillModalOpen] = useState(false);
    const [editingSkillIdx, setEditingSkillIdx] = useState(null);
    const [skillState, setSkillState] = useState(DEFAULT_SKILL);
    const openedWith = useRef(null); // as it was before any edit
    const [skillModalLang, setSkillModalLang] = useState(language);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setIsSkillModalOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    useAutoSave('home', formState, onSave);

    const handleTextChange = (field, lang, value) => {
        setFormState((prev) => ({
            ...prev,
            [field]: {
                ...prev[field],
                [lang]: value,
            },
        }));
    };

    const getLocalized = (obj, fallback = '') => {
        if (!obj) return fallback;
        if (typeof obj === 'string') return obj;
        const current = langTab || language;
        const alt = current === 'kn' ? 'en' : 'kn';
        return obj[current] || obj[alt] || Object.values(obj).find((v) => typeof v === 'string' && v.trim() !== '') || fallback;
    };

    // --- Skills Handlers ---
    const filteredSkills = useMemo(() => {
        return formState.skills.filter((s) => {
            const enName = typeof s.name === 'object' ? s.name.en || '' : s.name || '';
            const knName = typeof s.name === 'object' ? s.name.kn || '' : '';
            return !searchSkills || enName.toLowerCase().includes(searchSkills.toLowerCase()) || knName.toLowerCase().includes(searchSkills.toLowerCase());
        });
    }, [formState.skills, searchSkills]);

    const handleMoveSkill = (idx, direction) => {
        const targetIdx = idx + direction;
        if (targetIdx < 0 || targetIdx >= formState.skills.length) return;

        const updated = [...formState.skills];
        const [moved] = updated.splice(idx, 1);
        updated.splice(targetIdx, 0, moved);

        setFormState({ ...formState, skills: updated });
    };

    const handleDeleteSkill = async (idx) => {
        const skill = formState.skills[idx];
        const name = getLocalized(skill.name, '');
        if (!(await confirmAction(t('admin.messages.confirmDelete'), { itemName: name }))) return;

        const updated = formState.skills.filter((_, i) => i !== idx);
        setFormState({ ...formState, skills: updated });
    };

    const handleOpenAddSkill = () => {
        setEditingSkillIdx(null);
        setSkillState({ id: `skill-${Date.now()}`, name: { en: '', kn: '' } });
        setSkillModalLang(langTab || language || 'kn');
        setIsSkillModalOpen(true);
    };

    const handleOpenEditSkill = (skill, idx) => {
        setEditingSkillIdx(idx);
        openedWith.current = {
            id: skill.id || `skill-${idx}`,
            name: {
                en: typeof skill.name === 'object' ? (skill.name.en ?? '') : (skill.name ?? ''),
                kn: typeof skill.name === 'object' ? (skill.name.kn ?? '') : '',
            },
        };
        setSkillState(openedWith.current);
        setSkillModalLang(langTab || language);
        setIsSkillModalOpen(true);
    };

    const hasSkillName = Boolean(skillState.name.en.trim() || skillState.name.kn.trim());

    const withSkill = () => {
        const skill = {
            id: skillState.id || `skill-${Date.now()}`,
            name: {
                en: (skillState.name.en || skillState.name.kn || '').trim(),
                kn: (skillState.name.kn || skillState.name.en || '').trim(),
            },
        };
        return editingSkillIdx !== null
            ? formState.skills.map((s, idx) => (idx === editingSkillIdx ? skill : s))
            : [...formState.skills, skill];
    };

    // Edits to a skill go into the form as they are typed, and are saved with it
    useEffect(() => {
        if (isSkillModalOpen && editingSkillIdx !== null && skillState !== openedWith.current && hasSkillName) {
            setFormState((prev) => ({ ...prev, skills: withSkill() }));
        }
    }, [skillState]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleSubmitSkill = (e) => {
        e.preventDefault();
        if (!hasSkillName) {
            showAlert(t('admin.cmsToast.skillNameRequired'));
            return;
        }
        if (editingSkillIdx === null) setFormState({ ...formState, skills: withSkill() });
        setIsSkillModalOpen(false);
    };

    return (
        <div className="cms-container">
            {/* Action Bar */}
            <div className="cms-action-bar">
                <div className="cms-action-bar-left">
                    <div className="cms-lang-pills">
                        <button
                            type="button"
                            className={`cms-lang-pill-btn ${langTab === 'en' ? 'active' : ''}`}
                            onClick={() => setLangTab('en')}
                        >
                            {t('admin.labels.english')}
                        </button>
                        <button
                            type="button"
                            className={`cms-lang-pill-btn ${langTab === 'kn' ? 'active' : ''}`}
                            onClick={() => setLangTab('kn')}
                        >
                            {t('admin.labels.kannada')}
                        </button>
                    </div>
                </div>

            </div>

            {/* SECTION 1: HERO & INTRODUCTION */}
            <div className="cms-form-card">
                <div className="cms-form-card-header">
                    <h3 className="cms-form-heading" style={{ fontSize: '1.05rem', margin: 0 }}>
                        {t('admin.home.heroHeading')} ({langTab === 'en' ? t('admin.labels.english') : t('admin.labels.kannada')})
                    </h3>
                    <p className="cms-form-card-sub">
                        {t('admin.home.heroDesc')}
                    </p>
                </div>

                <div className="cms-form-row" style={{ marginBottom: '0.85rem' }}>
                    <div className="cms-form-group">
                        <label className="cms-form-label">{t('admin.home.titleGreeting')}</label>
                        <input
                            type="text"
                            className="cms-input"
                            value={formState.title[langTab] || ''}
                            onChange={(e) => handleTextChange('title', langTab, e.target.value)}
                            placeholder={tStatic('admin.examples.homeTitle', langTab)}
                        />
                    </div>
                    <div className="cms-form-group">
                        <label className="cms-form-label">{t('admin.home.introLine')}</label>
                        <input
                            type="text"
                            className="cms-input"
                            value={formState.intro[langTab] || ''}
                            onChange={(e) => handleTextChange('intro', langTab, e.target.value)}
                            placeholder={tStatic('admin.examples.homeIntro', langTab)}
                        />
                    </div>
                </div>

                <div className="cms-form-group" style={{ marginBottom: '0.85rem' }}>
                    <label className="cms-form-label">{t('admin.home.taglineRole')}</label>
                    <input
                        type="text"
                        className="cms-input"
                        value={formState.subtitle[langTab] || ''}
                        onChange={(e) => handleTextChange('subtitle', langTab, e.target.value)}
                        placeholder={tStatic('admin.examples.homeSubtitle', langTab)}
                    />
                </div>

                <div className="cms-form-group">
                    <label className="cms-form-label">{t('admin.home.bioDesc')}</label>
                    <textarea
                        className="cms-textarea"
                        rows={4}
                        value={formState.description[langTab] || ''}
                        onChange={(e) => handleTextChange('description', langTab, e.target.value)}
                        placeholder={tStatic('admin.examples.homeDescription', langTab)}
                    />
                </div>
            </div>

            {/* SECTION 2: PROGRAMMING SKILLS */}
            <div className="cms-form-card" style={{ marginBottom: 0 }}>
                <div className="cms-list-head">
                    <div className="cms-form-group">
                        <label className="cms-form-label" htmlFor="cms-skills-title">
                            {t('admin.home.skillsSectionHeading')} ({langTab === 'en' ? t('admin.labels.english') : t('admin.labels.kannada')})
                        </label>
                        <input
                            id="cms-skills-title"
                            type="text"
                            className="cms-input"
                            value={formState.skillsTitle[langTab] || ''}
                            onChange={(e) => handleTextChange('skillsTitle', langTab, e.target.value)}
                            placeholder={tStatic('admin.examples.skillsTitle', langTab)}
                            title={t('admin.home.skillsSectionHeadingHelp')}
                        />
                    </div>
                    <input
                        type="search"
                        className="cms-input"
                        placeholder={t('admin.placeholders.searchSkills')}
                        aria-label={t('admin.placeholders.searchSkills')}
                        value={searchSkills}
                        onChange={(e) => setSearchSkills(e.target.value)}
                    />
                    <button type="button" className="cms-btn cms-btn-primary" onClick={handleOpenAddSkill}>
                        {t('admin.actions.addSkill')}
                    </button>
                </div>

                {filteredSkills.length === 0 ? (
                    <div className="cms-empty-state">
                        <p className="cms-empty-title">{t('admin.messages.noSkills')}</p>
                        <p className="cms-empty-text">{t('admin.messages.adjustSearch')}</p>
                    </div>
                ) : (
                    <ul className="cms-skill-grid">
                        {filteredSkills.map((skill) => {
                            const idx = formState.skills.indexOf(skill);
                            const name = getLocalized(skill.name);
                            const button = (label, icon, onClick, disabled) => (
                                <button type="button" onClick={onClick} disabled={disabled} title={label} aria-label={`${label}: ${name}`}>
                                    {icon}
                                </button>
                            );
                            return (
                                <li key={skill.id || idx} className="cms-skill">
                                    <button type="button" className="cms-skill-name" title={`${t('admin.actions.edit')}: ${name}`}
                                        onClick={() => handleOpenEditSkill(skill, idx)}>
                                        {name}
                                    </button>
                                    {button(t('admin.actions.moveUp'), '▲', () => handleMoveSkill(idx, -1), idx === 0)}
                                    {button(t('admin.actions.moveDown'), '▼', () => handleMoveSkill(idx, 1), idx === formState.skills.length - 1)}
                                    {button(t('admin.actions.delete'), '✕', () => handleDeleteSkill(idx))}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>

            {/* Modal: Add / Edit Skill */}
            {isSkillModalOpen && (
                <div className="cms-modal-backdrop" onClick={() => setIsSkillModalOpen(false)}>
                    <div className="cms-modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
                        <div className="cms-modal-header">
                            <h3 className="cms-modal-title">{editingSkillIdx !== null ? t('admin.modals.editSkill') : t('admin.modals.newSkill')}</h3>
                            <button type="button" className="cms-modal-close-btn" onClick={() => setIsSkillModalOpen(false)}>
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSubmitSkill}>
                            <div className="cms-modal-body">
                                <div className="cms-lang-pills" style={{ marginBottom: '1.25rem' }}>
                                    <button
                                        type="button"
                                        className={`cms-lang-pill-btn ${skillModalLang === 'en' ? 'active' : ''}`}
                                        onClick={() => setSkillModalLang('en')}
                                    >
                                        {t('admin.labels.english')}
                                    </button>
                                    <button
                                        type="button"
                                        className={`cms-lang-pill-btn ${skillModalLang === 'kn' ? 'active' : ''}`}
                                        onClick={() => setSkillModalLang('kn')}
                                    >
                                        {t('admin.labels.kannada')}
                                    </button>
                                </div>

                                {skillModalLang === 'en' ? (
                                    <div className="cms-form-group">
                                        <label className="cms-form-label">{t('admin.labels.skillName')} ({t('admin.labels.english')})</label>
                                        <input
                                            type="text"
                                            className="cms-input"
                                            value={skillState.name.en}
                                            onChange={(e) => setSkillState((prev) => ({ ...prev, name: { ...prev.name, en: e.target.value } }))}
                                            placeholder={t('admin.placeholders.skillName')}
                                            autoFocus
                                        />
                                    </div>
                                ) : (
                                    <div className="cms-form-group">
                                        <label className="cms-form-label">{t('admin.labels.skillName')} ({t('admin.labels.kannada')})</label>
                                        <input
                                            type="text"
                                            className="cms-input"
                                            value={skillState.name.kn}
                                            onChange={(e) => setSkillState((prev) => ({ ...prev, name: { ...prev.name, kn: e.target.value } }))}
                                            placeholder={t('admin.ui.cmsHome.examplePlaceholder1')}
                                            autoFocus
                                        />
                                    </div>
                                )}
                            </div>

                            <CmsModalFooter
                                isNew={editingSkillIdx === null}
                                addLabel={t('admin.actions.addSkill')}
                                onClose={() => setIsSkillModalOpen(false)}
                            />
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CmsHome;
