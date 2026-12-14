import {
  toLocalDateKey,
  computeStreakFromDates,
} from '../../src/services/streakService';

describe('streakService', () => {
  describe('toLocalDateKey', () => {
    it('formats a date correctly as YYYY-MM-DD', () => {
      const d = new Date(2026, 9, 9); // Oct 9, 2026
      expect(toLocalDateKey(d)).toBe('2026-10-09');
    });

    it('handles ISO string correctly', () => {
      const key = toLocalDateKey('2026-10-09T12:00:00Z');
      expect(key).toMatch(/^2026-10-0/);
    });

    it('returns empty string on invalid date', () => {
      expect(toLocalDateKey('not-a-date')).toBe('');
    });
  });

  describe('computeStreakFromDates', () => {
    it('returns 0 streak when no completion dates exist', () => {
      const refDate = new Date(2026, 9, 9); // Friday Oct 9, 2026
      const result = computeStreakFromDates([], refDate);

      expect(result.streakCount).toBe(0);
      expect(result.maxStreak).toBe(0);
      expect(result.workedOutToday).toBe(false);
      expect(result.athleteRank).toBe('Bronze');
      expect(result.startDateFormatted).toBe('Not started');
      expect(result.weekDays).toHaveLength(7);
      // Friday is index 5
      expect(result.weekDays[5]?.isToday).toBe(true);
      expect(result.weekDays[5]?.active).toBe(false);
    });

    it('computes 1 day streak when user worked out today', () => {
      const refDate = new Date(2026, 9, 9); // Oct 9, 2026
      const todayIso = refDate.toISOString();
      const result = computeStreakFromDates([todayIso], refDate);

      expect(result.streakCount).toBe(1);
      expect(result.maxStreak).toBe(1);
      expect(result.workedOutToday).toBe(true);
      expect(result.headline).toBe('Day Streak!');
      expect(result.weekDays[5]?.active).toBe(true);
    });

    it('keeps streak intact when user worked out yesterday but not yet today', () => {
      const refDate = new Date(2026, 9, 9); // Friday Oct 9
      const yesterday = new Date(2026, 9, 8); // Thursday Oct 8
      const twoDaysAgo = new Date(2026, 9, 7); // Wednesday Oct 7

      const result = computeStreakFromDates(
        [yesterday.toISOString(), twoDaysAgo.toISOString()],
        refDate
      );

      expect(result.streakCount).toBe(2);
      expect(result.workedOutToday).toBe(false);
      expect(result.maxStreak).toBe(2);
      expect(result.subtitle).toContain('Keep your 2-day flame alive!');
    });

    it('correctly calculates multi-day continuous streak ending today', () => {
      const refDate = new Date(2026, 9, 9);
      const days = [
        new Date(2026, 9, 9).toISOString(),
        new Date(2026, 9, 8).toISOString(),
        new Date(2026, 9, 7).toISOString(),
        new Date(2026, 9, 6).toISOString(),
      ];

      const result = computeStreakFromDates(days, refDate);
      expect(result.streakCount).toBe(4);
      expect(result.maxStreak).toBe(4);
      expect(result.workedOutToday).toBe(true);
      expect(result.athleteRank).toBe('Top 25%');
    });

    it('calculates historical max streak even if current streak is broken', () => {
      const refDate = new Date(2026, 9, 9); // Oct 9
      // Long streak 2 weeks ago, but missed recent days
      const days = [
        new Date(2026, 8, 1).toISOString(),
        new Date(2026, 8, 2).toISOString(),
        new Date(2026, 8, 3).toISOString(),
        new Date(2026, 8, 4).toISOString(),
        new Date(2026, 8, 5).toISOString(),
      ];

      const result = computeStreakFromDates(days, refDate);
      expect(result.streakCount).toBe(0);
      expect(result.maxStreak).toBe(5);
    });
  });
});
