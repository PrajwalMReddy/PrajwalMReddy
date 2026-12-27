import React from 'react';
import { useContent } from '../../../../utils/ContentContext';
import { translate, translatePage } from '../../../../utils/translate';
import { CopyButton, Failed, Loading, OutsideLink, ReadButton } from './parts';
import { useAnswer } from './useAnswer';

/** The text in the target language, 'en' or 'kn'. */
const Translation = ({ text, target }) => {
    const { t } = useContent();
    const { status, answer, retry } = useAnswer((signal) => translate(text, target, signal));
    return (
        <>
            {status === 'loading' && <Loading />}
            {status === 'error' && <Failed message={t('admin.library.selection.translateFailed')} onRetry={retry} />}
            {status === 'ready' && <p className="library-lookup-main" lang={target}>{answer}</p>}
            {status !== 'loading' && (
                <div className="library-lookup-foot">
                    <OutsideLink href={translatePage(text, target)}>{t('admin.library.selection.openTranslate')}</OutsideLink>
                    {status === 'ready' && (
                        <span>
                            <ReadButton text={answer} />
                            <CopyButton text={answer} />
                        </span>
                    )}
                </div>
            )}
        </>
    );
};

export default Translation;
