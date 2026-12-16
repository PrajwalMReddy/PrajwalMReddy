/*
 * Note widgets that need more than a form: a world clock, a voice memo, a sketch pad and a map.
 * Each is a component (they keep local state: a recording, a stroke being drawn, the map's view)
 * and draws itself with the same shell as every other widget, passed in as `kit` by NoteBlock.
 */
import React from 'react';
import { MERIDIEM_REGISTRY } from '../../../utils/ContentContext';

const { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback } = React;

const detailKey = (key) => `admin.notesSection.widgetsDetail.${key}`;
const newId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// The PDF is always printed light, like paper, so widgets that resolve colours themselves
// use these instead of the screen theme there.
const PAPER_COLORS = {
    ink: '#1C2A2A',
    red: '#B42318',
    amber: '#8A5A0B',
    green: '#2F6B2A',
    blue: '#2C6584',
    violet: '#6A4C9C',
    line: 'rgba(28, 42, 42, 0.16)',
};
const COLOR_TOKENS = {
    ink: '--ui-text',
    red: '--ui-danger',
    amber: '--ui-warning',
    green: '--ui-success',
    blue: '--ui-info',
    violet: '--ui-violet',
    line: '--ui-border-strong',
};
export const SKETCH_COLORS = ['ink', 'red', 'amber', 'green', 'blue', 'violet'];

const isPrintView = (element) => Boolean(element?.closest('.admin-note-print-host'));

// Bumps whenever the site switches between light and dark.
const useThemeVersion = () => {
    const [version, setVersion] = useState(0);
    useEffect(() => {
        const observer = new MutationObserver(() => setVersion((v) => v + 1));
        observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);
    return version;
};

// SVG drawn into a PDF cannot read CSS variables, so stroke colours are resolved to plain values.
const usePalette = (ref) => {
    const version = useThemeVersion();
    const [palette, setPalette] = useState(PAPER_COLORS);
    useLayoutEffect(() => {
        const element = ref.current;
        if (!element) return;
        if (isPrintView(element)) {
            setPalette(PAPER_COLORS);
            return;
        }
        const styles = window.getComputedStyle(element);
        const next = {};
        Object.entries(COLOR_TOKENS).forEach(([key, token]) => {
            next[key] = styles.getPropertyValue(token).trim() || PAPER_COLORS[key];
        });
        setPalette(next);
    }, [ref, version]);
    return palette;
};

const useElementSize = (ref) => {
    const [size, setSize] = useState({ width: 0, height: 0 });
    useLayoutEffect(() => {
        const element = ref.current;
        if (!element) return undefined;
        const measure = () => {
            const rect = element.getBoundingClientRect();
            setSize((current) =>
                Math.round(current.width) === Math.round(rect.width) && Math.round(current.height) === Math.round(rect.height)
                    ? current
                    : { width: rect.width, height: rect.height }
            );
        };
        measure();
        if (typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [ref]);
    return size;
};

/* ==========================================================================
   World clock
   ========================================================================== */

export const getLocalTimeZone = () => {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch (error) {
        return 'UTC';
    }
};

export const cityFromZone = (zone) => String(zone || '').split('/').pop().replace(/_/g, ' ');

const formatterCache = new Map();
const getFormatter = (locale, options) => {
    const key = `${locale}|${JSON.stringify(options)}`;
    if (!formatterCache.has(key)) formatterCache.set(key, new Intl.DateTimeFormat(locale, options));
    return formatterCache.get(key);
};

const isValidZone = (zone) => {
    try {
        getFormatter('en-US', { timeZone: zone });
        return true;
    } catch (error) {
        return false;
    }
};

// Wall-clock parts of `date` in `zone`.
const zoneParts = (zone, date) => {
    const parts = getFormatter('en-US', {
        timeZone: zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(date);
    const get = (type) => parts.find((part) => part.type === type)?.value || '0';
    return {
        hour: Number(get('hour')) % 24,
        minute: Number(get('minute')),
        dayKey: `${get('year')}-${get('month')}-${get('day')}`,
    };
};

// Minutes ahead of UTC.
const zoneOffset = (zone, date) => {
    try {
        const name = getFormatter('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
            .formatToParts(date)
            .find((part) => part.type === 'timeZoneName')?.value || 'GMT';
        const match = name.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
        if (!match) return 0;
        const minutes = Number(match[2]) * 60 + Number(match[3] || 0);
        return match[1] === '-' ? -minutes : minutes;
    } catch (error) {
        return 0;
    }
};

const zoneDisplayName = (zone, language, date) => {
    try {
        return (
            getFormatter(language === 'kn' ? 'kn-IN' : 'en-US', { timeZone: zone, timeZoneName: 'longGeneric' })
                .formatToParts(date)
                .find((part) => part.type === 'timeZoneName')?.value || zone
        );
    } catch (error) {
        return zone;
    }
};

const FALLBACK_ZONES = [
    'UTC', 'Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Shanghai', 'Australia/Sydney',
    'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Africa/Nairobi', 'America/New_York', 'America/Chicago',
    'America/Denver', 'America/Los_Angeles', 'America/Sao_Paulo', 'Pacific/Auckland', 'Pacific/Honolulu',
];
const zoneOptionsCache = {};
const getZoneOptions = (language) => {
    if (zoneOptionsCache[language]) return zoneOptionsCache[language];
    let zones = FALLBACK_ZONES;
    try {
        if (typeof Intl.supportedValuesOf === 'function') zones = Intl.supportedValuesOf('timeZone');
    } catch (error) {
        // keep the short list
    }
    const now = new Date();
    zoneOptionsCache[language] = zones.map((zone) => ({
        zone,
        city: cityFromZone(zone),
        name: zoneDisplayName(zone, language, now),
    }));
    return zoneOptionsCache[language];
};

// What someone types ("tokyo", "Asia/Tokyo", "India Standard Time") to a time zone id.
const findZone = (query, language) => {
    const wanted = String(query || '').trim().toLowerCase();
    if (!wanted) return null;
    const options = getZoneOptions(language);
    const exact = options.find((o) => o.zone.toLowerCase() === wanted || o.city.toLowerCase() === wanted);
    if (exact) return exact.zone;
    const partial = options.filter(
        (o) => o.zone.toLowerCase().includes(wanted) || o.name.toLowerCase().includes(wanted)
    );
    return partial.length ? partial[0].zone : null;
};

const SunIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
);
const MoonIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
);

export const WorldClockWidget = ({ kit }) => {
    const { block, set, readOnly, t, formatNumber, language, renderShell, renderTitle, iconButton, emptyHint, currentTime } = kit;
    const [query, setQuery] = useState('');
    const [notFound, setNotFound] = useState(false);
    const clocks = Array.isArray(block.clocks) ? block.clocks.filter((c) => c && isValidZone(c.zone)) : [];
    const use24 = block.clockFormat === '24';
    const now = new Date(currentTime || Date.now());
    const localZone = getLocalTimeZone();
    const localOffset = zoneOffset(localZone, now);
    const localDay = zoneParts(localZone, now).dayKey;
    const listId = `nw-zones-${block.id}`;
    const zoneOptions = useMemo(() => (readOnly ? [] : getZoneOptions(language)), [readOnly, language]);

    const addZone = (zone) => {
        if (!zone) return false;
        if (!clocks.some((c) => c.zone === zone)) {
            set({ clocks: [...clocks, { id: newId('clock'), zone, label: '' }] });
        }
        setQuery('');
        setNotFound(false);
        return true;
    };

    const describeOffset = (diff) => {
        if (diff === 0) return t(detailKey('clockSameTime'));
        const abs = Math.abs(diff);
        const h = Math.floor(abs / 60);
        const m = abs % 60;
        const amount = h && m
            ? t('admin.ui.time.hoursMinutes', { h: formatNumber(h), m: formatNumber(m) })
            : h
                ? t('admin.ui.time.hours', { h: formatNumber(h) })
                : t('admin.ui.time.minutes', { m: formatNumber(m) });
        return t(detailKey(diff > 0 ? 'clockAhead' : 'clockBehind'), { diff: amount });
    };

    const rows = clocks.map((clock) => {
        const parts = zoneParts(clock.zone, now);
        const isDay = parts.hour >= 6 && parts.hour < 18;
        const isLocal = clock.zone === localZone;
        const offsetText = isLocal ? t(detailKey('clockLocal')) : describeOffset(zoneOffset(clock.zone, now) - localOffset);
        let dayText = '';
        if (parts.dayKey > localDay) dayText = t(detailKey('clockTomorrow'));
        else if (parts.dayKey < localDay) dayText = t(detailKey('clockYesterday'));
        const meridiems = MERIDIEM_REGISTRY[language] || MERIDIEM_REGISTRY.en;
        const time = use24
            ? formatNumber(`${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`)
            : formatNumber(`${parts.hour % 12 || 12}:${String(parts.minute).padStart(2, '0')}`);
        const meridiem = use24 ? '' : meridiems[parts.hour >= 12 ? 'pm' : 'am'];
        const city = String(clock.label || '').trim() || cityFromZone(clock.zone);
        return (
            <li key={clock.id || clock.zone} className={`admin-nw-clock${isDay ? ' is-day' : ' is-night'}${isLocal ? ' is-local' : ''}`}>
                <span
                    className="admin-nw-clock-icon"
                    role="img"
                    aria-label={t(detailKey(isDay ? 'clockDay' : 'clockNight'))}
                    title={t(detailKey(isDay ? 'clockDay' : 'clockNight'))}
                >
                    {isDay ? <SunIcon /> : <MoonIcon />}
                </span>
                <span className="admin-nw-clock-place">
                    {readOnly ? (
                        <span className="admin-nw-clock-city">{city}</span>
                    ) : (
                        <input
                            className="admin-nw-clock-city admin-nw-item-input"
                            value={clock.label ?? ''}
                            placeholder={cityFromZone(clock.zone)}
                            aria-label={t(detailKey('clockCityName'))}
                            onChange={(event) =>
                                set({ clocks: clocks.map((c) => (c === clock ? { ...c, label: event.target.value } : c)) })
                            }
                        />
                    )}
                    <span className="admin-nw-clock-zone" title={clock.zone}>
                        {zoneDisplayName(clock.zone, language, now)} · {offsetText}
                    </span>
                </span>
                <span className="admin-nw-clock-time">
                    <strong>{time}</strong>
                    {(meridiem || dayText) && <small>{[meridiem, dayText].filter(Boolean).join(' · ')}</small>}
                </span>
                {!readOnly &&
                    iconButton(`${t(detailKey('clockRemove'))}: ${city}`, '×', () => set({ clocks: clocks.filter((c) => c !== clock) }), {
                        className: 'admin-nw-item-remove',
                    })}
            </li>
        );
    });

    return renderShell({
        title: renderTitle(t('admin.notesSection.placeholders.world_clock')),
        actions: readOnly ? null : (
            <select
                className="admin-nw-select"
                value={use24 ? '24' : '12'}
                aria-label={t(detailKey('clockFormat'))}
                onChange={(event) => set({ clockFormat: event.target.value })}
            >
                <option value="12">{t(detailKey('clock12'))}</option>
                <option value="24">{t(detailKey('clock24'))}</option>
            </select>
        ),
        body: rows.length ? <ul className="admin-nw-clocks">{rows}</ul> : emptyHint(t(detailKey('clockEmpty'))),
        bodyClassName: rows.length ? 'is-scroll' : 'is-centered',
        footer: readOnly ? null : (
            <div className="admin-nw-clock-add">
                <input
                    className="admin-nw-input is-compact"
                    list={listId}
                    value={query}
                    placeholder={t(detailKey('clockAddCity'))}
                    aria-label={t(detailKey('clockAddCity'))}
                    aria-invalid={notFound || undefined}
                    onChange={(event) => {
                        const { value } = event.target;
                        setNotFound(false);
                        // Picking from the suggestions puts the zone id itself in the field
                        if (zoneOptions.some((o) => o.zone === value)) addZone(value);
                        else setQuery(value);
                    }}
                    onKeyDown={(event) => {
                        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                        event.preventDefault();
                        if (!addZone(findZone(query, language))) setNotFound(Boolean(query.trim()));
                    }}
                />
                <datalist id={listId}>
                    {zoneOptions.map((o) => (
                        <option key={o.zone} value={o.zone}>{`${o.city} · ${o.name}`}</option>
                    ))}
                </datalist>
                {notFound && <span className="admin-nw-error" role="status">{t(detailKey('clockUnknownZone'))}</span>}
            </div>
        ),
    });
};

/* ==========================================================================
   Voice memo
   ========================================================================== */

const MEDIA_API = '/api/notes/media';
const MAX_RECORDING_SECONDS = 5 * 60;
const WAVEFORM_BARS = 48;
const PLAYBACK_SPEEDS = [1, 1.5, 2];
const audioUrls = new Map();

const pickRecordingType = () => {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    return ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'].find((type) =>
        MediaRecorder.isTypeSupported(type)
    ) || '';
};

const blobToBase64 = (blob) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });

const base64ToBlob = (base64, type) => {
    const bytes = atob(base64);
    const array = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i += 1) array[i] = bytes.charCodeAt(i);
    return new Blob([array], { type });
};

