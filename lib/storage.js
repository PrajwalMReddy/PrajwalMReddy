// All the site's data together. Atlas's free plan stops every save at 512 MB, and a backup, which is one
// file, gets too long for a browser at about 380 MB.
const TOTAL_MB = 300;

/** How many more bytes of files fit. */
async function roomLeft(db) {
    const { dataSize, indexSize } = await db.command({ dbStats: 1 });
    return Number(process.env.LIBRARY_TOTAL_MB || TOTAL_MB) * 1024 * 1024 - dataSize - indexSize;
}

module.exports = { roomLeft };
