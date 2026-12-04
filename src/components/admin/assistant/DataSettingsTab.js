import React, { useState, useEffect, useRef, useMemo } from 'react';
import { assistantApi } from '../../../utils/assistantApi';
import {
    downloadBackup,
    findDamagedCollections,
    getBackupVersion,
    migrateBackup,
    restoreBackup,
    undoLastRestore,
} from '../../../utils/backupClient';
import { useContent } from '../../../utils/ContentContext';

// Every collection the site stores, mapped to a category and a label key.
// Add new collections here so they show a proper name in both languages.
const KNOWN_COLLECTIONS = {
    todos: 'tasks',
    notes: 'notes',
    recurring_reminders: 'reminders',
    notification_reads: 'reminders',
    expenses: 'budget',
    income: 'budget',
    budget_plans: 'budget',
    budgetPlans: 'budget',
    networking_people: 'networking',
    networking_interactions: 'networking',
    assistant_alerts: 'assistant',
    assistant_digests: 'assistant',
    assistant_confirmations: 'assistant',
    oauth_tokens: 'access',
    dashboard_settings: 'settings',
};

const PREFIX_CATEGORIES = [
    ['cms_', 'content'],
    ['networking_', 'networking'],
    ['assistant_', 'assistant'],
    ['oauth_', 'access'],
];

function getCollectionInfo(name, t) {
    const raw = String(name || '');
    let category = KNOWN_COLLECTIONS[raw];
    if (!category) {
        const match = PREFIX_CATEGORIES.find(([prefix]) => raw.startsWith(prefix));
        category = match ? match[1] : 'other';
    }

    const labelKey = `admin.ui.dataSettingsTab.collectionNames.${raw}`;
    const translated = t(labelKey);
    const label = translated && translated !== labelKey ? translated : raw;

    return {
        category,
        categoryLabel: t(`admin.ui.dataSettingsTab.collectionCategories.${category}`),
        label,
    };
}