const loadRecording = async (mediaId) => {
    if (audioUrls.has(mediaId)) return audioUrls.get(mediaId);
    const response = await fetch(`${MEDIA_API}/${encodeURIComponent(mediaId)}`, { credentials: 'include' });
    if (!response.ok) throw new Error(`Recording ${response.status}`);
    const { data, mime } = await response.json();
    const url = URL.createObjectURL(base64ToBlob(data, mime));
    audioUrls.set(mediaId, url);
    return url;
};

// Squeezes the loudness samples taken while recording into a fixed number of bars, 0–1.
const toWaveform = (levels) => {
    if (!levels.length) return Array(WAVEFORM_BARS).fill(0.08);
    const bars = Array.from({ length: WAVEFORM_BARS }, (_, index) => {
        const start = Math.floor((index * levels.length) / WAVEFORM_BARS);
        const end = Math.max(start + 1, Math.floor(((index + 1) * levels.length) / WAVEFORM_BARS));
        return Math.max(...levels.slice(start, end));
    });
    const peak = Math.max(...bars, 0.05);
    return bars.map((bar) => Math.round(clamp(bar / peak, 0.06, 1) * 100) / 100);
};

const MicIcon = ({ size = 18 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="9" y="2" width="6" height="12" rx="3" />
        <path d="M5 10a7 7 0 0 0 14 0" />
        <path d="M12 17v4" />
    </svg>
);
const PlayIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" /></svg>
);
const PauseIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4.2" height="15" rx="1" /><rect x="13.8" y="4.5" width="4.2" height="15" rx="1" /></svg>
);

