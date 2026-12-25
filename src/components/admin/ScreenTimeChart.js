import React from 'react';

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const STEPS = [5, 15, 30, 60, 120, 180, 240, 360, 480].map((minutes) => minutes * MINUTE);

const sumOf = (times) => Object.values(times).reduce((sum, seconds) => sum + seconds, 0);

/**
 * Time by hour or by day, stacked by category, with a scale and details on hover and focus.
 * bars: [{ id, title, label, times: { [category id]: seconds }, top: [{ key, name, category, seconds }] }]; an empty label leaves the axis free.
 * onPick(id), when given, opens the bar that is pressed.
 */
const ScreenTimeChart = ({ bars, categories, toneOf, average, words, duration, onPick }) => {
    const highest = Math.max(MINUTE, ...bars.map(({ times }) => sumOf(times)));
    // Past an hour only whole hours, whose labels are short
    const step = STEPS.find((size) => highest / size <= 3 && (highest <= HOUR || size >= HOUR)) || STEPS[STEPS.length - 1];
    const top = Math.ceil(highest / step) * step;
    const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
    const height = (seconds) => `${(seconds / top) * 100}%`;

    return (
        <div className="screen-time-chart">
            <div className="screen-time-axis" aria-hidden="true">
                {ticks.map((seconds) => <span key={seconds} style={{ bottom: height(seconds) }}>{duration(seconds)}</span>)}
            </div>
            <div className="screen-time-plot">
                <div className="screen-time-grid" aria-hidden="true">
                    {ticks.map((seconds) => <span key={seconds} style={{ bottom: height(seconds) }} />)}
                    {average > 0 && <span className="is-average" style={{ bottom: height(average) }} />}
                </div>
                <ol className="screen-time-bars">
                    {bars.map(({ id, title, label, times, top: items }, i) => {
                        const total = sumOf(times);
                        const parts = categories.filter(({ id: category }) => times[category] > 0);
                        const text = [
                            `${title}: ${duration(total)}`,
                            ...parts.map((category) => `${category.name} ${duration(times[category.id])}`),
                            ...items.map((item) => `${item.name} ${duration(item.seconds)}`),
                        ].join(', ');
                        const side = i < bars.length / 3 ? 'is-start' : i >= (bars.length * 2) / 3 ? 'is-end' : '';
                        return (
                            <li key={id}>
                                <button
                                    type="button"
                                    disabled={!total}
                                    className={onPick ? 'is-link' : ''}
                                    aria-label={onPick ? `${text}. ${words('openDay')}` : text}
                                    onClick={onPick && (() => onPick(id))}
                                >
                                    <span className="screen-time-stack">
                                        {parts.map((category) => <span key={category.id} style={{ ...toneOf(category), height: height(times[category.id]) }} />)}
                                    </span>
                                </button>
                                <span className="screen-time-bar-label" aria-hidden="true">{label}</span>
                                {total > 0 && (
                                    <div className={`screen-time-tip ${side}`} aria-hidden="true">
                                        <strong>{duration(total)}</strong>
                                        <span className="screen-time-tip-title">{title}</span>
                                        {items.map((item) => (
                                            <span key={item.key} className="screen-time-tip-row" style={toneOf(categories.find((category) => category.id === item.category))}>
                                                <span>{item.name}</span>
                                                <b>{duration(item.seconds)}</b>
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ol>
            </div>
        </div>
    );
};

export default ScreenTimeChart;
