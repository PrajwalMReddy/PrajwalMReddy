// The light of the hours and the colours of the places. What stands in the world is drawn in daylight
// colours and then dipped in the light of the hour, so that everything at one time belongs together.
import { canvasOf } from './pixels.js';
import { SCENERIES } from './tiles.js';

/** light: what stone and leaves are dipped in. sky: top, middle, horizon. disc: the sun or moon, where it starts and ends (parts of the screen). */
export const HOURS = {
    dawn: { light: '#dcc0d6', sky: ['#2e3566', '#a8688f', '#f6b48a'], stars: 0.35, sun: [0.16, 0.66] },
    morning: { light: '#fff4e2', sky: ['#2f6f9e', '#79b4c8', '#f2dcae'], stars: 0, sun: [0.3, 0.34] },
    noon: { light: '#ffffff', sky: ['#1f6fae', '#56a8cf', '#c3e3dc'], stars: 0, sun: [0.52, 0.12] },
    afternoon: { light: '#ffe2b0', sky: ['#33719a', '#93ab9c', '#f4cd7c'], stars: 0, sun: [0.72, 0.3] },
    sunset: { light: '#ffb18a', sky: ['#3a2a62', '#c4506a', '#ffab52'], stars: 0, sun: [0.8, 0.56] },
    dusk: { light: '#a58ec2', sky: ['#171a44', '#5b3a78', '#d06a62'], stars: 0.5, moon: [0.14, 0.4] },
    night: { light: '#8c9ad2', sky: ['#070b22', '#182452', '#3a4a86'], stars: 1, moon: [0.34, 0.2] },
    midnight: { light: '#8090cc', sky: ['#04071a', '#0f1a42', '#27407a'], stars: 1, moon: [0.66, 0.16] }
};

export const hourAfter = (hour) => SCENERIES[(SCENERIES.indexOf(hour) + 1) % SCENERIES.length];
export const isDark = (hour) => HOURS[hour].stars >= 0.5;

/** core: deep inside. mid, light: the rough rim. grass: dark, middle, bright. wall: behind dug-out ground. style: how its small walls are built. */
export const LANDS = {
    kadamba: { core: '#4a241a', mid: '#743a28', light: '#a8603e', grass: ['#2c6434', '#4c9a40', '#96d05a'], wall: ['#180b0a', '#261210', '#341b16'], style: 0 },
    village: { core: '#3e2b1d', mid: '#61462c', light: '#967248', grass: ['#5c7628', '#8ca63a', '#ccd266'], wall: ['#150d08', '#22160d', '#302014'], style: 3 },
    ellora: { core: '#2c2931', mid: '#49434c', light: '#786f72', grass: ['#67652f', '#99904a', '#d2c476'], wall: ['#0e0d13', '#18161e', '#23202a'], style: 2 },
    manyakheta: { core: '#2f2826', mid: '#584c42', light: '#a39579', grass: ['#8a6a2a', '#c49a3c', '#f2d274'], wall: ['#130f0e', '#201a17', '#2e2621'], style: 4 }
};

const part = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
const hex = (parts) => `#${parts.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a, b, t) => hex([0, 1, 2].map((i) => part(a, i) + (part(b, i) - part(a, i)) * t));
/** A colour in the light of an hour. */
export const lit = (color, hour) => hex([0, 1, 2].map((i) => (part(color, i) * part(HOURS[hour].light, i)) / 255));

/** Dips a whole picture in the light of an hour. amount: how much of it, from 0 to 1. */
export function dip(g, canvas, hour, amount = 1) {
    if (hour === 'noon') return;
    const copy = canvasOf(canvas.width, canvas.height);
    copy.getContext('2d').drawImage(canvas, 0, 0);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = mix('#ffffff', HOURS[hour].light, amount);
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(copy, 0, 0);
    g.restore();
}