export const VoiceMemoWidget = ({ kit }) => {
    const { block, set, readOnly, t, formatNumber, formatDate, renderShell, renderTitle, iconButton, emptyHint, noteId } = kit;
    const [phase, setPhase] = useState('idle'); // idle | starting | recording | saving | error
    const [elapsed, setElapsed] = useState(0);
    const [liveLevels, setLiveLevels] = useState([]);
    const [error, setError] = useState('');
    const [playing, setPlaying] = useState(false);
    const [loadingAudio, setLoadingAudio] = useState(false);
    const [position, setPosition] = useState(0);
    const [speed, setSpeed] = useState(1);
    const recordingRef = useRef(null);
    const pendingRef = useRef(null);
    const audioRef = useRef(null);
    const blockRef = useRef(block);
    blockRef.current = block;

    const duration = Number(block.duration) || 0;
    const waveform = Array.isArray(block.waveform) && block.waveform.length ? block.waveform : null;
    const hasRecording = Boolean(block.mediaId);
    const clock = (seconds) => {
        const total = Math.max(0, Math.floor(seconds + 0.05));
        return formatNumber(`${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`);
    };

    const releaseRecorder = useCallback(() => {
        const rec = recordingRef.current;
        if (!rec) return;
        window.clearInterval(rec.timer);
        rec.stream.getTracks().forEach((track) => track.stop());
        rec.audioContext?.close?.().catch(() => {});
    }, []);

    // Leaving the note (or removing the widget) mid-recording throws the recording away.
    useEffect(
        () => () => {
            const rec = recordingRef.current;
            if (rec) {
                rec.cancelled = true;
                if (rec.recorder.state !== 'inactive') rec.recorder.stop();
                releaseRecorder();
            }
            audioRef.current?.pause();
        },
        [releaseRecorder]
    );

    const upload = async (pending) => {
        setPhase('saving');
        setError('');
        try {
            const data = await blobToBase64(pending.blob);
            const response = await fetch(MEDIA_API, {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ noteId: noteId || '', mime: pending.blob.type, data, duration: pending.duration }),
            });
            if (!response.ok) throw new Error(`Upload ${response.status}`);
            const { id } = await response.json();
            audioUrls.set(id, URL.createObjectURL(pending.blob));
            pendingRef.current = null;
            setPosition(0);
            set({
                mediaId: id,
                duration: Math.round(pending.duration * 10) / 10,
                waveform: pending.waveform,
                recordedAt: new Date().toISOString(),
            });
            setPhase('idle');
        } catch (uploadError) {
            pendingRef.current = pending;
            setError(t(detailKey('voiceSaveFailed')));
            setPhase('error');
        }
    };

    const stopRecording = (cancel = false) => {
        const rec = recordingRef.current;
        if (!rec) return;
        rec.cancelled = cancel;
        if (rec.recorder.state !== 'inactive') rec.recorder.stop();
    };

    const startRecording = async () => {
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
            setError(t(detailKey('voiceUnsupported')));
            setPhase('error');
            return;
        }
        audioRef.current?.pause();
        setError('');
        setPhase('starting');
        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        } catch (micError) {
            setError(t(detailKey(micError?.name === 'NotAllowedError' ? 'voiceMicBlocked' : 'voiceMicMissing')));
            setPhase('error');
            return;
        }
        const type = pickRecordingType();
        const recorder = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
        const chunks = [];
        const levels = [];
        let audioContext = null;
        let analyser = null;
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            audioContext = new AudioContextClass();
            analyser = audioContext.createAnalyser();
            analyser.fftSize = 1024;
            audioContext.createMediaStreamSource(stream).connect(analyser);
        } catch (analyserError) {
            analyser = null;
        }
        const samples = new Float32Array(1024);
        const startedAt = performance.now();
        const timer = window.setInterval(() => {
            let level = 0.1;
            if (analyser) {
                analyser.getFloatTimeDomainData(samples);
                let sum = 0;
                for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i];
                level = Math.min(1, Math.sqrt(sum / samples.length) * 5);
            }
            levels.push(level);
            setLiveLevels(levels.slice(-36));
            const seconds = (performance.now() - startedAt) / 1000;
            setElapsed(seconds);
            if (seconds >= MAX_RECORDING_SECONDS) stopRecording();
        }, 100);

        recorder.ondataavailable = (event) => {
            if (event.data && event.data.size) chunks.push(event.data);
        };
        recorder.onstop = () => {
            const rec = recordingRef.current;
            releaseRecorder();
            recordingRef.current = null;
            setLiveLevels([]);
            if (!rec || rec.cancelled) {
                setPhase('idle');
                return;
            }
            const recordedSeconds = (performance.now() - startedAt) / 1000;
            const blob = new Blob(chunks, { type: recorder.mimeType || type || 'audio/webm' });
            if (!blob.size || recordedSeconds < 0.4) {
                setPhase('idle');
                return;
            }
            upload({ blob, duration: recordedSeconds, waveform: toWaveform(levels) });
        };

        recordingRef.current = { recorder, stream, audioContext, timer, cancelled: false };
        recorder.start(1000);
        setElapsed(0);
        setPhase('recording');
    };

    const ensureLoaded = async () => {
        const audio = audioRef.current;
        if (!audio || !block.mediaId) return false;
        if (audio.dataset.mediaId === block.mediaId) return true;
        setLoadingAudio(true);
        try {
            audio.src = await loadRecording(block.mediaId);
            audio.dataset.mediaId = block.mediaId;
            return true;
        } catch (loadError) {
            setError(t(detailKey('voiceLoadFailed')));
            return false;
        } finally {
            setLoadingAudio(false);
        }
    };

    const togglePlay = async () => {
        const audio = audioRef.current;
        if (!audio) return;
        if (playing) {
            audio.pause();
            return;
        }
        if (!(await ensureLoaded())) return;
        setError('');
        audio.playbackRate = speed;
        try {
            await audio.play();
        } catch (playError) {
            setError(t(detailKey('voiceLoadFailed')));
        }
    };

    const seekTo = async (seconds) => {
        const audio = audioRef.current;
        if (!audio || !duration) return;
        if (!(await ensureLoaded())) return;
        const next = clamp(seconds, 0, duration);
        audio.currentTime = next;
        setPosition(next);
    };

    // Smooth progress while playing (timeupdate alone is only a few times a second).
    useEffect(() => {
        if (!playing) return undefined;
        let frame;
        const tick = () => {
            if (audioRef.current) setPosition(audioRef.current.currentTime);
            frame = window.requestAnimationFrame(tick);
        };
        frame = window.requestAnimationFrame(tick);
        return () => window.cancelAnimationFrame(frame);
    }, [playing]);

    // A new recording replaces the old one in the player.
    useEffect(() => {
        const audio = audioRef.current;
        if (audio && audio.dataset.mediaId && audio.dataset.mediaId !== block.mediaId) {
            audio.pause();
            audio.removeAttribute('src');
            delete audio.dataset.mediaId;
            setPosition(0);
        }
    }, [block.mediaId]);

    const download = async () => {
        if (!(await ensureLoaded())) return;
        const link = document.createElement('a');
        link.href = audioRef.current.src;
        const extension = /mp4|m4a|aac/.test(block.mime || audioRef.current.src) ? 'm4a' : /ogg/.test(block.mime || '') ? 'ogg' : 'webm';
        link.download = `${String(block.label || '').trim() || t('admin.notesSection.blockTypes.voice')}.${extension}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
    };

    const progress = duration ? clamp(position / duration, 0, 1) : 0;
    const bars = waveform || Array(WAVEFORM_BARS).fill(0.12);

    let body;
    if (phase === 'recording' || phase === 'starting') {
        const shown = [...Array(Math.max(0, 36 - liveLevels.length)).fill(0), ...liveLevels];
        body = (
            <div className="admin-nw-voice-live" aria-live="polite">
                <span className="admin-nw-voice-dot" aria-hidden="true" />
                <span className="admin-nw-voice-elapsed">
                    {phase === 'starting' ? t(detailKey('voiceStarting')) : t(detailKey('voiceRecordingFor'), { time: clock(elapsed) })}
                </span>
                <span className="admin-nw-voice-meter" aria-hidden="true">
                    {shown.map((level, index) => (
                        <span key={index} style={{ height: `${Math.round(10 + level * 90)}%` }} />
                    ))}
                </span>
            </div>
        );
    } else if (phase === 'saving') {
        body = emptyHint(t('admin.actions.saving'));
    } else if (hasRecording) {
        body = (
            <div className="admin-nw-voice-player">
                <button
                    type="button"
                    className={`admin-nw-voice-play${playing ? ' is-playing' : ''}`}
                    onClick={togglePlay}
                    disabled={loadingAudio}
                    aria-label={t(detailKey(playing ? 'voicePause' : 'voicePlay'))}
                    title={t(detailKey(playing ? 'voicePause' : 'voicePlay'))}
                >
                    {playing ? <PauseIcon /> : <PlayIcon />}
                </button>
                <div
                    className="admin-nw-voice-wave"
                    role="slider"
                    tabIndex={0}
                    aria-label={t(detailKey('voicePosition'))}
                    aria-valuemin={0}
                    aria-valuemax={Math.round(duration)}
                    aria-valuenow={Math.round(position)}
                    aria-valuetext={`${clock(position)} / ${clock(duration)}`}
                    onClick={(event) => {
                        const rect = event.currentTarget.getBoundingClientRect();
                        seekTo(((event.clientX - rect.left) / rect.width) * duration);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'ArrowRight') seekTo(position + 5);
                        else if (event.key === 'ArrowLeft') seekTo(position - 5);
                        else if (event.key === ' ' || event.key === 'Enter') togglePlay();
                        else return;
                        event.preventDefault();
                    }}
                >
                    {bars.map((bar, index) => (
                        <span
                            key={index}
                            className={(index + 0.5) / bars.length <= progress ? 'is-played' : ''}
                            style={{ height: `${Math.round(bar * 100)}%` }}
                        />
                    ))}
                </div>
                <span className="admin-nw-voice-time">
                    {position > 0 || playing ? `${clock(position)} / ${clock(duration)}` : clock(duration)}
                </span>
            </div>
        );
    } else if (!readOnly) {
        body = (
            <button type="button" className="admin-nw-voice-record" onClick={startRecording}>
                <MicIcon size={22} />
                <span>{t(detailKey('voiceRecord'))}</span>
                <small>{t(detailKey('voiceLimit'), { minutes: formatNumber(MAX_RECORDING_SECONDS / 60) })}</small>
            </button>
        );
    } else {
        body = emptyHint('—');
    }

    let footer = null;
    if (phase === 'recording' || phase === 'starting') {
        footer = !readOnly && (
            <>
                <button type="button" className="admin-nw-btn" onClick={() => stopRecording(true)}>
                    {t('admin.actions.cancel')}
                </button>
                <span className="admin-nw-foot-spacer" />
                <button type="button" className="admin-nw-btn is-primary" onClick={() => stopRecording()} disabled={phase === 'starting'}>
                    {t(detailKey('voiceStop'))}
                </button>
            </>
        );
    } else if (phase === 'error' || error) {
        footer = (
            <>
                <span className="admin-nw-error" role="alert">{error}</span>
                <span className="admin-nw-foot-spacer" />
                {pendingRef.current && !readOnly && (
                    <button type="button" className="admin-nw-btn is-primary" onClick={() => upload(pendingRef.current)}>
                        {t('admin.actions.retry')}
                    </button>
                )}
                <button
                    type="button"
                    className="admin-nw-btn"
                    onClick={() => {
                        pendingRef.current = null;
                        setError('');
                        setPhase('idle');
                    }}
                >
                    {t('admin.actions.close')}
                </button>
            </>
        );
    } else if (hasRecording) {
        footer = (
            <>
                {block.recordedAt && (
                    <span className="admin-nw-meta">{formatDate(block.recordedAt, { month: 'long' })}</span>
                )}
                <span className="admin-nw-foot-spacer" />
                <button
                    type="button"
                    className="admin-nw-btn"
                    onClick={() => {
                        const next = PLAYBACK_SPEEDS[(PLAYBACK_SPEEDS.indexOf(speed) + 1) % PLAYBACK_SPEEDS.length];
                        setSpeed(next);
                        if (audioRef.current) audioRef.current.playbackRate = next;
                    }}
                    aria-label={t(detailKey('voiceSpeed'), { speed: formatNumber(speed) })}
                    title={t(detailKey('voiceSpeed'), { speed: formatNumber(speed) })}
                >
                    {formatNumber(speed)}×
                </button>
                {iconButton(t(detailKey('voiceDownload')), '↓', download)}
                {!readOnly &&
                    iconButton(t(detailKey('voiceRecordAgain')), <MicIcon size={14} />, startRecording)}
            </>
        );
    }

    return renderShell({
        title: renderTitle(t('admin.notesSection.placeholders.voice')),
        body: (
            <>
                {body}
                <audio
                    ref={audioRef}
                    preload="none"
                    onPlay={() => setPlaying(true)}
                    onPause={() => setPlaying(false)}
                    onEnded={() => {
                        setPlaying(false);
                        setPosition(0);
                    }}
                    onTimeUpdate={(event) => !playing && setPosition(event.currentTarget.currentTime)}
                />
            </>
        ),
        bodyClassName: 'is-centered',
        footer,
        className: phase === 'recording' ? 'is-recording' : '',
    });
};

/* ==========================================================================
   Sketch
   ========================================================================== */

const SKETCH_WIDTHS = [2, 4, 8];
const SKETCH_PAPERS = ['plain', 'grid', 'dots', 'lines'];
// Shapes are kept as strokes with a kind (k) and two corners, or two ends, in p: { k: 'rect',
// c, w, p: [x1, y1, x2, y2], f: 1 when filled }. A stroke without k is drawn freehand.
const SKETCH_SHAPES = ['line', 'arrow', 'rect', 'ellipse'];
const FILLABLE = ['rect', 'ellipse'];
// Keys that pick a tool while the sketch has focus.
const SKETCH_KEYS = { p: 'pen', h: 'marker', l: 'line', a: 'arrow', r: 'rect', o: 'ellipse', e: 'eraser' };
const HISTORY_LIMIT = 50;

const strokePath = (points) => {
    if (points.length < 4) return `M${points[0]} ${points[1]}l0.01 0`;
    let d = `M${points[0]} ${points[1]}`;
    for (let i = 2; i < points.length - 2; i += 2) {
        const midX = (points[i] + points[i + 2]) / 2;
        const midY = (points[i + 1] + points[i + 3]) / 2;
        d += `Q${points[i]} ${points[i + 1]} ${midX} ${midY}`;
    }
    return `${d}L${points[points.length - 2]} ${points[points.length - 1]}`;
};

// An arrow's head: two short lines back from its tip, longer for a thicker line.
const arrowHead = ([x1, y1, x2, y2], width) => {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const length = Math.max(10, width * 3.5);
    const side = (turn) => `M${x2} ${y2}L${x2 - length * Math.cos(angle + turn)} ${y2 - length * Math.sin(angle + turn)}`;
    return side(0.45) + side(-0.45);
};

// The line a shape is drawn along, as points, for the eraser to find it.
const outlineOf = (stroke) => {
    const p = stroke.p || [];
    if (!stroke.k || p.length < 4) return p;
    const [x1, y1, x2, y2] = p;
    if (stroke.k === 'rect') return [x1, y1, x2, y1, x2, y2, x1, y2, x1, y1];
    if (stroke.k === 'ellipse') {
        const out = [];
        for (let i = 0; i <= 36; i += 1) {
            const a = (i / 36) * Math.PI * 2;
            out.push((x1 + x2) / 2 + ((x2 - x1) / 2) * Math.cos(a), (y1 + y2) / 2 + ((y2 - y1) / 2) * Math.sin(a));
        }
        return out;
    }
    return p.slice(0, 4);
};

const distanceToSegment = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    const tt = lengthSq ? clamp(((px - ax) * dx + (py - ay) * dy) / lengthSq, 0, 1) : 0;
    return Math.hypot(px - (ax + tt * dx), py - (ay + tt * dy));
};

const strokeHit = (stroke, x, y, radius) => {
    // A filled shape is hit anywhere inside it.
    if (stroke.f && stroke.p?.length >= 4) {
        const [x1, y1, x2, y2] = stroke.p;
        const [left, right, top, bottom] = [Math.min(x1, x2), Math.max(x1, x2), Math.min(y1, y2), Math.max(y1, y2)];
        if (stroke.k === 'rect' && x >= left && x <= right && y >= top && y <= bottom) return true;
        if (stroke.k === 'ellipse') {
            const rx = (right - left) / 2 || 1;
            const ry = (bottom - top) / 2 || 1;
            if (((x - (left + rx)) / rx) ** 2 + ((y - (top + ry)) / ry) ** 2 <= 1) return true;
        }
    }
    const p = outlineOf(stroke);
    const reach = radius + (stroke.w || 2) / 2;
    if (p.length < 4) return Math.hypot(p[0] - x, p[1] - y) <= reach;
    for (let i = 0; i < p.length - 2; i += 2) {
        if (distanceToSegment(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) <= reach) return true;
    }
    return false;
};

// Where a shape's second point goes. With Shift a line or arrow keeps to steps of 45° and a
// rectangle or oval is a square or circle.
const shapeEnd = (kind, [x0, y0], [x, y], shift) => {
    if (!shift) return [x, y];
    const dx = x - x0;
    const dy = y - y0;
    if (kind === 'line' || kind === 'arrow') {
        const step = Math.PI / 4;
        const angle = Math.round(Math.atan2(dy, dx) / step) * step;
        const length = Math.hypot(dx, dy);
        return [Math.round(x0 + length * Math.cos(angle)), Math.round(y0 + length * Math.sin(angle))];
    }
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    return [x0 + side * (Math.sign(dx) || 1), y0 + side * (Math.sign(dy) || 1)];
};

const icon = (children) => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const PenIcon = () => icon(<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>);
const MarkerIcon = () => icon(<><path d="m9 11-6 6v3h9l3-3" /><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" /></>);
const EraserIcon = () => icon(<><path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L11 21" /><path d="M22 21H7" /><path d="m5 11 9 9" /></>);
const SHAPE_ICONS = {
    line: () => icon(<path d="M5 19 19 5" />),
    arrow: () => icon(<><path d="M5 19 19 5" /><path d="M10 5h9v9" /></>),
    rect: () => icon(<rect x="4" y="6" width="16" height="12" rx="1.5" />),
    ellipse: () => icon(<ellipse cx="12" cy="12" rx="9" ry="6.5" />),
};
const FillIcon = () => icon(<><rect x="4" y="6" width="16" height="12" rx="1.5" fill="currentColor" fillOpacity="0.35" /></>);
const SHAPE_LABELS = { line: 'sketchLine', arrow: 'sketchArrow', rect: 'sketchRect', ellipse: 'sketchEllipse' };

export const SketchWidget = ({ kit }) => {
    const { block, set, readOnly, t, formatNumber, renderShell, renderTitle, iconButton } = kit;
    const surfaceRef = useRef(null);
    const svgRef = useRef(null);
    const menuRef = useRef(null);
    const palette = usePalette(surfaceRef);
    const size = useElementSize(surfaceRef);
    const [tool, setTool] = useState('pen');
    const [shape, setShape] = useState('line');
    const [menuOpen, setMenuOpen] = useState(false);
    const [filled, setFilled] = useState(false);
    const [color, setColor] = useState('ink');
    const [width, setWidth] = useState(SKETCH_WIDTHS[0]);
    const [live, setLive] = useState(null);
    const [erased, setErased] = useState(() => new Set());
    // This visit's history: earlier drawings to undo to, and undone ones to redo.
    const [past, setPast] = useState([]);
    const [future, setFuture] = useState([]);
    // The stroke being drawn: { stroke, start, anchor (where a Shift line began, in p), last }.
    const liveRef = useRef(null);
    const erasingRef = useRef(false);

    const strokes = Array.isArray(block.strokes) ? block.strokes.filter((s) => Array.isArray(s?.p) && s.p.length >= 2) : [];
    const paper = SKETCH_PAPERS.includes(block.sketchPaper) ? block.sketchPaper : 'plain';
    const isShape = SKETCH_SHAPES.includes(tool);

    // Drawing units: one unit is one screen pixel when the first stroke is drawn. Later the
    // drawing keeps its proportions; extra space (a wider or taller widget) is added on the
    // right or bottom, so nothing is stretched.
    const view = useMemo(() => {
        const w = size.width || 400;
        const h = size.height || 240;
        const storedW = Number(block.sketchW) || 0;
        const storedH = Number(block.sketchH) || 0;
        if (!storedW || !storedH) return { w, h };
        const aspect = w / h;
        return storedW / storedH < aspect ? { w: storedH * aspect, h: storedH } : { w: storedW, h: storedW / aspect };
    }, [size.width, size.height, block.sketchW, block.sketchH]);
    const unit = view.w / Math.max(size.width || view.w, 1);

    const toPoint = (event) => {
        const svg = svgRef.current;
        const matrix = svg?.getScreenCTM();
        if (!matrix) return [0, 0];
        const point = svg.createSVGPoint();
        point.x = event.clientX;
        point.y = event.clientY;
        const local = point.matrixTransform(matrix.inverse());
        return [Math.round(clamp(local.x, 0, view.w)), Math.round(clamp(local.y, 0, view.h))];
    };

    const save = (nextStrokes) => set({ strokes: nextStrokes, sketchW: Math.round(view.w), sketchH: Math.round(view.h) });
    // A change that can be undone.
    const commit = (nextStrokes) => {
        setPast((list) => [...list.slice(-(HISTORY_LIMIT - 1)), strokes]);
        setFuture([]);
        save(nextStrokes);
    };
    // Undo goes back through this visit's changes, then removes earlier strokes one at a time.
    const canUndo = past.length > 0 || strokes.length > 0;
    const undo = () => {
        if (!canUndo) return;
        setFuture((list) => [strokes, ...list].slice(0, HISTORY_LIMIT));
        if (past.length) {
            save(past[past.length - 1]);
            setPast((list) => list.slice(0, -1));
        } else save(strokes.slice(0, -1));
    };
    const redo = () => {
        if (!future.length) return;
        setPast((list) => [...list.slice(-(HISTORY_LIMIT - 1)), strokes]);
        save(future[0]);
        setFuture((list) => list.slice(1));
    };

    const eraseAt = (x, y) => {
        const radius = 6 * unit;
        setErased((current) => {
            let changed = false;
            const next = new Set(current);
            strokes.forEach((stroke, index) => {
                if (!next.has(index) && strokeHit(stroke, x, y, radius)) {
                    next.add(index);
                    changed = true;
                }
            });
            return changed ? next : current;
        });
    };

    // Moves the stroke being drawn to (x, y). A freehand stroke with Shift held runs straight from
    // where Shift was pressed; let go, and it goes on freehand from there.
    const drawTo = (x, y, shift) => {
        const drawing = liveRef.current;
        if (!drawing) return;
        drawing.last = [x, y];
        const { stroke } = drawing;
        if (stroke.k) {
            stroke.p = [...drawing.start, ...shapeEnd(stroke.k, drawing.start, [x, y], shift)];
        } else if (shift) {
            if (drawing.anchor === null) drawing.anchor = stroke.p.length;
            stroke.p = [...stroke.p.slice(0, drawing.anchor), x, y];
        } else {
            drawing.anchor = null;
            const p = stroke.p;
            if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < 2) return;
            stroke.p = [...p, x, y];
        }
        setLive({ ...stroke });
    };

    // Pressing or letting go of Shift without moving changes the line at once.
    useEffect(() => {
        if (!live) return undefined;
        const onKey = (event) => {
            if (event.key !== 'Shift' || !liveRef.current?.last) return;
            drawTo(...liveRef.current.last, event.type === 'keydown');
        };
        window.addEventListener('keydown', onKey);
        window.addEventListener('keyup', onKey);
        return () => {
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('keyup', onKey);
        };
    }, [Boolean(live)]);

    // The shapes menu closes on a click anywhere else.
    useEffect(() => {
        if (!menuOpen) return undefined;
        const close = (event) => {
            if (!menuRef.current?.contains(event.target)) setMenuOpen(false);
        };
        document.addEventListener('pointerdown', close);
        return () => document.removeEventListener('pointerdown', close);
    }, [menuOpen]);

    const handlePointerDown = (event) => {
        if (readOnly || (event.pointerType === 'mouse' && event.button !== 0)) return;
        event.preventDefault();
        event.stopPropagation();
        surfaceRef.current?.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture?.(event.pointerId);
        const [x, y] = toPoint(event);
        if (tool === 'eraser') {
            erasingRef.current = true;
            eraseAt(x, y);
            return;
        }
        let stroke;
        if (isShape) {
            stroke = { k: tool, c: color, w: width, p: [x, y, x, y] };
            if (filled && FILLABLE.includes(tool)) stroke.f = 1;
        } else {
            stroke = { c: color, w: tool === 'marker' ? width * 4 : width, p: [x, y] };
            if (tool === 'marker') stroke.m = 1;
        }
        liveRef.current = { stroke, start: [x, y], anchor: null, last: [x, y] };
        setLive({ ...stroke });
    };

    const handlePointerMove = (event) => {
        if (readOnly) return;
        if (erasingRef.current) {
            eraseAt(...toPoint(event));
            return;
        }
        if (liveRef.current) drawTo(...toPoint(event), event.shiftKey);
    };

    const handlePointerUp = () => {
        if (readOnly) return;
        if (erasingRef.current) {
            erasingRef.current = false;
            if (erased.size) commit(strokes.filter((_, index) => !erased.has(index)));
            setErased(new Set());
            return;
        }
        const drawing = liveRef.current;
        liveRef.current = null;
        setLive(null);
        if (!drawing) return;
        const { stroke } = drawing;
        // A click with a shape tool, without dragging, draws nothing.
        if (stroke.k && Math.hypot(stroke.p[2] - stroke.p[0], stroke.p[3] - stroke.p[1]) < 3 * unit) return;
        commit([...strokes, stroke]);
    };

    const handleKeyDown = (event) => {
        if (readOnly) return;
        const mod = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();
        if (mod && key === 'z') {
            event.preventDefault();
            if (event.shiftKey) redo();
            else undo();
        } else if (mod && key === 'y') {
            event.preventDefault();
            redo();
        } else if (event.key === 'Escape' && liveRef.current) {
            liveRef.current = null;
            setLive(null);
        } else if (!mod && !event.altKey && SKETCH_KEYS[key]) {
            event.preventDefault();
            const next = SKETCH_KEYS[key];
            if (SKETCH_SHAPES.includes(next)) setShape(next);
            setTool(next);
        }
    };

    const renderStroke = (stroke, key, faded = false) => {
        const ink = palette[stroke.c] || palette.ink;
        const common = {
            key,
            fill: stroke.f ? ink : 'none',
            fillOpacity: stroke.f ? 0.18 : undefined,
            stroke: ink,
            strokeWidth: stroke.w || 2,
            strokeOpacity: stroke.m ? 0.35 : faded ? 0.25 : 1,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
        };
        const p = stroke.p;
        if (stroke.k && p.length >= 4) {
            const [x1, y1, x2, y2] = p;
            if (stroke.k === 'rect') {
                return <rect {...common} x={Math.min(x1, x2)} y={Math.min(y1, y2)} width={Math.abs(x2 - x1)} height={Math.abs(y2 - y1)} rx={Math.min(3, Math.abs(x2 - x1) / 4, Math.abs(y2 - y1) / 4)} />;
            }
            if (stroke.k === 'ellipse') {
                return <ellipse {...common} cx={(x1 + x2) / 2} cy={(y1 + y2) / 2} rx={Math.abs(x2 - x1) / 2} ry={Math.abs(y2 - y1) / 2} />;
            }
            const head = stroke.k === 'arrow' ? arrowHead(p, stroke.w || 2) : '';
            return <path {...common} fill="none" d={`M${x1} ${y1}L${x2} ${y2}${head}`} />;
        }
        return <path {...common} fill="none" d={strokePath(p)} />;
    };

    const gap = 24 * unit;
    const paperPattern = paper === 'plain' ? null : (
        <defs>
            <pattern id={`nw-paper-${block.id}`} width={gap} height={gap} patternUnits="userSpaceOnUse">
                {paper === 'grid' && <path d={`M${gap} 0H0V${gap}`} fill="none" stroke={palette.line} strokeWidth="1" />}
                {paper === 'lines' && <path d={`M0 ${gap}H${gap}`} fill="none" stroke={palette.line} strokeWidth="1" />}
                {paper === 'dots' && <circle cx={gap / 2} cy={gap / 2} r="1.3" fill={palette.line} />}
            </pattern>
        </defs>
    );

    const shortcut = (key) => Object.keys(SKETCH_KEYS).find((letter) => SKETCH_KEYS[letter] === key).toUpperCase();
    const toolLabel = (key, labelKey) => `${t(detailKey(labelKey))} (${shortcut(key)})`;
    const toolButton = (key, label, glyph) => (
        <button
            type="button"
            key={key}
            className={`admin-nw-icon-btn admin-nw-tool${tool === key ? ' is-active' : ''}`}
            aria-pressed={tool === key}
            aria-label={label}
            title={label}
            onClick={() => setTool(key)}
        >
            {glyph}
        </button>
    );
    const ShapeIcon = SHAPE_ICONS[isShape ? tool : shape];
    const shapesLabel = `${t(detailKey('sketchShapes'))}: ${t(detailKey(SHAPE_LABELS[isShape ? tool : shape]))}`;

    const colorName = (key) => (key === 'ink' ? t(detailKey('sketchInk')) : t(`admin.notesSection.widgetColors.${key}`));

    return renderShell({
        title: renderTitle(t('admin.notesSection.placeholders.sketch')),
        actions: readOnly ? null : (
            <>
                <select
                    className="admin-nw-select"
                    value={paper}
                    aria-label={t(detailKey('sketchPaper'))}
                    title={t(detailKey('sketchPaper'))}
                    onChange={(event) => set({ sketchPaper: event.target.value })}
                >
                    {SKETCH_PAPERS.map((key) => (
                        <option key={key} value={key}>{t(detailKey(`sketchPaper_${key}`))}</option>
                    ))}
                </select>
                {iconButton(`${t(detailKey('sketchUndo'))} (Ctrl+Z)`, '↶', undo, { disabled: !canUndo })}
                {iconButton(`${t(detailKey('sketchRedo'))} (Ctrl+Shift+Z)`, '↷', redo, { disabled: !future.length })}
                {iconButton(t('admin.actions.clear'), '⌫', () => commit([]), { disabled: !strokes.length })}
            </>
        ),
        body: (
            <div
                ref={surfaceRef}
                className={`admin-nw-sketch is-${tool}${readOnly ? ' is-readonly' : ''}`}
                data-no-drag=""
                tabIndex={readOnly ? undefined : 0}
                onKeyDown={handleKeyDown}
            >
                <svg
                    ref={svgRef}
                    viewBox={`0 0 ${view.w} ${view.h}`}
                    preserveAspectRatio="xMinYMin meet"
                    role="img"
                    aria-label={t(detailKey('sketchLabel'), { count: formatNumber(strokes.length) })}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                >
                    {paperPattern}
                    {paperPattern && <rect width={view.w} height={view.h} fill={`url(#nw-paper-${block.id})`} />}
                    {strokes.map((stroke, index) => renderStroke(stroke, index, erased.has(index)))}
                    {live && renderStroke(live, 'live')}
                </svg>
                {!readOnly && !strokes.length && !live && (
                    <span className="admin-nw-sketch-hint" aria-hidden="true">{t(detailKey('sketchHint'))}</span>
                )}
            </div>
        ),
        bodyClassName: 'is-canvas',
        footer: readOnly ? null : (
            <div className="admin-nw-sketch-tools" role="toolbar" aria-label={t(detailKey('sketchTools'))}>
                {toolButton('pen', toolLabel('pen', 'sketchPen'), <PenIcon />)}
                {toolButton('marker', toolLabel('marker', 'sketchMarker'), <MarkerIcon />)}
                <span className="admin-nw-sketch-shapes" ref={menuRef}>
                    <button
                        type="button"
                        className={`admin-nw-icon-btn admin-nw-tool admin-nw-shape-btn${isShape ? ' is-active' : ''}`}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        aria-label={shapesLabel}
                        title={shapesLabel}
                        onClick={() => setMenuOpen((open) => !open)}
                    >
                        <ShapeIcon />
                        <span className="admin-nw-shape-caret" aria-hidden="true">▾</span>
                    </button>
                    {menuOpen && (
                        <span className="admin-nw-sketch-menu" role="menu" aria-label={t(detailKey('sketchShapes'))}>
                            {SKETCH_SHAPES.map((key) => {
                                const Glyph = SHAPE_ICONS[key];
                                const label = toolLabel(key, SHAPE_LABELS[key]);
                                return (
                                    <button
                                        type="button"
                                        key={key}
                                        role="menuitemradio"
                                        aria-checked={tool === key}
                                        className={`admin-nw-icon-btn admin-nw-tool${tool === key ? ' is-active' : ''}`}
                                        aria-label={label}
                                        title={label}
                                        onClick={() => {
                                            setShape(key);
                                            setTool(key);
                                            setMenuOpen(false);
                                        }}
                                    >
                                        <Glyph />
                                    </button>
                                );
                            })}
                        </span>
                    )}
                </span>
                {FILLABLE.includes(tool) && (
                    <button
                        type="button"
                        className={`admin-nw-icon-btn admin-nw-tool${filled ? ' is-active' : ''}`}
                        aria-pressed={filled}
                        aria-label={t(detailKey('sketchFill'))}
                        title={t(detailKey('sketchFill'))}
                        onClick={() => setFilled((on) => !on)}
                    >
                        <FillIcon />
                    </button>
                )}
                {toolButton('eraser', toolLabel('eraser', 'sketchEraser'), <EraserIcon />)}
                <span className="admin-nw-tool-sep" aria-hidden="true" />
                {SKETCH_COLORS.map((key) => (
                    <button
                        type="button"
                        key={key}
                        className={`admin-nw-swatch${color === key && tool !== 'eraser' ? ' is-active' : ''}`}
                        style={{ '--swatch': palette[key] }}
                        aria-pressed={color === key}
                        aria-label={colorName(key)}
                        title={colorName(key)}
                        onClick={() => {
                            setColor(key);
                            if (tool === 'eraser') setTool('pen');
                        }}
                    />
                ))}
                <span className="admin-nw-tool-sep" aria-hidden="true" />
                {SKETCH_WIDTHS.map((value, index) => {
                    const label = t(detailKey(['sketchThin', 'sketchMedium', 'sketchThick'][index]));
                    return (
                        <button
                            type="button"
                            key={value}
                            className={`admin-nw-icon-btn admin-nw-tool${width === value ? ' is-active' : ''}`}
                            aria-pressed={width === value}
                            aria-label={label}
                            title={label}
                            onClick={() => setWidth(value)}
                        >
                            <span className="admin-nw-width-dot" style={{ width: value + 2, height: value + 2 }} aria-hidden="true" />
                        </button>
                    );
                })}
            </div>
        ),
    });
};

