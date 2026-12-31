import React, {lazy, Suspense, useEffect, useMemo, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import { useContent } from '../utils/ContentContext';
import SideNav from './SideNav';
import Footer from './Footer';
import {getBlogPostBySlug} from '../utils/blogUtils';
import NotFound from './NotFound';

class ComponentErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }
    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }
    render() {
        if (this.state.hasError) {
            const errorLabel = this.props.t('failedToLoadComponent');
            return (
                <div className="blog-post-error">
                    <p>{errorLabel} <code>{this.props.componentName}</code></p>
                    <p style={{ fontSize: '0.85rem', color: 'var(--ui-text-muted)' }}>{this.state.error?.message}</p>
                </div>
            );
        }
        return this.props.children;
    }
}

const BlogPost = () => {
    const {slug} = useParams();
    const navigate = useNavigate();
    const {language, t, formatNumber} = useContent();
    const [blogData, setBlogData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const loadBlogPost = async () => {
            let redirecting = false;
            try {
                setLoading(true);

                // language-aware fetch
                const post = await getBlogPostBySlug(slug, language);

                // External (e.g. Substack) posts live elsewhere: send the visitor there
                // instead of showing a page with only a header.
                if (post.type === 'external' && post.externalUrl) {
                    const target = /^https?:\/\//i.test(post.externalUrl) ? post.externalUrl : `https://${post.externalUrl}`;
                    redirecting = true;
                    window.location.replace(target);
                    return;
                }

                setBlogData(post);

                const postTitle = post.title;
                const baseTitle = t('pageTitles.blog');
                document.title = `${postTitle} | ${baseTitle}`;
            } catch (err) {
                setError(err.message);
            } finally {
                // Keep the loading view up while the browser leaves for the external post.
                if (!redirecting) setLoading(false);
            }
        };

        loadBlogPost();
    }, [slug, language, navigate, t]);

    const CustomComponent = useMemo(() => {
        if ((blogData?.type === 'custom' || blogData?.source === 'custom') && blogData?.component) {
            try {
                return lazy(() => import(/* webpackExclude: /[\\/]admin[\\/]|\.css$/ */ `./${blogData.component}`));
            } catch (e) {
                console.error(t('logs.blogImportError'), e);
                return null;
            }
        }
        return null;
    }, [blogData?.type, blogData?.source, blogData?.component, t]);

    if (loading) {
        return (
            <div id="app-root">
                <SideNav/>
                <main className="is-loading">
                    <div className="blog-post-loading">{t('loading')}</div>
                </main>
                <Footer/>
            </div>
        );
    }

    if (error) {
        return <NotFound/>;
    }

    if (!blogData) return null;

    // Full-page standalone custom components (or custom components without separate article content)
    const isStandalone = Boolean(
        blogData.standalone ||
        blogData.isFullPage ||
        blogData.fullPage ||
        (!blogData.content && CustomComponent)
    );

    if (CustomComponent && isStandalone) {
        return (
            <ComponentErrorBoundary componentName={blogData.component} t={t}>
                <Suspense fallback={
                    <div id="app-root">
                        <SideNav/>
                        <main>
                            <div className="blog-post-loading">{t('loading')}</div>
                        </main>
                        <Footer/>
                    </div>
                }>
                    <CustomComponent post={blogData} customData={blogData.customData || blogData.data} data={blogData.customData || blogData.data} />
                </Suspense>
            </ComponentErrorBoundary>
        );
    }

    const renderAuthor = (author) => {
        if (!author) return null;
        const authorTemplate = t('byAuthor');
        return authorTemplate.includes('{author}') ? authorTemplate.replace('{author}', author) : `${t('byPrefix')}${author}`;
    };

    return (
        <div id="app-root">
            <SideNav/>
            <main>
                <article className="blog-post">
                    <header className="blog-post-header">
                        <h1 className="blog-post-title">{blogData.title}</h1>
                        {blogData.description && (
                            <h2 className="blog-post-description">{blogData.description}</h2>
                        )}

                        <div className="blog-post-meta">
                            <time className="blog-post-date">
                                {formatNumber(blogData.date)}
                            </time>

                            {blogData.author && (
                                <span className="blog-post-author">
                                    {renderAuthor(blogData.author)}
                                </span>
                            )}
                        </div>
                    </header>

                    {blogData.content && (
                        <div
                            className="blog-post-content"
                            dangerouslySetInnerHTML={{__html: blogData.content}}
                        />
                    )}

                    {CustomComponent && (
                        <div className="blog-post-content blog-post-custom-component">
                            <ComponentErrorBoundary componentName={blogData.component} t={t}>
                                <Suspense fallback={<div className="blog-post-loading">{t('loadingComponent')}</div>}>
                                    <CustomComponent post={blogData} customData={blogData.customData || blogData.data} data={blogData.customData || blogData.data} />
                                </Suspense>
                            </ComponentErrorBoundary>
                        </div>
                    )}
                </article>
            </main>
            <Footer/>
        </div>
    );
};

export default BlogPost;

