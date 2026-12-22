import test from 'node:test';
import assert from 'node:assert/strict';
import { ProfileProgressService } from '../js/services/ProfileProgressService.js';

test('awards points and level without mutating input achievements', () => {
    const achievements = [];
    const result = ProfileProgressService.calculate({ correct: 3, total: 4, percent: 75, totalScore: 190, achievements });
    assert.equal(result.points, 40);
    assert.equal(result.totalScore, 230);
    assert.equal(result.playerLevel, 2);
    assert.deepEqual(result.achievements, ['score_100']);
    assert.deepEqual(achievements, []);
});

test('unlocks perfect and all-correct achievements once', () => {
    const result = ProfileProgressService.calculate({ correct: 5, total: 5, percent: 100, totalScore: 0, achievements: ['perfect_test'] });
    assert.equal(result.points, 110);
    assert.deepEqual(result.newAchievements, ['all_correct', 'score_100']);
    assert.deepEqual(result.achievements, ['perfect_test', 'all_correct', 'score_100']);
});

test('does not duplicate achievements and unlocks the 500-point milestone', () => {
    const result = ProfileProgressService.calculate({ correct: 0, total: 2, percent: 0, totalScore: 490, achievements: ['score_100'] });
    assert.equal(result.totalScore, 500);
    assert.deepEqual(result.newAchievements, ['score_500']);
});

test('handles invalid numeric inputs safely', () => {
    const result = ProfileProgressService.calculate({ correct: 'bad', total: null, percent: NaN, totalScore: 'bad', achievements: null });
    assert.equal(result.points, 0);
    assert.equal(result.totalScore, 0);
    assert.equal(result.playerLevel, 1);
    assert.deepEqual(result.achievements, []);
});

test('does not award perfect achievements when the supplied percentage conflicts with the score', () => {
    const result = ProfileProgressService.calculate({ correct: 0, total: 4, percent: 100, totalScore: 20 });
    assert.equal(result.points, 10);
    assert.equal(result.newAchievements.includes('perfect_test'), false);
    assert.equal(result.newAchievements.includes('all_correct'), false);
});

test('does not award points for a test containing only questions without answer keys', () => {
    const result = ProfileProgressService.calculate({ correct: 0, total: 0, percent: 0, totalScore: 240, achievements: ['score_100'] });
    assert.equal(result.points, 0);
    assert.equal(result.totalScore, 240);
    assert.deepEqual(result.newAchievements, []);
});
