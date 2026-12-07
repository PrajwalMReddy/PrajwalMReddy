import React, {useEffect} from 'react';
import {useContent} from '../utils/ContentContext';
import SideNav from './SideNav';
import Footer from './Footer';
import PageBlocks from './PageBlocks';

// The home page is whatever blocks its layout lists, in order (set in the CMS).
const Home = () => {
    const {t, homeLayout} = useContent();

    useEffect(() => {
        document.title = t('pageTitles.home');
        console.log(t('plane'));
    }, [t]);

    return (
        <div id="app-root">
            <SideNav/>
            <main>
                <PageBlocks layout={homeLayout} page="home"/>
            </main>
            <Footer/>
        </div>
    );
};

export default Home;
