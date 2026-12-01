export function parseDateKey(val) {
    if (!val) return null;
    if (val instanceof Date) {
        return val.toISOString().slice(0, 10);
    }
    const str = String(val).trim();
    if (!str) return null;
    const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
        return `${match[1]}-${match[2]}-${match[3]}`;
    }
    const d = new Date(str);
    if (!Number.isNaN(d.getTime())) {
        return d.toISOString().slice(0, 10);
    }
    return null;
}

export function getTodayString() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Returns how a contact's follow-up should be shown today, or null when
 * there is nothing to show (none set, completed, or scheduled for later).
 * `state` is 'overdue' | 'today' | 'upcoming' | 'open'.
 */
export function getFollowUpDisplay(person, t, formatDate) {
    if (!person || person.followUpStatus === 'completed' || person.followUpStatus === 'none') return null;

    const scheduledDate = parseDateKey(person.followUpScheduledDate);
    const dueDate = parseDateKey(person.followUpDueDate || person.nextFollowUpAt);
    const rawNotes = (person.followUpNotes || '').trim();
    const isDefaultTitle = rawNotes.toLowerCase() === `follow up with ${person.name || ''}`.trim().toLowerCase();
    const hasCustomFollowUpNotes = Boolean(rawNotes && !isDefaultTitle);
    const isConfigured = Boolean(scheduledDate || dueDate || hasCustomFollowUpNotes || person.followUpStatus === 'pending');

    if (!isConfigured) return null;

    const todayStr = getTodayString();

    // Scheduled date is when the reminder starts showing
    if (scheduledDate && scheduledDate > todayStr) {
        return null;
    }

    const defaultTitle = t('admin.networkingSection.taskTitlePlaceholder').replace('{name}', person.name || t('admin.networkingSection.contactFallback'));
    const title = person.followUpNotes || defaultTitle;
    const fmt = (d) => (formatDate ? formatDate(d) : d);

    if (dueDate && dueDate < todayStr) {
        return { state: 'overdue', isOverdue: true, label: t('admin.networkingSection.overdue'), date: fmt(dueDate), dueDate, title };
    }

    if (dueDate && dueDate === todayStr) {
        return { state: 'today', isOverdue: false, label: t('admin.networkingSection.dueToday'), date: fmt(dueDate), dueDate, title };
    }

    if (dueDate) {
        return {
            state: 'upcoming',
            isOverdue: false,
            label: t('admin.networkingSection.dueDateLabel').replace(/:$/, ''),
            date: fmt(dueDate),
            dueDate,
            title,
        };
    }

    if (scheduledDate) {
        return {
            state: 'open',
            isOverdue: false,
            label: scheduledDate === todayStr ? t('admin.networkingSection.followUpToday') : t('admin.networkingSection.followUpBadge'),
            date: fmt(scheduledDate),
            dueDate: null,
            title,
        };
    }

    return { state: 'open', isOverdue: false, label: t('admin.networkingSection.followUpBadge'), date: '', dueDate: null, title };
}
