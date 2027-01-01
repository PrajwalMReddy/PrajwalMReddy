import React, { useEffect, useRef, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { notify } from '../../../utils/adminDialog';
import { ACCEPTED_IMAGES, pictureReplaced, uploadImage } from '../../../utils/cmsImages';

/** Where a picture is. Older content leaves out the first slash. */
const addressOf = (value) => (!value || /^(https?:|data:|\/)/.test(value) ? value : `/${value}`);

/** A picture in a form: uploaded from the device, by choosing a file or dropping it on the field. */
const CmsImageUploader = ({ value, onChange, label, helpText }) => {
    const { t } = useContent();
    const [broken, setBroken] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [dropping, setDropping] = useState(false);
    const fileRef = useRef(null);
    const address = addressOf(typeof value === 'string' ? value.trim() : '');

    useEffect(() => setBroken(false), [address]);

    const upload = async (file) => {
        setDropping(false);
        if (!file || uploading) return;
        setUploading(true);
        try {
            const { url } = await uploadImage(file);
            pictureReplaced(address);
            onChange(url);
        } catch (error) {
            console.error('Image not uploaded:', error);
            notify(t(`admin.ui.cmsImageUploader.errors.${error.code || 'failed'}`), { type: 'error' });
        }
        setUploading(false);
    };

    const hasFile = (event) => Array.from(event.dataTransfer.types).includes('Files');
    const choose = () => fileRef.current.click();

    return (
        <div
            className={`cms-uploader-container${dropping ? ' is-dropping' : ''}`}
            onDragOver={(event) => {
                if (!hasFile(event)) return;
                event.preventDefault();
                setDropping(true);
            }}
            onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDropping(false); }}
            onDrop={(event) => {
                if (!hasFile(event)) return;
                event.preventDefault();
                upload(event.dataTransfer.files[0]);
            }}
        >
            <span className="cms-form-label">{label}</span>
            <input
                ref={fileRef}
                type="file"
                accept={ACCEPTED_IMAGES}
                hidden
                onChange={(event) => {
                    upload(event.target.files[0]);
                    event.target.value = ''; // so that the same file can be chosen again
                }}
            />
            {address ? (
                <div className="cms-uploader-picture">
                    {broken
                        ? <span className="cms-uploader-broken">{t('admin.ui.cmsImageUploader.noPreview')}</span>
                        : <img src={address} alt={t('admin.ui.cmsImageUploader.selectedPreview')} onError={() => setBroken(true)}/>}
                    <div className="cms-uploader-actions">
                        <button type="button" className="cms-btn cms-btn-sm cms-btn-secondary" disabled={uploading} onClick={choose}>
                            {t(`admin.ui.cmsImageUploader.${uploading ? 'uploading' : 'replace'}`)}
                        </button>
                        <button type="button" className="cms-btn cms-btn-sm cms-btn-danger" disabled={uploading} onClick={() => onChange('')}>
                            {t('admin.ui.cmsImageUploader.remove')}
                        </button>
                    </div>
                </div>
            ) : (
                <button type="button" className="cms-uploader-empty" disabled={uploading} onClick={choose}>
                    {t(`admin.ui.cmsImageUploader.${uploading ? 'uploading' : 'upload'}`)}
                </button>
            )}
            {helpText && <p className="cms-form-help">{helpText}</p>}
        </div>
    );
};

export default CmsImageUploader;
