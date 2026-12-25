/**
 * New items may come with the id they should have, in an X-Item-Id header. The desktop app makes
 * the id itself, so that an item created without internet keeps its id when it is uploaded, and
 * one sent again after a lost answer is not saved twice (src/utils/offline.js).
 */
const { ObjectId } = require('mongodb');

/** { _id } with the id that was sent, or {} so that the database makes one. */
const sentId = (req) => {
    const id = req.headers?.['x-item-id'];
    return /^[a-f0-9]{24}$/.test(id || '') ? { _id: new ObjectId(id) } : {};
};

/** The item, if this very one was already saved. */
const alreadySent = async (collection, req) => {
    const { _id } = sentId(req);
    return _id ? collection.findOne({ _id }) : null;
};

module.exports = { sentId, alreadySent };