/* ==========================================================================
   Map (OpenStreetMap tiles, no library)
   ========================================================================== */

const TILE_SIZE = 256;
const MIN_ZOOM = 1;
const MAX_ZOOM = 18;
const TILE_URL = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
const worldSize = (zoom) => TILE_SIZE * 2 ** zoom;
const lngToX = (lng, zoom) => ((lng + 180) / 360) * worldSize(zoom);
const latToY = (lat, zoom) => {
    const sin = Math.sin((clamp(lat, -85.05, 85.05) * Math.PI) / 180);
    return (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * worldSize(zoom);
};
const xToLng = (x, zoom) => {
    const lng = (x / worldSize(zoom)) * 360 - 180;
    return ((((lng + 180) % 360) + 360) % 360) - 180;
};
const yToLat = (y, zoom) => {
    const n = Math.PI - (2 * Math.PI * y) / worldSize(zoom);
    return (180 / Math.PI) * Math.atan(Math.sinh(n));
};
/* World views use the Equal Earth projection (true-to-size land, curved edges) instead of
   Mercator, which blows up the far north and south. OpenStreetMap only draws Mercator
   pictures, so the world view redraws them: in Equal Earth every row of the map is the
   matching Mercator row stretched sideways. Zoomed in past WORLD_VIEW_MAX_ZOOM the map
   shows the street tiles as they are, where Mercator's stretch is too small to notice. */
const WORLD_VIEW_MAX_ZOOM = 3;
const isWorldView = (zoom) => zoom <= WORLD_VIEW_MAX_ZOOM;
const EE_A1 = 1.340264;
const EE_A2 = -0.081106;
const EE_A3 = 0.000893;
const EE_A4 = 0.003796;
const EE_M = Math.sqrt(3) / 2;
const eeY = (th) => th * (EE_A1 + EE_A2 * th * th + th ** 6 * (EE_A3 + EE_A4 * th * th));
const eeD = (th) => EE_A1 + 3 * EE_A2 * th * th + th ** 6 * (7 * EE_A3 + 9 * EE_A4 * th * th);
const EE_TH_MAX = Math.asin(EE_M);
const EE_YMAX = eeY(EE_TH_MAX);
const EE_XMAX = Math.PI / (EE_M * EE_A1);
const eeTheta = (y) => {
    let th = clamp(y, -EE_YMAX, EE_YMAX) / EE_A1;
    for (let i = 0; i < 8; i += 1) th -= (eeY(th) - y) / eeD(th);
    return clamp(th, -EE_TH_MAX, EE_TH_MAX);
};
// Projected units -> degrees. Points beyond the map's curved edge give a longitude past
// ±180, so a view centre off the edge still round-trips.
const eeInverse = (ex, ey) => {
    const th = eeTheta(ey);
    const lat = (Math.asin(Math.sin(th) / EE_M) * 180) / Math.PI;
    const lng = (((ex * EE_M * eeD(th)) / Math.cos(th)) * 180) / Math.PI;
    return { lat, lng };
};
const eeScale = (zoom) => worldSize(zoom) / (2 * EE_XMAX);

// World pixel position of a place at a zoom level, and back, in whichever projection that zoom uses.
const toXY = (lng, lat, zoom) => {
    if (!isWorldView(zoom)) return { x: lngToX(lng, zoom), y: latToY(lat, zoom) };
    const th = Math.asin(EE_M * Math.sin((clamp(lat, -90, 90) * Math.PI) / 180));
    const ex = ((lng * Math.PI) / 180) * Math.cos(th) / (EE_M * eeD(th));
    const half = worldSize(zoom) / 2;
    return { x: half + ex * eeScale(zoom), y: half - eeY(th) * eeScale(zoom) };
};
const fromXY = (x, y, zoom) => {
    if (!isWorldView(zoom)) return { lng: xToLng(x, zoom), lat: yToLat(y, zoom) };
    const half = worldSize(zoom) / 2;
    return eeInverse((x - half) / eeScale(zoom), (half - y) / eeScale(zoom));
};
// The rectangle the world view's map fills, so dragging cannot lose it.
const worldBounds = (zoom) => {
    const half = worldSize(zoom) / 2;
    const s = eeScale(zoom);
    return { x0: half - EE_XMAX * s, x1: half + EE_XMAX * s, y0: half - EE_YMAX * s, y1: half + EE_YMAX * s };
};

// OpenStreetMap's colours for water and land, for the polar caps its pictures leave out
const OSM_WATER = '#aad3df';
const OSM_LAND = '#f2efe9';
const MERCATOR_LAT_LIMIT = 85.0511;

// One full-world picture per zoom level, filled in as its tiles arrive
const worldMosaics = new Map();
const getWorldMosaic = (zoom) => {
    if (!worldMosaics.has(zoom)) {
        const canvas = document.createElement('canvas');
        canvas.width = worldSize(zoom);
        canvas.height = worldSize(zoom);
        worldMosaics.set(zoom, { canvas, requested: new Set(), drawn: new Set(), listeners: new Set() });
    }
    return worldMosaics.get(zoom);
};
const requestWorldRow = (zoom, ty) => {
    const mosaic = getWorldMosaic(zoom);
    const count = 2 ** zoom;
    for (let tx = 0; tx < count; tx += 1) {
        const key = `${tx}/${ty}`;
        if (mosaic.requested.has(key)) continue;
        mosaic.requested.add(key);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            mosaic.canvas.getContext('2d').drawImage(img, tx * TILE_SIZE, ty * TILE_SIZE);
            mosaic.drawn.add(key);
            mosaic.listeners.forEach((listener) => listener());
        };
        img.onerror = () => mosaic.requested.delete(key);
        img.src = TILE_URL(zoom, tx, ty);
    }
};

