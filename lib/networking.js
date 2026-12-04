/**
 * Shapes shared by the networking API handlers (people and interactions).
 */

const PEOPLE_COLLECTION = 'networking_people';
const INTERACTIONS_COLLECTION = 'networking_interactions';

// Any date-ish value to YYYY-MM-DD, or null
function parseDateKey(val) {
    if (!val) return null;
    if (val instanceof Date) {
        return Number.isNaN(val.getTime()) ? null : val.toISOString().slice(0, 10);
    }
    const str = String(val).trim();
    if (!str) return null;
    const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) return `${match[1]}-${match[2]}-${match[3]}`;
    const d = new Date(str);
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

const text = (value) => String(value || '').trim();
const isoOrNull = (value) => (value ? new Date(value).toISOString() : null);

function normalizePerson(doc) {
    if (!doc) return null;
    const scheduledDate = parseDateKey(doc.followUpScheduledDate);
    const dueDate = parseDateKey(doc.followUpDueDate || doc.nextFollowUpAt);
    const nextFollowUpAt = parseDateKey(doc.nextFollowUpAt || doc.followUpDueDate || doc.followUpScheduledDate);

    return {
        id: doc._id.toString(),
        name: text(doc.name),
        avatar: text(doc.avatar),
        role: text(doc.role),
        company: text(doc.company),
        email: text(doc.email),
        phone: text(doc.phone),
        location: text(doc.location),
        website: text(doc.website),
        linkedin: text(doc.linkedin),
        howMet: text(doc.howMet),
        whereMet: text(doc.whereMet),
        mutualConnections: text(doc.mutualConnections),
        category: text(doc.category),
        tags: Array.isArray(doc.tags) ? doc.tags.map((t) => String(t).trim()).filter(Boolean) : [],
        notes: text(doc.notes),
        nextFollowUpAt,
        followUpDueDate: dueDate,
        followUpScheduledDate: scheduledDate,
        followUpStatus: doc.followUpStatus || (nextFollowUpAt || scheduledDate ? 'pending' : 'none'),
        followUpNotes: text(doc.followUpNotes),
        syncTodo: doc.syncTodo !== undefined ? Boolean(doc.syncTodo) : Boolean(doc.todoId),
        todoId: doc.todoId ? doc.todoId.toString() : null,
        lastInteractionAt: isoOrNull(doc.lastInteractionAt),
        createdAt: isoOrNull(doc.createdAt),
        updatedAt: isoOrNull(doc.updatedAt),
    };
}

function normalizeInteraction(doc) {
    if (!doc) return null;
    return {
        id: doc._id.toString(),
        personId: String(doc.personId || ''),
        date: parseDateKey(doc.date) || new Date().toISOString().slice(0, 10),
        type: text(doc.type) || 'meeting',
        summary: text(doc.summary),
        notes: text(doc.notes),
        followUpNotes: text(doc.followUpNotes),
        createdAt: isoOrNull(doc.createdAt),
        updatedAt: isoOrNull(doc.updatedAt),
    };
}

module.exports = {
    PEOPLE_COLLECTION,
    INTERACTIONS_COLLECTION,
    parseDateKey,
    normalizePerson,
    normalizeInteraction,
};
