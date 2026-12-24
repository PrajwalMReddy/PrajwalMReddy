import React from 'react';
import { Link } from 'react-router-dom';
import { useContent } from '../../../utils/ContentContext';
import { BookmarkIcon } from '../library/icons';

/** Saves a news story to the Library; once saved, leads to it there. saved: item id, 'saving' or undefined. */
const SaveStory = ({ story, saved, onSave }) => {
    const { t } = useContent();
    const isSaved = Boolean(saved) && saved !== 'saving';
    const label = t(isSaved ? 'admin.news.openInLibrary' : 'admin.news.saveToLibrary');
    const props = { title: label, 'aria-label': `${label}: ${story.title}` };
    return isSaved ? (
        <Link className="memo-news-save is-saved" to={`/admin/library/${saved}`} {...props}><BookmarkIcon /></Link>
    ) : (
        <button type="button" className="memo-news-save" disabled={saved === 'saving'} onClick={() => onSave(story)} {...props}><BookmarkIcon /></button>
    );
};

export default SaveStory;