const EqualEarthLayer = ({ zoom, left, top, width, height }) => {
    const canvasRef = useRef(null);
    const [, setTilesLoaded] = useState(0);

    useEffect(() => {
        const mosaic = getWorldMosaic(zoom);
        let frame = 0;
        const listener = () => {
            window.cancelAnimationFrame(frame);
            frame = window.requestAnimationFrame(() => setTilesLoaded((n) => n + 1));
        };
        mosaic.listeners.add(listener);
        return () => {
            mosaic.listeners.delete(listener);
            window.cancelAnimationFrame(frame);
        };
    }, [zoom]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !width || !height) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        const mosaic = getWorldMosaic(zoom);
        const world = worldSize(zoom);
        const half = world / 2;
        const s = eeScale(zoom);
        const neededRows = new Set();
        for (let r = 0; r < canvas.height; r += 1) {
            const ey = (half - (top + (r + 0.5) / dpr)) / s;
            if (Math.abs(ey) >= EE_YMAX) continue;
            const th = eeTheta(ey);
            const halfWidth = ((Math.PI * Math.cos(th)) / (EE_M * eeD(th))) * s;
            const x0 = (half - halfWidth - left) * dpr;
            const rowWidth = 2 * halfWidth * dpr;
            const lat = (Math.asin(Math.sin(th) / EE_M) * 180) / Math.PI;
            if (Math.abs(lat) > MERCATOR_LAT_LIMIT) {
                ctx.fillStyle = lat > 0 ? OSM_WATER : OSM_LAND;
                ctx.fillRect(x0, r, rowWidth, 1);
                continue;
            }
            const srcY = Math.min(world - 1, Math.max(0, Math.floor(latToY(lat, zoom))));
            neededRows.add(Math.floor(srcY / TILE_SIZE));
            // Water first, so rows whose pictures are still loading are not left blank
            ctx.fillStyle = OSM_WATER;
            ctx.fillRect(x0, r, rowWidth, 1);
            ctx.drawImage(mosaic.canvas, 0, srcY, world, 1, x0, r, rowWidth, 1);
        }
        neededRows.forEach((ty) => requestWorldRow(zoom, ty));
        // PDF export waits while this is set, so the map is not captured half-drawn
        const count = 2 ** zoom;
        const pending = [...neededRows].some((ty) =>
            Array.from({ length: count }, (_, tx) => `${tx}/${ty}`).some((key) => !mosaic.drawn.has(key) && mosaic.requested.has(key))
        );
        if (pending) canvas.dataset.pending = 'true';
        else delete canvas.dataset.pending;
    });

    return <canvas ref={canvasRef} className="admin-nw-map-world" style={{ width, height }} />;
};

