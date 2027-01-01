// The name of each piece in the texts of the level editor: its key, and about_ and its key for what it does.
// The pieces themselves are in platformer/tiles.js.
export const PIECE_KEYS = {
    P: 'spawnPoint', F: 'finishFlag', K: 'checkpoint', A: 'inscription',
    '&': 'palmLeaf', '*': 'lamp', Y: 'copperPlates', '@': 'captive', g: 'guardian',
    '#': 'groundBlock', '%': 'earth', X: 'crate', O: 'barrel', M: 'steel',
    '=': 'thinPlatform', H: 'movingPlatform', V: 'liftPlatform', B: 'crumblingPlatform', L: 'ladder', '~': 'rope',
    S: 'spring', a: 'tameElephant', '^': 'spikes', '>': 'mouthRight', '<': 'mouthLeft',
    Q: 'ironBox', T: 'redPlate', I: 'redLever', D: 'redGate', d: 'redGateOpen', U: 'bluePlate', J: 'blueLever', N: 'blueGate', n: 'blueGateOpen',
    E: 'enemy', W: 'flyer', R: 'charger', Z: 'spikyEnemy',
    C: 'coin', 1: 'shieldPower', 2: 'magnetPower', 3: 'rushPower',
    4: 'bombAbility', 5: 'spearAbility', 6: 'drillAbility'
};
export const isPiece = (id) => id in PIECE_KEYS;
