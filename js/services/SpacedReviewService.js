/** Чистая логика расписания интервального повторения (совместима с прежним алгоритмом). */
export class SpacedReviewService {
    static update(item = {}, correct, now = Date.now()) {
        const source = item && typeof item === 'object' && !Array.isArray(item) ? item : {};
        const finite = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
        const repetitions = Math.max(0, Math.floor(finite(source.repetitions, 0)));
        const interval = Math.max(0, finite(source.interval, 0));
        const ease = Math.min(2.8, Math.max(1.3, finite(source.ease, 2.5)));
        const timestamp = finite(now, Date.now());
        const next = { ...source, interval, repetitions, ease };

        if (correct) {
            next.repetitions = repetitions + 1;
            next.interval = next.repetitions === 1 ? 1 : next.repetitions === 2 ? 3 : Math.max(4, Math.round(interval * ease));
            next.ease = Math.min(2.8, ease + 0.05);
        } else {
            next.repetitions = 0;
            next.interval = 1;
            next.ease = Math.max(1.3, ease - 0.2);
        }
        next.lastReviewed = new Date(timestamp).toISOString();
        next.due = new Date(timestamp + next.interval * 86400000).toISOString();
        return next;
    }

    static getDue(schedule = {}, testName = null, now = Date.now()) {
        if (!schedule || typeof schedule !== 'object') return [];
        const timestamp = Number.isFinite(Number(now)) ? Number(now) : Date.now();
        return Object.values(schedule).filter(item => {
            if (!item || typeof item !== 'object' || (testName && item.testName !== testName)) return false;
            const due = Date.parse(item.due);
            return Number.isFinite(due) && due <= timestamp;
        });
    }
}
