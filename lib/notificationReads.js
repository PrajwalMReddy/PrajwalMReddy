// Which dashboard notifications have been marked as read, one entry per notification key.
const READS_COLLECTION = 'notification_reads';

/** Forgets the marks of something that was deleted. Its keys are "<kind>:<id>" and may go on with ":...". */
const removeReadMarks = (db, kind, id) =>
    db.collection(READS_COLLECTION).deleteMany({ key: new RegExp(`^${kind}:${id.toString()}(:|$)`) });

module.exports = { READS_COLLECTION, removeReadMarks };
