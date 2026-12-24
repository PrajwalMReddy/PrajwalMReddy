import React, { useState, useEffect, useCallback } from 'react';
import { dashboardApi } from '../../../utils/dashboardApi';
import { useContent } from '../../../utils/ContentContext';
import { listItems, saveLink } from '../../../utils/libraryApi';
import { notify } from '../../../utils/adminDialog';
import { cleanUrl } from '../../../../lib/webAddress';
import SaveStory from './SaveStory';

function formatNewsDate(dateString, t, formatNumber) {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';

    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    if (diffMs < 0) {
        return t('admin.news.justNow');
    }

    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) {
        return t('admin.news.justNow');
    }
    if (diffMins === 1) {
        return t('admin.news.minuteAgo');
    }
    if (diffMins < 60) {
        return t('admin.news.minutesAgo').replace('{count}', formatNumber(diffMins));
    }
    if (diffHours === 1) {
        return t('admin.news.hourAgo');
    }
    if (diffHours < 24) {
        return t('admin.news.hoursAgo').replace('{count}', formatNumber(diffHours));
    }
    if (diffDays === 1) {
        return t('admin.news.yesterday');
    }
    return t('admin.news.daysAgo').replace('{count}', formatNumber(diffDays));
}

const PAGE_SIZE = 5;
const FEED_STORAGE_KEY = 'dashboard.newsFeed';
const FEEDS = ['all', 'following'];

function readSavedFeed() {
    try {
        const saved = window.localStorage.getItem(FEED_STORAGE_KEY);
        return FEEDS.includes(saved) ? saved : 'all';
    } catch (_) {
        return 'all';
    }
}

function feedParams(feed) {
    return feed === 'following' ? { feed: 'following' } : { format: 'flat' };
}

