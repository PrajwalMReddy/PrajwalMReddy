const { ObjectId } = require('mongodb');
const { connectToDatabase } = require('../../../db');
const { requireAuth } = require('../../../auth');
const { removeReadMarks } = require('../../../notificationReads');
const { PEOPLE_COLLECTION, INTERACTIONS_COLLECTION, normalizePerson, normalizeInteraction } = require('../../../networking');

const TODO_COLLECTION = 'todos';

module.exports = async (req, res) => {
    if (!requireAuth(req, res)) return;

    const { id } = req.query;
    if (!id || !ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid person id' });
    }

    try {
        const db = await connectToDatabase();
        const peopleColl = db.collection(PEOPLE_COLLECTION);
        const interactionsColl = db.collection(INTERACTIONS_COLLECTION);
        const todoColl = db.collection(TODO_COLLECTION);
        const _id = new ObjectId(id);

        if (req.method === 'GET') {
            const personDoc = await peopleColl.findOne({ _id });
            if (!personDoc) {
                return res.status(404).json({ error: 'Person not found' });
            }

            // Fetch all interactions for this person, sorted newest first
            const interactions = await interactionsColl
                .find({ personId: id })
                .sort({ date: -1, createdAt: -1 })
                .toArray();

            return res.status(200).json({
                person: normalizePerson(personDoc),
                interactions: interactions.map(normalizeInteraction),
            });
        }

        if (req.method === 'PUT') {
            const body = req.body || {};
            const existingDoc = await peopleColl.findOne({ _id });
            if (!existingDoc) {
                return res.status(404).json({ error: 'Person not found' });
            }

            const update = { updatedAt: new Date() };

            const allowedFields = [
                'name', 'avatar', 'role', 'company', 'email', 'phone', 'location',
                'website', 'linkedin', 'howMet', 'whereMet', 'mutualConnections',
                'category', 'notes', 'nextFollowUpAt', 'followUpDueDate', 'followUpScheduledDate', 'followUpStatus', 'followUpNotes', 'syncTodo', 'todoId'
            ];

            allowedFields.forEach((field) => {
                if (body[field] !== undefined) {
                    update[field] = body[field];
                }
            });

            if (body.tags !== undefined) {
                update.tags = Array.isArray(body.tags)
                    ? body.tags.map((t) => String(t).trim()).filter(Boolean)
                    : [];
            }

            if (body.lastInteractionAt !== undefined) {
                update.lastInteractionAt = body.lastInteractionAt ? new Date(body.lastInteractionAt) : null;
            }

            // Sync with Todos collection
            const personName = update.name || existingDoc.name;
            const followUpTitle = update.followUpNotes || existingDoc.followUpNotes || `Follow up with ${personName}`;
            const schedDate = update.followUpScheduledDate !== undefined ? update.followUpScheduledDate : existingDoc.followUpScheduledDate;
            const dueDateVal = update.followUpDueDate !== undefined ? update.followUpDueDate : existingDoc.followUpDueDate;
            const statusVal = update.followUpStatus !== undefined ? update.followUpStatus : existingDoc.followUpStatus;
            const shouldSyncTodo = body.syncTodo !== undefined ? Boolean(body.syncTodo) : Boolean(existingDoc.syncTodo || existingDoc.todoId);
            const hasFollowUpInfo = Boolean(schedDate || dueDateVal || (update.followUpNotes && update.followUpNotes.trim()));

            if (shouldSyncTodo && hasFollowUpInfo) {
                // Find existing linked todo
                let linkedTodo = null;
                const existingTodoId = update.todoId || existingDoc.todoId;
                if (existingTodoId && ObjectId.isValid(existingTodoId)) {
                    linkedTodo = await todoColl.findOne({ _id: new ObjectId(existingTodoId) });
                }
                if (!linkedTodo) {
                    linkedTodo = await todoColl.findOne({ personId: id });
                }
                if (!linkedTodo && personName) {
                    // Fallback search by tag or title
                    linkedTodo = await todoColl.findOne({
                        $or: [
                            { tags: { $in: ['Networking', personName] }, title: new RegExp(personName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
                        ]
                    });
                }

                const schedIso = schedDate ? new Date(Date.UTC(Number(schedDate.slice(0, 4)), Number(schedDate.slice(5, 7)) - 1, Number(schedDate.slice(8, 10)))).toISOString() : null;
                const dueIso = dueDateVal ? new Date(Date.UTC(Number(dueDateVal.slice(0, 4)), Number(dueDateVal.slice(5, 7)) - 1, Number(dueDateVal.slice(8, 10)))).toISOString() : null;

                if (linkedTodo) {
                    const existingTags = Array.isArray(linkedTodo.tags)
                        ? linkedTodo.tags.filter((t) => t !== personName && t !== existingDoc.name && t !== (update.name || ''))
                        : [];
                    const nextTags = Array.from(new Set(['Networking', ...existingTags]));

                    await todoColl.updateOne(
                        { _id: linkedTodo._id },
                        {
                            $set: {
                                title: followUpTitle,
                                completed: statusVal === 'completed',
                                scheduledAt: schedIso,
                                dueDate: dueIso,
                                personId: id,
                                personName,
                                tags: nextTags,
                                description: (update.whereMet || existingDoc.whereMet) ? `Met at: ${update.whereMet || existingDoc.whereMet}` : (linkedTodo.description || ''),
                                updatedAt: new Date(),
                            }
                        }
                    );
                    update.todoId = linkedTodo._id.toString();
                    update.syncTodo = true;
                } else {
                    const latestTodo = await todoColl.find().sort({ order: -1, serialNumber: -1, createdAt: -1 }).limit(1).next();
                    const order = latestTodo ? Number(latestTodo.order ?? latestTodo.serialNumber ?? 0) + 1 : 1;
                    const newTodoDoc = {
                        title: followUpTitle,
                        completed: statusVal === 'completed',
                        scheduledAt: schedIso,
                        dueDate: dueIso,
                        priority: 'medium',
                        order,
                        serialNumber: order,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        description: (update.whereMet || existingDoc.whereMet) ? `Met at: ${update.whereMet || existingDoc.whereMet}` : '',
                        subtasks: [],
                        estimatedTime: null,
                        recurrence: 'none',
                        recurrenceDays: [],
                        tags: ['Networking'],
                        personId: id,
                        personName,
                    };
                    const insertRes = await todoColl.insertOne(newTodoDoc);
                    update.todoId = insertRes.insertedId.toString();
                    update.syncTodo = true;
                }
            } else {
                // If syncTodo is unchecked or follow-up was cleared, unlink from person instead of deleting user tasks
                const existingTodoId = existingDoc.todoId || update.todoId;
                if (existingTodoId && ObjectId.isValid(existingTodoId)) {
                    await todoColl.updateOne(
                        { _id: new ObjectId(existingTodoId) },
                        { $set: { personId: null, personName: null, updatedAt: new Date() } }
                    );
                }
                await todoColl.updateMany(
                    { personId: id },
                    { $set: { personId: null, personName: null, updatedAt: new Date() } }
                );
                update.todoId = null;
                update.syncTodo = false;
            }

            const result = await peopleColl.updateOne({ _id }, { $set: update });
            if (result.matchedCount === 0) {
                return res.status(404).json({ error: 'Person not found' });
            }

            const updatedDoc = await peopleColl.findOne({ _id });
            const interactions = await interactionsColl
                .find({ personId: id })
                .sort({ date: -1, createdAt: -1 })
                .toArray();

            return res.status(200).json({
                person: normalizePerson(updatedDoc),
                interactions: interactions.map(normalizeInteraction),
            });
        }

        if (req.method === 'DELETE') {
            const personDoc = await peopleColl.findOne({ _id });
            if (!personDoc) {
                return res.status(404).json({ error: 'Person not found' });
            }

            // Unlink associated todo items instead of permanently deleting them
            await todoColl.updateMany(
                { personId: id },
                { $set: { personId: null, personName: null, updatedAt: new Date() } }
            );

            // Delete associated interactions as well
            await interactionsColl.deleteMany({ personId: id });

            const result = await peopleColl.deleteOne({ _id });
            if (result.deletedCount === 0) {
                return res.status(404).json({ error: 'Person not found' });
            }

            await removeReadMarks(db, 'cold', _id);

            return res.status(200).json({ success: true, id });
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        console.error('Person Item API error:', error);
        return res.status(500).json({ error: error.message || 'Internal server error' });
    }
};