const round6 = (value) => Math.round(value * 1e6) / 1e6;
export const osmLink = (pin) =>
    `https://www.openstreetmap.org/?mlat=${pin.lat}&mlon=${pin.lng}#map=15/${pin.lat}/${pin.lng}`;

// The view that shows every pin, or the whole world when there are none.
const fitView = (pins, width, height) => {
    if (!pins.length) return { lat: 10, lng: 0, zoom: width > 520 ? 2 : 1 };
    if (pins.length === 1) return { lat: pins[0].lat, lng: pins[0].lng, zoom: 12 };
    for (let zoom = 15; zoom >= MIN_ZOOM; zoom -= 1) {
        const points = pins.map((p) => toXY(p.lng, p.lat, zoom));
        const xs = points.map((p) => p.x);
        const ys = points.map((p) => p.y);
        const spanX = Math.max(...xs) - Math.min(...xs);
        const spanY = Math.max(...ys) - Math.min(...ys);
        if (spanX <= width - 70 && spanY <= height - 80) {
            const center = fromXY((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2 - 12, zoom);
            return { ...center, zoom };
        }
    }
    return { lat: 10, lng: 0, zoom: MIN_ZOOM };
};

export const MapWidget = ({ kit }) => {
    const { block, set, t, formatNumber, language, renderShell, renderTitle, iconButton } = kit;
    // Linked pins show what the link gives: like a read-only map, none can be dropped or edited.
    const readOnly = kit.readOnly || Boolean(kit.isLinked?.('pins'));
    const surfaceRef = useRef(null);
    const size = useElementSize(surfaceRef);
    const pins = Array.isArray(block.pins)
        ? block.pins.filter((p) => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng))).map((p) => ({ ...p, lat: Number(p.lat), lng: Number(p.lng) }))
        : [];
    const [view, setView] = useState(null);
    const [selectedId, setSelectedId] = useState(null);
    const [query, setQuery] = useState('');
    const [results, setResults] = useState(null);
    const [searchState, setSearchState] = useState('idle'); // idle | busy | empty | failed
    const dragRef = useRef(null);
    const clickTimerRef = useRef(null);
    const pinsKey = pins.map((p) => `${p.lat},${p.lng}`).join('|');

    // Open fitted to the pins once the widget has a size; read-only views refit when pins change.
    useEffect(() => {
        if (!size.width || !size.height) return;
        if (!view || readOnly) setView(fitView(pins, size.width, size.height));
    }, [size.width, size.height, readOnly ? pinsKey : '']); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => () => window.clearTimeout(clickTimerRef.current), []);

    const zoom = view?.zoom ?? 2;
    const worldView = isWorldView(zoom);
    const centerPoint = view ? toXY(view.lng, view.lat, zoom) : { x: 0, y: 0 };
    // In the world view the map is centred when it fits, and otherwise never pulled away
    // from the frame's edges, so there is no empty space beside it.
    const keepOnMap = (value, min, max, span) =>
        max - min <= span ? (min + max) / 2 : clamp(value, min + span / 2, max - span / 2);
    const bounds = worldView ? worldBounds(zoom) : null;
    const centerX = bounds ? keepOnMap(centerPoint.x, bounds.x0, bounds.x1, size.width) : centerPoint.x;
    const centerY = bounds ? keepOnMap(centerPoint.y, bounds.y0, bounds.y1, size.height) : centerPoint.y;
    const left = centerX - size.width / 2;
    const top = centerY - size.height / 2;
    const world = worldSize(zoom);

    // The place under a point on screen; null off the edge of the world view's map
    const pointAt = (clientX, clientY) => {
        const rect = surfaceRef.current.getBoundingClientRect();
        const point = fromXY(left + clientX - rect.left, top + clientY - rect.top, zoom);
        if (worldView && (Math.abs(point.lng) > 180 || Math.abs(point.lat) >= 90)) return null;
        return point;
    };

    const zoomAround = (nextZoom, clientX, clientY) => {
        if (!view) return;
        const target = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
        if (target === zoom) return;
        const rect = surfaceRef.current.getBoundingClientRect();
        const offsetX = clientX === undefined ? size.width / 2 : clientX - rect.left;
        const offsetY = clientY === undefined ? size.height / 2 : clientY - rect.top;
        // Keep the place under the pointer still, even when the zoom changes projection
        const anchor = fromXY(left + offsetX, top + offsetY, zoom);
        const anchorAt = toXY(anchor.lng, anchor.lat, target);
        const next = fromXY(anchorAt.x - offsetX + size.width / 2, anchorAt.y - offsetY + size.height / 2, target);
        setView({ zoom: target, lng: next.lng, lat: next.lat });
    };

    // Ctrl/⌘ + scroll zooms; plain scrolling keeps scrolling the page.
    useEffect(() => {
        const element = surfaceRef.current;
        if (!element) return undefined;
        const onWheel = (event) => {
            if (!event.ctrlKey && !event.metaKey) return;
            event.preventDefault();
            zoomAround(zoom + (event.deltaY < 0 ? 1 : -1), event.clientX, event.clientY);
        };
        element.addEventListener('wheel', onWheel, { passive: false });
        return () => element.removeEventListener('wheel', onWheel);
    });

    const addPin = (pin) => {
        const next = { id: newId('pin'), label: '', ...pin, lat: round6(pin.lat), lng: round6(pin.lng) };
        set({ pins: [...pins, next] });
        setSelectedId(next.id);
    };
    const updatePin = (id, changes) => set({ pins: pins.map((p) => (p.id === id ? { ...p, ...changes } : p)) });
    const removePin = (id) => {
        set({ pins: pins.filter((p) => p.id !== id) });
        setSelectedId(null);
    };
    const focusPin = (pin) => {
        setSelectedId(pin.id);
        setView({ lat: pin.lat, lng: pin.lng, zoom: Math.max(zoom, 12) });
    };

    const handlePointerDown = (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        if (event.target.closest('button, input, a, .admin-nw-map-popup')) return;
        event.stopPropagation();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        dragRef.current = { x: event.clientX, y: event.clientY, centerX, centerY, moved: false };
    };
    const handlePointerMove = (event) => {
        const drag = dragRef.current;
        if (!drag || !view) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 4) return;
        drag.moved = true;
        if (worldView) {
            const b = worldBounds(zoom);
            const next = fromXY(clamp(drag.centerX - dx, b.x0, b.x1), clamp(drag.centerY - dy, b.y0, b.y1), zoom);
            setView({ zoom, lng: next.lng, lat: next.lat });
            return;
        }
        const nextY = clamp(drag.centerY - dy, 0, world);
        setView({ zoom, lng: xToLng(drag.centerX - dx, zoom), lat: yToLat(nextY, zoom) });
    };
    const handlePointerUp = (event) => {
        const drag = dragRef.current;
        dragRef.current = null;
        if (!drag || drag.moved || !view) return;
        if (selectedId) {
            setSelectedId(null);
            return;
        }
        if (readOnly) return;
        // A single click drops a pin; wait a moment so a double-click can zoom instead.
        const point = pointAt(event.clientX, event.clientY);
        if (!point) return;
        window.clearTimeout(clickTimerRef.current);
        clickTimerRef.current = window.setTimeout(() => addPin(point), 260);
    };
    const handleDoubleClick = (event) => {
        if (event.target.closest('button, input, a, .admin-nw-map-popup')) return;
        window.clearTimeout(clickTimerRef.current);
        zoomAround(zoom + 1, event.clientX, event.clientY);
    };

    const search = async () => {
        const q = query.trim();
        if (!q) return;
        setSearchState('busy');
        setResults(null);
        try {
            const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=${language === 'kn' ? 'kn,en' : 'en'}&q=${encodeURIComponent(q)}`;
            const response = await fetch(url, { headers: { Accept: 'application/json' } });
            if (!response.ok) throw new Error(`Search ${response.status}`);
            const found = (await response.json()).filter((r) => r && r.lat && r.lon);
            setResults(found);
            setSearchState(found.length ? 'idle' : 'empty');
        } catch (searchError) {
            setSearchState('failed');
        }
    };
    const chooseResult = (result) => {
        const lat = Number(result.lat);
        const lng = Number(result.lon);
        const label = result.name || String(result.display_name || '').split(',')[0];
        addPin({ lat, lng, label });
        setView({ lat, lng, zoom: Math.max(zoom, 13) });
        setResults(null);
        setQuery('');
        setSearchState('idle');
    };

    // Tiles covering the widget
    const tiles = [];
    if (view && size.width && size.height && !worldView) {
        const count = 2 ** zoom;
        for (let tx = Math.floor(left / TILE_SIZE); tx <= Math.floor((left + size.width) / TILE_SIZE); tx += 1) {
            for (let ty = Math.max(0, Math.floor(top / TILE_SIZE)); ty <= Math.min(count - 1, Math.floor((top + size.height) / TILE_SIZE)); ty += 1) {
                const wrappedX = ((tx % count) + count) % count;
                tiles.push(
                    <img
                        key={`${zoom}/${tx}/${ty}`}
                        className="admin-nw-map-tile"
                        src={TILE_URL(zoom, wrappedX, ty)}
                        alt=""
                        crossOrigin="anonymous"
                        draggable={false}
                        style={{ left: Math.round(tx * TILE_SIZE - left), top: Math.round(ty * TILE_SIZE - top) }}
                    />
                );
            }
        }
    }

    // Where a pin sits on screen, taking the copy of the world nearest the centre.
    const placePin = (pin) => {
        const point = toXY(pin.lng, pin.lat, zoom);
        let { x } = point;
        if (!worldView) {
            while (x - centerX > world / 2) x -= world;
            while (centerX - x > world / 2) x += world;
        }
        return { x: x - left, y: point.y - top };
    };
    const pinName = (pin, index) => String(pin.label || '').trim() || t(detailKey('mapPinNumber'), { n: formatNumber(index + 1) });
    const coords = (pin) => `${formatNumber(pin.lat.toFixed(4))}, ${formatNumber(pin.lng.toFixed(4))}`;
    const selectedIndex = pins.findIndex((p) => p.id === selectedId);
    const selected = selectedIndex >= 0 ? pins[selectedIndex] : null;

    return renderShell({
        title: renderTitle(t('admin.notesSection.placeholders.map')),
        actions: readOnly ? null : (
            // Not a <form>: the note editor around it already is one
            <div className="admin-nw-map-search" role="search">
                <input
                    className="admin-nw-input is-compact"
                    type="search"
                    value={query}
                    placeholder={t(detailKey('mapSearch'))}
                    aria-label={t(detailKey('mapSearch'))}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        if (searchState !== 'busy') setSearchState('idle');
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                            event.preventDefault();
                            search();
                        } else if (event.key === 'Escape') {
                            setResults(null);
                            setSearchState('idle');
                        }
                    }}
                />
                {(results?.length > 0 || searchState !== 'idle') && (
                    <div className="admin-nw-map-results" role="listbox" aria-label={t(detailKey('mapSearch'))}>
                        {searchState === 'busy' && <div className="admin-nw-map-result is-note">{t(detailKey('mapSearching'))}</div>}
                        {searchState === 'empty' && <div className="admin-nw-map-result is-note">{t(detailKey('mapNoResults'))}</div>}
                        {searchState === 'failed' && <div className="admin-nw-map-result is-note">{t(detailKey('mapSearchFailed'))}</div>}
                        {(results || []).map((result) => (
                            <button
                                type="button"
                                role="option"
                                aria-selected="false"
                                key={result.place_id || `${result.lat},${result.lon}`}
                                className="admin-nw-map-result"
                                onClick={() => chooseResult(result)}
                            >
                                {result.display_name}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        ),
        body: kit.linkError?.('pins') || (
            <div
                ref={surfaceRef}
                className={`admin-nw-map${readOnly ? ' is-readonly' : ''}`}
                data-no-drag=""
                role="application"
                aria-label={t(detailKey('mapLabel'), { count: formatNumber(pins.length) })}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={() => {
                    dragRef.current = null;
                }}
                onDoubleClick={handleDoubleClick}
            >
                <div className="admin-nw-map-tiles" aria-hidden="true">
                    {view && worldView ? (
                        <EqualEarthLayer zoom={zoom} left={left} top={top} width={size.width} height={size.height} />
                    ) : (
                        tiles
                    )}
                </div>
                {view &&
                    pins.map((pin, index) => {
                        const { x, y } = placePin(pin);
                        if (x < -30 || y < -10 || x > size.width + 30 || y > size.height + 50) return null;
                        return (
                            <button
                                type="button"
                                key={pin.id || index}
                                className={`admin-nw-map-pin${pin.id === selectedId ? ' is-selected' : ''}`}
                                style={{ left: x, top: y }}
                                aria-label={pinName(pin, index)}
                                title={pinName(pin, index)}
                                onClick={() => setSelectedId(pin.id === selectedId ? null : pin.id)}
                            >
                                <span>{formatNumber(index + 1)}</span>
                            </button>
                        );
                    })}
                {view && selected && (() => {
                    const { x, y } = placePin(selected);
                    // Above the pin, or below it when the pin is near the top edge
                    const below = y < 150;
                    return (
                        <div
                            className={`admin-nw-map-popup${below ? ' is-below' : ''}`}
                            style={{ left: clamp(x, 110, Math.max(110, size.width - 110)), top: below ? y + 6 : y - 44 }}
                            onPointerDown={(event) => event.stopPropagation()}
                        >
                            {readOnly ? (
                                <strong>{pinName(selected, selectedIndex)}</strong>
                            ) : (
                                <input
                                    autoFocus
                                    className="admin-nw-input is-compact"
                                    value={selected.label || ''}
                                    placeholder={t(detailKey('mapPinName'))}
                                    aria-label={t(detailKey('mapPinName'))}
                                    onChange={(event) => updatePin(selected.id, { label: event.target.value })}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter' || event.key === 'Escape') {
                                            event.preventDefault();
                                            setSelectedId(null);
                                        }
                                    }}
                                />
                            )}
                            <span className="admin-nw-map-coords">{coords(selected)}</span>
                            <span className="admin-nw-map-popup-actions">
                                <a href={osmLink(selected)} target="_blank" rel="noopener noreferrer">
                                    {t(detailKey('mapOpen'))} ↗
                                </a>
                                {!readOnly && (
                                    <button type="button" className="admin-nw-btn is-danger" onClick={() => removePin(selected.id)}>
                                        {t(detailKey('mapRemovePin'))}
                                    </button>
                                )}
                            </span>
                        </div>
                    );
                })()}
                <div className="admin-nw-map-controls">
                    {iconButton(t(detailKey('mapZoomIn')), '+', () => zoomAround(zoom + 1), { disabled: zoom >= MAX_ZOOM })}
                    {iconButton(t(detailKey('mapZoomOut')), '−', () => zoomAround(zoom - 1), { disabled: zoom <= MIN_ZOOM })}
                    {iconButton(t(detailKey('mapFit')), '⤢', () => setView(fitView(pins, size.width, size.height)))}
                </div>
                <a className="admin-nw-map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
                    {t(detailKey('mapCredit'))}
                </a>
                {!readOnly && !pins.length && <span className="admin-nw-map-hint">{t(detailKey('mapHint'))}</span>}
            </div>
        ),
        bodyClassName: 'is-canvas',
        footer: pins.length ? (
            <div className="admin-nw-chips admin-nw-map-chips">
                {pins.map((pin, index) => (
                    <button
                        type="button"
                        key={pin.id || index}
                        className={`admin-nw-chip${pin.id === selectedId ? ' is-active' : ''}`}
                        onClick={() => focusPin(pin)}
                    >
                        {formatNumber(index + 1)} · {pinName(pin, index)}
                    </button>
                ))}
            </div>
        ) : null,
    });
};