const ExecutiveBriefing = () => {
    const { t, formatNumber, language } = useContent();
    const [newsArticles, setNewsArticles] = useState([]);
    const [newsOffset, setNewsOffset] = useState(0);
    const [hasMoreNews, setHasMoreNews] = useState(true);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [feed, setFeed] = useState(readSavedFeed);
    const [feedInfo, setFeedInfo] = useState(null);

    const [saved, setSaved] = useState({}); // address → Library item id, or 'saving'

    // Without this list the buttons still work: the server never saves an address twice
    useEffect(() => {
        listItems()
            .then((items) => setSaved((prev) => ({
                ...Object.fromEntries(items.filter((item) => item.url).map((item) => [item.url, item.id])),
                ...prev,
            })))
            .catch(() => {});
    }, []);

    const handleSaveStory = async (story) => {
        const url = cleanUrl(story.url);
        setSaved((prev) => ({ ...prev, [url]: 'saving' }));
        try {
            const item = await saveLink(url, { name: story.title, site: story.source });
            setSaved((prev) => ({ ...prev, [url]: item.id }));
            notify(t('admin.news.savedToLibrary'));
        } catch (err) {
            console.error('Story not saved:', err);
            setSaved(({ [url]: _, ...rest }) => rest);
            notify(t('admin.news.saveFailed'), { type: 'error' });
        }
    };

    const loadNews = useCallback(async (forceFresh = false) => {
        try {
            setError(null);
            const res = await dashboardApi.getNews({
                ...feedParams(feed),
                limit: PAGE_SIZE,
                offset: 0,
                ...(forceFresh ? { fresh: 'true' } : {}),
            });
            setFeedInfo(feed === 'following'
                ? { followingCount: res?.followingCount ?? 0, windowDays: res?.windowDays ?? 7 }
                : null);

            const initialNews = Array.isArray(res?.articles) ? res.articles : [];
            setNewsArticles(initialNews);
            setNewsOffset(0);
            if (typeof res?.hasMore === 'boolean') {
                setHasMoreNews(res.hasMore);
            } else {
                setHasMoreNews(initialNews.length >= PAGE_SIZE);
            }
        } catch (err) {
            console.error(t('logs.newsLoadError'), err);
            setError(err.message || t('admin.news.error'));
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [t, feed]);

    useEffect(() => {
        loadNews();
    }, [loadNews]);

    const handleSelectFeed = (next) => {
        if (next === feed) return;
        try {
            window.localStorage.setItem(FEED_STORAGE_KEY, next);
        } catch (_) {}
        setNewsArticles([]);
        setRefreshing(true);
        setFeed(next);
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        await loadNews(true);
    };

    const handleSeeMoreNews = async () => {
        if (loadingMore || !hasMoreNews) return;
        setLoadingMore(true);
        try {
            const nextOffset = newsOffset + PAGE_SIZE;
            const res = await dashboardApi.getNews({
                ...feedParams(feed),
                limit: PAGE_SIZE,
                offset: nextOffset,
            });
            const more = Array.isArray(res?.articles) ? res.articles : [];

            if (more.length === 0) {
                setHasMoreNews(false);
            } else {
                setNewsArticles((prev) => {
                    const existingUrls = new Set(prev.map((a) => a.url));
                    const fresh = more.filter((a) => !existingUrls.has(a.url));
                    return [...prev, ...fresh];
                });
                setNewsOffset(nextOffset);
                if (typeof res?.hasMore === 'boolean') {
                    setHasMoreNews(res.hasMore);
                } else if (more.length < PAGE_SIZE) {
                    setHasMoreNews(false);
                }
            }
        } catch (err) {
            console.error(t('logs.moreNewsLoadError'), err);
        } finally {
            setLoadingMore(false);
        }
    };

    if (loading) {
        return (
            <div className="briefing-memo-document memo-news-loading-card" style={{ textAlign: 'center' }}>
                <div className="memo-news-loading-spinner" />
                <div className="memo-news-loading-title">
                    {t('admin.news.loading')}
                </div>
                <div className="memo-news-loading-sub">
                    {t('admin.news.fetchingLatest')}
                </div>
            </div>
        );
    }

    return (
        <article className="briefing-memo-document" aria-label={t('admin.news.recentNews')}>
            {/* Header */}
            <header className="memo-masthead">
                <div className="memo-header-top">
                    <h2 className="memo-title">
                        {t('admin.news.recentNews')}
                    </h2>
                    <div className="memo-news-feed-switch" role="tablist" aria-label={t('admin.news.feedSwitch')}>
                        {FEEDS.map((key) => (
                            <button
                                key={key}
                                type="button"
                                role="tab"
                                aria-selected={feed === key}
                                className={`memo-news-feed-btn ${feed === key ? 'active' : ''}`}
                                onClick={() => handleSelectFeed(key)}
                            >
                                {key === 'following' ? t('admin.news.feedFollowing') : t('admin.news.feedAll')}
                            </button>
                        ))}
                    </div>
                </div>
            </header>

            {/* Error Notification */}
            {error && (
                <div className="memo-news-error">
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={handleRefresh}
                        className="memo-news-retry-btn"
                    >
                        {t('admin.news.retry')}
                    </button>
                </div>
            )}

            {/* Recent News List */}
            <main>
                {newsArticles.length > 0 ? (
                    <>
                        <ul className="memo-news-flat-list">
                            {newsArticles.map((item, idx) => (
                                <li key={item.id || item.url || idx} className="memo-news-flat-item">
                                    <SaveStory story={item} saved={saved[cleanUrl(item.url)]} onSave={handleSaveStory} />
                                    <div>
                                        <a
                                            href={item.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="memo-news-headline-link"
                                        >
                                            {item.title}
                                        </a>
                                    </div>
                                    <div className="memo-news-meta-row" style={{ marginTop: '0.25rem' }}>
                                        <span className="memo-news-source">{item.source}</span>
                                        {item.author && item.author !== item.source && (
                                            <>
                                                <span className="memo-news-dot">&middot;</span>
                                                <span className="memo-news-author">{item.author}</span>
                                            </>
                                        )}
                                        {item.publishedAt && (
                                            <>
                                                <span className="memo-news-dot">&middot;</span>
                                                <span
                                                    className="memo-news-date"
                                                    title={new Date(item.publishedAt).toLocaleString(language === 'kn' ? 'kn-IN' : 'en-US')}
                                                >
                                                    {formatNewsDate(item.publishedAt, t, formatNumber)}
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>

                        {/* Pagination / Status */}
                        <div className="memo-news-more-wrap">
                            {hasMoreNews ? (
                                <button
                                    type="button"
                                    className="memo-see-more-btn"
                                    onClick={handleSeeMoreNews}
                                    disabled={loadingMore}
                                >
                                    {loadingMore ? t('admin.news.loadingMore') : t('admin.news.seeMoreNews')}
                                </button>
                            ) : (
                                <div className="memo-all-caught-up">
                                    {t('admin.news.allCaughtUp')}
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    !error && (refreshing ? (
                        <div className="memo-news-empty">
                            {t('admin.news.loading')}
                        </div>
                    ) : feed === 'following' && feedInfo?.followingCount === 0 ? (
                        <div className="memo-news-empty">
                            {t('admin.news.followingNone')}
                        </div>
                    ) : (
                        <div className="memo-news-empty">
                            {feed === 'following'
                                ? t('admin.news.followingEmpty', { days: formatNumber(feedInfo?.windowDays ?? 7) })
                                : t('admin.news.empty')}
                        </div>
                    ))
                )}
            </main>
        </article>
    );
};

export default ExecutiveBriefing;
