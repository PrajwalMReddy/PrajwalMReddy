import React, {useEffect} from 'react';
import { useContent } from '../utils/ContentContext';
import SideNav from './SideNav';
import Footer from './Footer';
import PageBlocks from './PageBlocks';

// The About page is whatever blocks its layout lists, in order (set in the CMS).
const Contact = () => {
    const {t, aboutLayout} = useContent();

    useEffect(() => {
        document.title = t('pageTitles.contact');
    }, [t]);

    return (
        <div id="app-root">
            <SideNav/>
            <main id="main-content">
                <PageBlocks layout={aboutLayout} page="about"/>
            </main>
            <Footer/>
        </div>
    );
};

export default Contact;
