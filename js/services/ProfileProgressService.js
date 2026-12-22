/** Чистая бизнес-логика начисления очков, уровней и достижений. */
export class ProfileProgressService {
    static calculate({ correct = 0, total = 0, percent = 0, totalScore = 0, achievements = [] } = {}) {
        const finite = value => { const number = Number(value); return Number.isFinite(number) ? number : 0; };
        const safeTotal = Math.max(0, Math.floor(finite(total)));
        const safeCorrect = Math.min(safeTotal, Math.max(0, Math.floor(finite(correct))));
        const safePercent = safeTotal > 0 ? Math.round(safeCorrect / safeTotal * 100) : 0;
        const previousScore = Math.max(0, Math.floor(finite(totalScore)));
        const knownAchievements = new Set(['perfect_test', 'all_correct', 'score_100', 'score_500']);
        const currentAchievements = Array.isArray(achievements) ? [...new Set(achievements.filter(id => typeof id === 'string' && knownAchievements.has(id)))] : [];

        // Попытка без вопросов с ключами не должна приносить очки или достижения.
        if (safeTotal === 0) {
            return { points: 0, totalScore: previousScore, playerLevel: Math.floor(previousScore / 200) + 1, achievements: currentAchievements, newAchievements: [] };
        }

        let points = safeCorrect * 10;
        const isPerfect = safeCorrect === safeTotal && safePercent === 100;
        if (isPerfect) points += 50;
        points += 10;

        const nextScore = previousScore + points;
        const candidates = [];
        if (isPerfect) candidates.push('perfect_test');
        if (safeCorrect === safeTotal) candidates.push('all_correct');
        if (nextScore >= 100) candidates.push('score_100');
        if (nextScore >= 500) candidates.push('score_500');

        const unlocked = candidates.filter(id => !currentAchievements.includes(id));
        const nextAchievements = [...currentAchievements, ...unlocked];
        return {
            points,
            totalScore: nextScore,
            playerLevel: Math.floor(nextScore / 200) + 1,
            achievements: nextAchievements,
            newAchievements: unlocked
        };
    }
}
