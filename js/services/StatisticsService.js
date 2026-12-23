/** Вычисления статистики без привязки к DOM и localStorage. */
export class StatisticsService {
    static summarizeAttempts(attempts = []) {
        const items = Array.isArray(attempts) ? attempts : [];
        const readPercent = item => {
            const raw = typeof item === 'number' ? item : item?.percent;
            if (raw === null || raw === undefined || raw === '') return null;
            const value = Number(raw);
            return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null;
        };
        const percentages = items.map(readPercent).filter(value => value !== null);

        if (!percentages.length) return { count: 0, average: 0, best: 0, last: null };
        let lastIndex = -1;
        for (let index = items.length - 1; index >= 0; index--) {
            if (readPercent(items[index]) !== null) { lastIndex = index; break; }
        }
        return {
            count: percentages.length,
            average: Math.round(percentages.reduce((sum, value) => sum + value, 0) / percentages.length),
            best: Math.max(...percentages),
            last: lastIndex >= 0 ? items[lastIndex] : null
        };
    }
}