const DataSettingsTab = () => {
    const { t, formatNumber, formatDate, formatTime } = useContent();

    // Storage stats state
    const [stats, setStats] = useState(null);
    const [loadingStats, setLoadingStats] = useState(true);
    const [statsError, setStatsError] = useState('');

    // Backup export state
    const [downloadingBackup, setDownloadingBackup] = useState(false);
    // Sign-in tokens stay out of backups unless asked for: anyone with the file could use them
    const [includeSensitive, setIncludeSensitive] = useState(false);
    const [downloadProgress, setDownloadProgress] = useState(null); // { done, total }
    const [backupMessage, setBackupMessage] = useState(null); // { type: 'success' | 'error', text: '' }

    // Backup restore state
    const [dragActive, setDragActive] = useState(false);
    const [backupFile, setBackupFile] = useState(null);
    const [parsedBackup, setParsedBackup] = useState(null);
    const [restorePreview, setRestorePreview] = useState(null);
    const [fileError, setFileError] = useState('');
    const [restoreMode, setRestoreMode] = useState('merge'); // 'merge' | 'replace'
    const [selectedCollections, setSelectedCollections] = useState({}); // { [name]: boolean }
    const [replaceConfirmText, setReplaceConfirmText] = useState('');
    const [restoring, setRestoring] = useState(false);
    const [restoreResult, setRestoreResult] = useState(null);
    const [restoreProgress, setRestoreProgress] = useState(null); // { done, total }
    const [safetyBackup, setSafetyBackup] = useState(true);
    const [undoing, setUndoing] = useState(false);
    const [undoResult, setUndoResult] = useState(null);

    // Collection explorer sorting
    const [sortField, setSortField] = useState('storageSize'); // 'name' | 'category' | 'documents' | 'dataSize' | 'storageSize'
    const [sortDirection, setSortDirection] = useState('desc'); // 'asc' | 'desc'

    const fileInputRef = useRef(null);

    // Fetch live storage metrics
    const fetchStats = async () => {
        setLoadingStats(true);
        setStatsError('');
        try {
            const data = await assistantApi.getDatabaseStats();
            setStats(data);
        } catch (err) {
            console.error('Failed to load database stats:', err);
            setStatsError(err.message || t('admin.errors.loadFailed'));
        } finally {
            setLoadingStats(false);
        }
    };

    useEffect(() => {
        fetchStats();
    }, []);

    // Handle backup download
    const handleDownloadBackup = async () => {
        setDownloadingBackup(true);
        setBackupMessage(null);
        try {
            const result = await downloadBackup({
                includeSensitive,
                onProgress: ({ done, total }) => setDownloadProgress({ done, total }),
            });
            setBackupMessage({
                type: 'success',
                text: t('admin.settings.data.downloadSuccess', {
                    filename: result.filename,
                    size: formatSize(result.sizeBytes),
                }),
            });
        } catch (err) {
            console.error('Download backup failed:', err);
            setBackupMessage({
                type: 'error',
                text: t('admin.errors.requestFailed'),
            });
        } finally {
            setDownloadingBackup(false);
            setDownloadProgress(null);
        }
    };

    // Helper to format bytes
    const formatSize = (bytes) => {
        if (!bytes || bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    // Process selected backup file
    const processFile = (file) => {
        setFileError('');
        setRestoreResult(null);
        setParsedBackup(null);
        setRestorePreview(null);
        setReplaceConfirmText('');

        if (!file) {
            setBackupFile(null);
            return;
        }

        if (!file.name.endsWith('.json') && file.type !== 'application/json' && file.type !== '') {
            setFileError(t('admin.settings.data.invalidJsonError'));
            return;
        }

        setBackupFile(file);

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const text = e.target.result;
                const json = JSON.parse(text);
                if (!json || typeof json !== 'object' || Array.isArray(json)) {
                    throw new Error(t('admin.settings.data.noCollectionsError'));
                }

                // Catch a damaged or edited file before anything else
                const damaged = await findDamagedCollections(json);
                if (damaged.length > 0) {
                    throw new Error(t('admin.ui.dataSettingsTab.backupDamagedError', { p0: damaged.join(', ') }));
                }

                // Upgrade older backups to the current format; refuse ones from a newer site
                const backupVersion = getBackupVersion(json);
                let migrated;
                try {
                    migrated = migrateBackup(json);
                } catch (err) {
                    if (err.code === 'BACKUP_VERSION_TOO_NEW') {
                        throw new Error(t('admin.ui.dataSettingsTab.backupTooNewError', {
                            p0: formatNumber(backupVersion),
                            p1: formatNumber(stats?.backupFormat?.version || backupVersion - 1),
                        }));
                    }
                    throw new Error(t('admin.settings.data.invalidJsonError'));
                }

                const collectionsMap = migrated.backup.collections;
                const collectionNames = Object.keys(collectionsMap);
                if (collectionNames.length === 0) {
                    throw new Error(t('admin.settings.data.noCollectionsError'));
                }

                let totalDocs = 0;
                const summary = {};
                const initialSelected = {};
                collectionNames.forEach((name) => {
                    const count = collectionsMap[name].length;
                    summary[name] = count;
                    totalDocs += count;
                    initialSelected[name] = true;
                });

                setParsedBackup(migrated.backup);
                setSelectedCollections(initialSelected);
                setRestorePreview({
                    version: migrated.fromVersion,
                    currentFormatVersion: migrated.toVersion,
                    exportedAt: json.manifest?.exportedAt || null,
                    database: json.manifest?.database || 'personal_dashboard',
                    collectionsCount: collectionNames.length,
                    totalDocuments: totalDocs,
                    summary,
                });
            } catch (err) {
                console.error('Error parsing backup file:', err);
                setFileError(err instanceof SyntaxError ? t('admin.settings.data.invalidJsonError') : (err.message || t('admin.settings.data.invalidJsonError')));
                setBackupFile(null);
            }
        };
        reader.onerror = () => {
            setFileError(t('admin.ui.dataSettingsTab.failedToReadFileFromDisk'));
            setBackupFile(null);
        };
        reader.readAsText(file);
    };

    // File input change
    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (file) processFile(file);
    };

    // Drag and drop handlers
    const handleDrag = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true);
        } else if (e.type === 'dragleave') {
            setDragActive(false);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        const file = e.dataTransfer?.files?.[0];
        if (file) processFile(file);
    };

    const clearFile = () => {
        setBackupFile(null);
        setParsedBackup(null);
        setRestorePreview(null);
        setFileError('');
        setRestoreResult(null);
        setReplaceConfirmText('');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    // Toggle collection selection
    const handleToggleCollection = (colName) => {
        setSelectedCollections((prev) => ({
            ...prev,
            [colName]: !prev[colName],
        }));
    };

    const handleSelectAllCollections = (select) => {
        if (!restorePreview) return;
        const updated = {};
        Object.keys(restorePreview.summary).forEach((col) => {
            updated[col] = select;
        });
        setSelectedCollections(updated);
    };

    // Restore execution
    const handleRestore = async () => {
        if (!parsedBackup || !restorePreview) return;

        const colsToRestore = Object.keys(selectedCollections).filter((c) => selectedCollections[c]);
        if (colsToRestore.length === 0) {
            setFileError(t('admin.ui.dataSettingsTab.pleaseSelectAtLeastOneCollection'));
            return;
        }

        if (restoreMode === 'replace' && replaceConfirmText.trim().toUpperCase() !== 'RESTORE') {
            setFileError(t('admin.ui.dataSettingsTab.pleaseTypeRestoreInTheConfirmation'));
            return;
        }

        setRestoring(true);
        setFileError('');
        setRestoreResult(null);
        setUndoResult(null);

        // Save the current data to a file first, so it is safe even outside this site
        if (safetyBackup) {
            try {
                await downloadBackup({ includeSensitive: false, filenamePrefix: 'before-restore-backup' });
            } catch (err) {
                console.error('Safety backup failed:', err);
                setRestoreResult({ type: 'error', message: t('admin.ui.dataSettingsTab.safetyBackupFailed') });
                setRestoring(false);
                return;
            }
        }

        try {
            const res = await restoreBackup({
                backup: parsedBackup,
                names: colsToRestore,
                mode: restoreMode,
                onProgress: ({ done, total }) => setRestoreProgress({ done, total }),
            });

            if (res.totalFailed > 0) {
                setRestoreResult({
                    type: 'error',
                    message: t('admin.ui.dataSettingsTab.restorePartial', {
                        p0: formatNumber(res.totalDocumentsRestored),
                        p1: formatNumber(res.totalFailed),
                    }),
                });
            } else {
                setRestoreResult({
                    type: 'success',
                    message: t('admin.settings.data.restoreSuccess', {
                        cols: formatNumber(res.collectionsRestored),
                        docs: formatNumber(res.totalDocumentsRestored),
                    }),
                    details: res.details,
                });
            }
        } catch (err) {
            console.error('Database restore error:', err);
            const byCode = {
                RESTORE_COUNT_MISMATCH: 'restoreCountMismatch',
                RESTORE_WRITE_FAILED: 'restoreWriteFailed',
                RESTORE_NOT_ACTIVE: 'restoreNotActive',
            };
            const key = byCode[err.code] || 'restoreCancelled';
            setRestoreResult({ type: 'error', message: t(`admin.ui.dataSettingsTab.${key}`) });
        } finally {
            setRestoring(false);
            setRestoreProgress(null);
            // Refresh stats, which also brings in the undo option
            fetchStats();
        }
    };

    const handleUndoRestore = async () => {
        const count = stats?.lastRestore?.collections?.length || 0;
        if (!window.confirm(t('admin.ui.dataSettingsTab.undoRestoreConfirm', { p0: formatNumber(count) }))) return;
        setUndoing(true);
        setUndoResult(null);
        try {
            await undoLastRestore();
            setUndoResult({ type: 'success', message: t('admin.ui.dataSettingsTab.undoRestoreSuccess') });
            setRestoreResult(null);
        } catch (err) {
            console.error('Undo restore failed:', err);
            setUndoResult({ type: 'error', message: t('admin.ui.dataSettingsTab.undoRestoreFailed') });
        } finally {
            setUndoing(false);
            fetchStats();
        }
    };

    // Sort collections based on sortField and sortDirection
    const sortedCollections = useMemo(() => {
        if (!stats?.collections) return [];
        const list = stats.collections.map((col) => ({ ...col, ...getCollectionInfo(col.name, t) }));
        list.sort((a, b) => {
            let res = 0;
            switch (sortField) {
                case 'name': {
                    res = (a.label || a.name || '').localeCompare(b.label || b.name || '');
                    break;
                }
                case 'category': {
                    res = (a.categoryLabel || '').localeCompare(b.categoryLabel || '');
                    break;
                }
                case 'documents':
                    res = (a.count || 0) - (b.count || 0);
                    break;
                case 'dataSize':
                    res = (a.sizeBytes || 0) - (b.sizeBytes || 0);
                    break;
                case 'storageSize':
                default:
                    res = (a.storageSizeBytes || 0) - (b.storageSizeBytes || 0);
                    break;
            }
            return sortDirection === 'asc' ? res : -res;
        });
        return list;
    }, [stats?.collections, sortField, sortDirection, t]);

    const handleSort = (field) => {
        if (sortField === field) {
            setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortField(field);
            setSortDirection(field === 'name' || field === 'category' ? 'asc' : 'desc');
        }
    };

    const renderSortIcon = (field) => {
        if (sortField !== field) {
            return (
                <svg className="admin-data-sort-icon-neutral" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="7 15 12 20 17 15" />
                    <polyline points="7 9 12 4 17 9" />
                </svg>
            );
        }
        if (sortDirection === 'asc') {
            return (
                <svg className="admin-data-sort-icon-active" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="18 15 12 9 6 15" />
                </svg>
            );
        }
        return (
            <svg className="admin-data-sort-icon-active" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
            </svg>
        );
    };

    // Meter color calculation based on percentage used
    const getMeterColor = (pct) => {
        if (pct >= 90) return 'linear-gradient(90deg, #ef4444 0%, #dc2626 100%)';
        if (pct >= 75) return 'linear-gradient(90deg, #f59e0b 0%, #d97706 100%)';
        return 'linear-gradient(90deg, #10b981 0%, #059669 100%)';
    };

    const selectedColsCount = useMemo(() => {
        return Object.values(selectedCollections).filter(Boolean).length;
    }, [selectedCollections]);

    return (
        <div className="admin-settings-section admin-data-settings">
            {/* CARD 1: MONGODB STORAGE QUOTA & METRICS */}
            <div className="admin-settings-card admin-data-card">
                <div className="admin-settings-card-header">
                    <div className="admin-settings-card-header-left">
                        <div className="admin-data-title-row">
                            <h4 className="admin-settings-card-title">
                                {t('admin.settings.data.storageCardTitle')}
                            </h4>
                            <span className="admin-data-tier-badge">
                                {t('admin.settings.data.m0TierBadge')}
                            </span>
                        </div>
                        <p className="admin-settings-help-text">
                            {t('admin.settings.data.subtitle')}
                        </p>
                    </div>
                </div>

                {statsError && (
                    <div className="admin-settings-alert is-error">
                        <span>{statsError}</span>
                    </div>
                )}

                {loadingStats && !stats ? (
                    <div className="admin-settings-loading">
                        <div className="admin-settings-loading-spinner" />
                        <div>{t('admin.settings.loading')}</div>
                    </div>
                ) : stats ? (
                    <>
                        {/* Storage Progress Meter */}
                        <div className="admin-data-meter-container">
                            <div className="admin-data-meter-header">
                                <div className="admin-data-meter-label-left">
                                    <span className="admin-data-meter-title">
                                        {t('admin.settings.data.storageUsed')}
                                    </span>
                                    <span className="admin-data-meter-percent">
                                        {stats.usedPercentage}%
                                    </span>
                                    <span className="admin-data-meter-sub">
                                        ({stats.totalUsedFormatted} / {stats.limitFormatted})
                                    </span>
                                </div>
                                <div className="admin-data-meter-label-right">
                                    <span className="admin-data-meter-remaining">
                                        {t('admin.settings.data.remainingSpace', { remaining: stats.remainingFormatted })}
                                    </span>
                                </div>
                            </div>

                            <div className="admin-data-meter-bar" role="progressbar" aria-valuenow={stats.usedPercentage} aria-valuemin="0" aria-valuemax="100">
                                <div
                                    className="admin-data-meter-fill"
                                    style={{
                                        width: `${Math.max(stats.usedPercentage, 0.8)}%`,
                                        background: getMeterColor(stats.usedPercentage),
                                    }}
                                />
                            </div>

                            <div className="admin-data-meter-footer">
                                <span>
                                    <strong>{t('admin.ui.dataSettingsTab.database')}</strong> {stats.database}
                                </span>
                            </div>
                        </div>

                        {/* 4 Stat Tiles */}
                        <div className="admin-data-stats-grid">
                            <div className="admin-data-stat-card">
                                <div className="admin-data-stat-label">
                                    {t('admin.settings.data.totalCollections')}
                                </div>
                                <div className="admin-data-stat-value">{stats.collectionsCount}</div>
                                <div className="admin-data-stat-hint">{t('admin.ui.dataSettingsTab.activeMongoCollections')}</div>
                            </div>

                            <div className="admin-data-stat-card">
                                <div className="admin-data-stat-label">
                                    {t('admin.settings.data.totalDocuments')}
                                </div>
                                <div className="admin-data-stat-value">{formatNumber(stats.totalDocuments.toLocaleString('en-US'))}</div>
                                <div className="admin-data-stat-hint">{t('admin.ui.dataSettingsTab.acrossAllCollections')}</div>
                            </div>

                            <div className="admin-data-stat-card">
                                <div className="admin-data-stat-label">
                                    {t('admin.settings.data.dataSize')}
                                </div>
                                <div className="admin-data-stat-value">{stats.dataSizeFormatted}</div>
                                <div className="admin-data-stat-hint">{t('admin.ui.dataSettingsTab.uncompressedJsonPayload')}</div>
                            </div>

                            <div className="admin-data-stat-card">
                                <div className="admin-data-stat-label">
                                    {t('admin.settings.data.storageSize')}
                                </div>
                                <div className="admin-data-stat-value">{stats.totalUsedFormatted}</div>
                                <div className="admin-data-stat-hint">{t('admin.ui.dataSettingsTab.storageIndex', { p0: formatNumber(stats.storageSizeFormatted), p1: formatNumber(stats.indexSizeFormatted) })}</div>
                            </div>
                        </div>
                    </>
                ) : null}
            </div>

            {/* CARD 2: DOWNLOAD BACKUP (EXPORT) */}
            <div className="admin-settings-card admin-data-card">
                <div className="admin-settings-card-header">
                    <div className="admin-settings-card-header-left">
                        <h4 className="admin-settings-card-title">
                            {t('admin.settings.data.backupCardTitle')}
                        </h4>
                        <p className="admin-settings-help-text">
                            {t('admin.settings.data.backupCardHelp')}
                        </p>
                    </div>
                </div>

                <div className="admin-data-backup-content">
                    <label className="admin-data-checkbox-label">
                        <input
                            type="checkbox"
                            checked={includeSensitive}
                            onChange={(e) => setIncludeSensitive(e.target.checked)}
                        />
                        <span>{t('admin.settings.data.includeSensitive')}</span>
                    </label>

                    <div className="admin-data-action-row">
                        <button
                            type="button"
                            className="admin-settings-btn-primary admin-data-backup-btn"
                            onClick={handleDownloadBackup}
                            disabled={downloadingBackup}
                        >
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                                <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                            <span>
                                {downloadingBackup
                                    ? (downloadProgress
                                        ? t('admin.ui.dataSettingsTab.downloadProgress', { p0: formatNumber(Math.min(downloadProgress.done + 1, downloadProgress.total)), p1: formatNumber(downloadProgress.total) })
                                        : t('admin.settings.data.downloading'))
                                    : t('admin.settings.data.downloadBtn')}
                            </span>
                        </button>
                    </div>

                    {backupMessage && (
                        <div className={`admin-settings-alert ${backupMessage.type === 'success' ? 'is-success' : 'is-error'} admin-data-alert`}>
                            <span>{backupMessage.text}</span>
                        </div>
                    )}
                </div>
            </div>

            {/* CARD 3: RESTORE DATABASE FROM BACKUP (IMPORT) */}
            <div className="admin-settings-card admin-data-card">
                <div className="admin-settings-card-header">
                    <div className="admin-settings-card-header-left">
                        <h4 className="admin-settings-card-title">
                            {t('admin.settings.data.restoreCardTitle')}
                        </h4>
                        <p className="admin-settings-help-text">
                            {t('admin.settings.data.restoreCardHelp')}
                        </p>
                    </div>
                </div>

                {/* Dropzone Area */}
                {!backupFile ? (
                    <div
                        className={`admin-data-dropzone ${dragActive ? 'is-dragover' : ''}`}
                        onDragEnter={handleDrag}
                        onDragLeave={handleDrag}
                        onDragOver={handleDrag}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".json,application/json"
                            style={{ display: 'none' }}
                            onChange={handleFileChange}
                        />
                        <div className="admin-data-dropzone-icon">
                            <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="17 8 12 3 7 8" />
                                <line x1="12" y1="3" x2="12" y2="15" />
                            </svg>
                        </div>
                        <div className="admin-data-dropzone-text">
                            <strong>{t('admin.settings.data.selectFileBtn')}</strong>
                            <span>{t('admin.settings.data.dropzoneText')}</span>
                        </div>
                    </div>
                ) : (
                    <div className="admin-data-file-selected-box">
                        <div className="admin-data-file-info-row">
                            <div className="admin-data-file-badge">
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                    <polyline points="14 2 14 8 20 8" />
                                    <line x1="16" y1="13" x2="8" y2="13" />
                                    <line x1="16" y1="17" x2="8" y2="17" />
                                    <polyline points="10 9 9 9 8 9" />
                                </svg>
                                <span>{backupFile.name} ({formatSize(backupFile.size)})</span>
                            </div>
                            <button
                                type="button"
                                className="admin-data-clear-file-btn"
                                onClick={clearFile}
                                disabled={restoring}
                            >
                                {t('admin.settings.data.clearFile')}
                            </button>
                        </div>

                        {/* Backup Preview Banner */}
                        {restorePreview && (
                            <div className="admin-data-preview-card">
                                <div className="admin-data-preview-header">
                                    <strong>{t('admin.settings.data.backupPreviewTitle')}</strong>
                                </div>
                                <div className="admin-data-preview-grid">
                                    <div>
                                        <span className="admin-data-preview-label">{t('admin.settings.data.exportedOn')}:</span>{' '}
                                        <span className="admin-data-preview-val">{restorePreview.exportedAt ? `${formatDate(restorePreview.exportedAt)} ${formatTime(restorePreview.exportedAt)}` : t('admin.ui.dataSettingsTab.unknownDate')}</span>
                                    </div>
                                    <div>
                                        <span className="admin-data-preview-label">{t('admin.settings.data.databaseLabel')}:</span>{' '}
                                        <span className="admin-data-preview-val">{restorePreview.database}</span>
                                    </div>
                                    <div>
                                        <span className="admin-data-preview-label">{t('admin.settings.data.totalCollections')}:</span>{' '}
                                        <span className="admin-data-preview-val">{t('admin.ui.dataSettingsTab.collections', { p0: formatNumber(restorePreview.collectionsCount) })}</span>
                                    </div>
                                    <div>
                                        <span className="admin-data-preview-label">{t('admin.settings.data.totalDocuments')}:</span>{' '}
                                        <span className="admin-data-preview-val">{t('admin.ui.dataSettingsTab.documentsCount', { p0: formatNumber(restorePreview.totalDocuments.toLocaleString('en-US')) })}</span>
                                    </div>
                                    <div>
                                        <span className="admin-data-preview-label">{t('admin.ui.dataSettingsTab.backupFormatVersion')}:</span>{' '}
                                        <span className="admin-data-preview-val">{formatNumber(restorePreview.version)}</span>
                                    </div>
                                </div>
                                {restorePreview.currentFormatVersion && restorePreview.version < restorePreview.currentFormatVersion && (
                                    <p className="admin-settings-help-text">
                                        {t('admin.ui.dataSettingsTab.backupOlderFormatNote', {
                                            p0: formatNumber(restorePreview.version),
                                            p1: formatNumber(restorePreview.currentFormatVersion),
                                        })}
                                    </p>
                                )}

                                {/* Collection Checkbox Selector */}
                                <div className="admin-data-col-selector-section">
                                    <div className="admin-data-col-selector-header">
                                        <span>{t('admin.ui.dataSettingsTab.selectCollectionsToRestoreOfSelected', { p0: formatNumber(selectedColsCount), p1: formatNumber(restorePreview.collectionsCount) })}</span>
                                        <div className="admin-data-selector-actions">
                                            <button
                                                type="button"
                                                className="admin-data-link-btn"
                                                onClick={() => handleSelectAllCollections(true)}
                                                disabled={restoring}
                                            >
                                                {t('admin.ui.dataSettingsTab.selectAll')}
                                            </button>
                                            <span className="admin-data-divider">/</span>
                                            <button
                                                type="button"
                                                className="admin-data-link-btn"
                                                onClick={() => handleSelectAllCollections(false)}
                                                disabled={restoring}
                                            >
                                                {t('admin.ui.dataSettingsTab.deselectAll')}
                                            </button>
                                        </div>
                                    </div>
                                    <div className="admin-data-col-chips-grid">
                                        {Object.keys(restorePreview.summary).map((colName) => {
                                            const isSelected = Boolean(selectedCollections[colName]);
                                            const count = restorePreview.summary[colName];
                                            return (
                                                <button
                                                    key={colName}
                                                    type="button"
                                                    className={`admin-data-col-chip ${isSelected ? 'is-selected' : ''}`}
                                                    onClick={() => handleToggleCollection(colName)}
                                                    disabled={restoring}
                                                >
                                                    <span className="admin-data-chip-check">
                                                        {isSelected ? (
                                                            <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                                                <polyline points="20 6 9 17 4 12" />
                                                            </svg>
                                                        ) : (
                                                            '+'
                                                        )}
                                                    </span>
                                                    <span className="admin-data-chip-name" title={colName}>{getCollectionInfo(colName, t).label}</span>
                                                    <span className="admin-data-chip-count">({count})</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Mode Selection */}
                                <div className="admin-data-mode-section">
                                    <label className="admin-settings-label">
                                        {t('admin.settings.data.restoreModeTitle')}
                                    </label>
                                    <div className="admin-data-modes-row">
                                        <div
                                            className={`admin-data-mode-card ${restoreMode === 'merge' ? 'is-active' : ''}`}
                                            onClick={() => setRestoreMode('merge')}
                                        >
                                            <div className="admin-data-mode-card-radio">
                                                <input
                                                    type="radio"
                                                    name="restoreMode"
                                                    value="merge"
                                                    checked={restoreMode === 'merge'}
                                                    onChange={() => setRestoreMode('merge')}
                                                />
                                            </div>
                                            <div className="admin-data-mode-card-content">
                                                <strong>{t('admin.settings.data.modeMerge')}</strong>
                                                <p>{t('admin.settings.data.modeMergeDesc')}</p>
                                            </div>
                                        </div>

                                        <div
                                            className={`admin-data-mode-card ${restoreMode === 'replace' ? 'is-active is-replace' : ''}`}
                                            onClick={() => setRestoreMode('replace')}
                                        >
                                            <div className="admin-data-mode-card-radio">
                                                <input
                                                    type="radio"
                                                    name="restoreMode"
                                                    value="replace"
                                                    checked={restoreMode === 'replace'}
                                                    onChange={() => setRestoreMode('replace')}
                                                />
                                            </div>
                                            <div className="admin-data-mode-card-content">
                                                <strong>{t('admin.settings.data.modeReplace')}</strong>
                                                <p>{t('admin.settings.data.modeReplaceDesc')}</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Confirmation guard for Replace mode */}
                                    {restoreMode === 'replace' && (
                                        <div className="admin-data-replace-warning-box">
                                            <div className="admin-data-warning-header">
                                                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                                                    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                                                    <line x1="12" y1="9" x2="12" y2="13" />
                                                    <line x1="12" y1="17" x2="12.01" y2="17" />
                                                </svg>
                                                <span>{t('admin.settings.data.replaceWarning')}</span>
                                            </div>
                                            <div className="admin-data-replace-confirm-field">
                                                <label className="admin-settings-label">
                                                    {t('admin.settings.data.typeRestoreConfirm')}
                                                </label>
                                                <input
                                                    type="text"
                                                    className="admin-settings-input"
                                                    placeholder="RESTORE"
                                                    value={replaceConfirmText}
                                                    onChange={(e) => setReplaceConfirmText(e.target.value)}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <label className="admin-data-checkbox-label">
                                    <input
                                        type="checkbox"
                                        checked={safetyBackup}
                                        onChange={(e) => setSafetyBackup(e.target.checked)}
                                        disabled={restoring}
                                    />
                                    <span>{t('admin.ui.dataSettingsTab.safetyBackupLabel')}</span>
                                </label>

                                {/* Execute Restore Action */}
                                <div className="admin-data-execute-restore-row">
                                    <button
                                        type="button"
                                        className={`admin-settings-btn-primary ${restoreMode === 'replace' ? 'is-danger' : ''}`}
                                        onClick={handleRestore}
                                        disabled={
                                            restoring ||
                                            selectedColsCount === 0 ||
                                            (restoreMode === 'replace' && replaceConfirmText.trim().toUpperCase() !== 'RESTORE')
                                        }
                                    >
                                        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                            <polyline points="23 4 23 10 17 10" />
                                            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                                        </svg>
                                        <span>
                                            {restoring
                                                ? (restoreProgress
                                                    ? t('admin.ui.dataSettingsTab.restoreProgress', { p0: formatNumber(Math.min(restoreProgress.done + 1, restoreProgress.total)), p1: formatNumber(restoreProgress.total) })
                                                    : t('admin.settings.data.restoring'))
                                                : t('admin.settings.data.restoreBtn')}
                                        </span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {fileError && (
                    <div className="admin-settings-alert is-error admin-data-alert">
                        <span>{fileError}</span>
                    </div>
                )}

                {restoreResult && (
                    <div className={`admin-settings-alert ${restoreResult.type === 'success' ? 'is-success' : 'is-error'} admin-data-alert`}>
                        <span>{restoreResult.message}</span>
                    </div>
                )}

                {stats?.lastRestore?.canUndo && (
                    <div className="admin-data-undo-box">
                        <div>
                            <strong>{t('admin.ui.dataSettingsTab.lastRestoreTitle')}</strong>
                            <p className="admin-settings-help-text">
                                {t('admin.ui.dataSettingsTab.lastRestoreText', {
                                    p0: formatNumber(stats.lastRestore.collections.length),
                                    p1: stats.lastRestore.committedAt
                                        ? `${formatDate(stats.lastRestore.committedAt)} ${formatTime(stats.lastRestore.committedAt)}`
                                        : t('admin.ui.dataSettingsTab.unknownDate'),
                                })}
                            </p>
                        </div>
                        <button
                            type="button"
                            className="admin-settings-btn-secondary"
                            onClick={handleUndoRestore}
                            disabled={undoing || restoring}
                        >
                            {undoing ? t('admin.ui.dataSettingsTab.undoingRestore') : t('admin.ui.dataSettingsTab.undoRestoreBtn')}
                        </button>
                    </div>
                )}

                {undoResult && (
                    <div className={`admin-settings-alert ${undoResult.type === 'success' ? 'is-success' : 'is-error'} admin-data-alert`}>
                        <span>{undoResult.message}</span>
                    </div>
                )}
            </div>

            {/* CARD 4: COLLECTION-BY-COLLECTION STORAGE BREAKDOWN */}
            {stats && stats.collections && stats.collections.length > 0 && (
                <div className="admin-settings-card admin-data-card">
                    <div className="admin-settings-card-header">
                        <div className="admin-settings-card-header-left">
                            <h4 className="admin-settings-card-title">
                                {t('admin.settings.data.collectionsBreakdownTitle')}
                            </h4>
                            <p className="admin-settings-help-text">{t('admin.ui.dataSettingsTab.detailedSizeAndDocumentDistributionsAcross', { p0: formatNumber(stats.collectionsCount) })}</p>
                        </div>
                    </div>

                    {/* Collections Table */}
                    <div className="admin-data-table-container">
                        <table className="admin-data-table">
                            <thead>
                                <tr>
                                    <th
                                        className={`admin-data-th-sortable ${sortField === 'name' ? 'is-sorted' : ''}`}
                                        onClick={() => handleSort('name')}
                                        role="columnheader"
                                        aria-sort={sortField === 'name' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                handleSort('name');
                                            }
                                        }}
                                        title={t('admin.ui.dataSettingsTab.sortByCollection', { p0: sortField === 'name' && sortDirection === 'asc' ? t('admin.ui.dataSettingsTab.descending') : t('admin.ui.dataSettingsTab.ascending') })}
                                    >
                                        <div className="admin-data-th-inner">
                                            <span>{t('admin.settings.data.colName')}</span>
                                            {renderSortIcon('name')}
                                        </div>
                                    </th>
                                    <th
                                        className={`admin-data-th-sortable ${sortField === 'category' ? 'is-sorted' : ''}`}
                                        onClick={() => handleSort('category')}
                                        role="columnheader"
                                        aria-sort={sortField === 'category' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                handleSort('category');
                                            }
                                        }}
                                        title={t('admin.ui.dataSettingsTab.sortByCategory', { p0: sortField === 'category' && sortDirection === 'asc' ? t('admin.ui.dataSettingsTab.descending') : t('admin.ui.dataSettingsTab.ascending') })}
                                    >
                                        <div className="admin-data-th-inner">
                                            <span>{t('admin.settings.data.colCategory')}</span>
                                            {renderSortIcon('category')}
                                        </div>
                                    </th>
                                    <th
                                        className={`admin-data-th-sortable ${sortField === 'documents' ? 'is-sorted' : ''}`}
                                        onClick={() => handleSort('documents')}
                                        role="columnheader"
                                        aria-sort={sortField === 'documents' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                handleSort('documents');
                                            }
                                        }}
                                        title={t('admin.ui.dataSettingsTab.sortByDocuments', { p0: sortField === 'documents' && sortDirection === 'desc' ? t('admin.ui.dataSettingsTab.ascending') : t('admin.ui.dataSettingsTab.descending') })}
                                    >
                                        <div className="admin-data-th-inner">
                                            <span>{t('admin.settings.data.colDocuments')}</span>
                                            {renderSortIcon('documents')}
                                        </div>
                                    </th>
                                    <th
                                        className={`admin-data-th-sortable ${sortField === 'dataSize' ? 'is-sorted' : ''}`}
                                        onClick={() => handleSort('dataSize')}
                                        role="columnheader"
                                        aria-sort={sortField === 'dataSize' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                handleSort('dataSize');
                                            }
                                        }}
                                        title={t('admin.ui.dataSettingsTab.sortByDataSize', { p0: sortField === 'dataSize' && sortDirection === 'desc' ? t('admin.ui.dataSettingsTab.ascending') : t('admin.ui.dataSettingsTab.descending') })}
                                    >
                                        <div className="admin-data-th-inner">
                                            <span>{t('admin.settings.data.colDataSize')}</span>
                                            {renderSortIcon('dataSize')}
                                        </div>
                                    </th>
                                    <th
                                        className={`admin-data-th-sortable ${sortField === 'storageSize' ? 'is-sorted' : ''}`}
                                        onClick={() => handleSort('storageSize')}
                                        role="columnheader"
                                        aria-sort={sortField === 'storageSize' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                handleSort('storageSize');
                                            }
                                        }}
                                        title={t('admin.ui.dataSettingsTab.sortByStorageSize', { p0: sortField === 'storageSize' && sortDirection === 'desc' ? t('admin.ui.dataSettingsTab.ascending') : t('admin.ui.dataSettingsTab.descending') })}
                                    >
                                        <div className="admin-data-th-inner">
                                            <span>{t('admin.settings.data.colStorageSize')}</span>
                                            {renderSortIcon('storageSize')}
                                        </div>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {sortedCollections.length > 0 ? (
                                    sortedCollections.map((col) => (
                                        <tr key={col.name}>
                                            <td className="admin-data-td-name">
                                                <span className="admin-data-col-name">{col.name}</span>
                                                <span className="admin-data-col-friendly">{col.label}</span>
                                            </td>
                                            <td className="admin-data-td-center">
                                                <span className={`admin-data-cat-tag is-${col.category}`}>
                                                    {col.categoryLabel}
                                                </span>
                                            </td>
                                            <td className="admin-data-td-center font-mono">{formatNumber(col.count.toLocaleString('en-US'))}</td>
                                            <td className="admin-data-td-center font-mono">{col.sizeFormatted}</td>
                                            <td className="admin-data-td-center font-mono">{col.storageSizeFormatted}</td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="5" className="admin-data-empty-td">
                                            {t('admin.settings.data.noCollections')}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DataSettingsTab;
