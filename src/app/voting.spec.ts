import { describe, expect, it } from 'vitest';
import type { Poll, PollDetails, Vote } from '../../lib/schemas';
import {
  applyOptimisticVote,
  calculatePollResults,
  formatTimeRemaining,
  isPollClosed,
} from '../../lib/voting';

const poll: Poll = {
  id: 'poll-1',
  title: 'Team lunch',
  options: [
    { id: 'cafe-a', name: 'Cafe A' },
    { id: 'cafe-b', name: 'Cafe B' },
  ],
  deadline: '2026-12-04T12:00:00Z',
  createdBy: 'Ada Lovelace',
  createdAt: '2026-12-03T10:00:00Z',
};

const vote = (optionId: string, voter: string, votedAt: string, pollId = poll.id): Vote => ({
  pollId,
  voter,
  optionId,
  votedAt,
});

describe('isPollClosed', () => {
  it('closes the poll at the deadline', () => {
    expect(isPollClosed(poll, new Date('2026-12-04T12:00:00Z'))).toBe(true);
    expect(isPollClosed(poll, new Date('2026-12-04T11:59:59Z'))).toBe(false);
  });
});

describe('calculatePollResults', () => {
  it('returns totals but no winner while open or when nobody voted', () => {
    const openResults = calculatePollResults(
      poll,
      [vote('cafe-a', 'Ada Lovelace', '2026-12-03T11:00:00Z')],
      new Date('2026-12-04T11:00:00Z'),
    );
    const noVotes = calculatePollResults(poll, [], new Date('2026-12-04T13:00:00Z'));

    expect(openResults).toMatchObject({
      totals: { 'cafe-a': 1, 'cafe-b': 0 },
      totalVotes: 1,
      winnerId: null,
      isClosed: false,
    });
    expect(noVotes).toMatchObject({ totalVotes: 0, winnerId: null, isClosed: true });
  });

  it('selects the option with the most votes after closing', () => {
    const results = calculatePollResults(
      poll,
      [
        vote('cafe-a', 'Ada Lovelace', '2026-12-03T11:00:00Z'),
        vote('cafe-b', 'Grace Hopper', '2026-12-03T11:01:00Z'),
        vote('cafe-a', 'Linus Torvalds', '2026-12-03T11:02:00Z'),
      ],
      new Date('2026-12-04T13:00:00Z'),
    );

    expect(results).toMatchObject({
      totals: { 'cafe-a': 2, 'cafe-b': 1 },
      totalVotes: 3,
      winnerId: 'cafe-a',
      isClosed: true,
    });
  });

  it('breaks a tie by the earliest first vote', () => {
    const results = calculatePollResults(
      poll,
      [
        vote('cafe-a', 'Ada Lovelace', '2026-12-03T11:02:00Z'),
        vote('cafe-b', 'Grace Hopper', '2026-12-03T11:01:00Z'),
        vote('cafe-a', 'Linus Torvalds', '2026-12-03T11:03:00Z'),
        vote('cafe-b', 'Margaret Hamilton', '2026-12-03T11:04:00Z'),
      ],
      new Date('2026-12-04T13:00:00Z'),
    );

    expect(results.winnerId).toBe('cafe-b');
  });

  it('ignores votes belonging to another poll', () => {
    const results = calculatePollResults(
      poll,
      [vote('cafe-a', 'Ada Lovelace', '2026-12-03T11:00:00Z', 'poll-2')],
      new Date('2026-12-04T13:00:00Z'),
    );

    expect(results).toMatchObject({
      totals: { 'cafe-a': 0, 'cafe-b': 0 },
      totalVotes: 0,
      winnerId: null,
    });
  });
});

describe('applyOptimisticVote', () => {
  const openDetails: PollDetails = {
    poll,
    results: {
      pollId: poll.id,
      totals: { 'cafe-a': 1, 'cafe-b': 0 },
      totalVotes: 1,
      winnerId: null,
      isClosed: false,
    },
  };

  it('counts a first-time vote as an additional vote', () => {
    const next = applyOptimisticVote(openDetails, null, 'cafe-b');

    expect(next.results).toMatchObject({
      totals: { 'cafe-a': 1, 'cafe-b': 1 },
      totalVotes: 2,
    });
  });

  it('moves a vote between options without changing the total count', () => {
    const next = applyOptimisticVote(openDetails, 'cafe-a', 'cafe-b');

    expect(next.results).toMatchObject({
      totals: { 'cafe-a': 0, 'cafe-b': 1 },
      totalVotes: 1,
    });
  });

  it('is a no-op when voting for the same option again', () => {
    expect(applyOptimisticVote(openDetails, 'cafe-a', 'cafe-a')).toBe(openDetails);
  });

  it('is a no-op once the poll is closed', () => {
    const closedDetails: PollDetails = {
      ...openDetails,
      results: { ...openDetails.results, isClosed: true },
    };

    expect(applyOptimisticVote(closedDetails, null, 'cafe-b')).toBe(closedDetails);
  });

  it('is a no-op for an option that does not belong to the poll', () => {
    expect(applyOptimisticVote(openDetails, null, 'cafe-z')).toBe(openDetails);
  });
});

describe('formatTimeRemaining', () => {
  const now = new Date('2026-12-03T10:00:00Z');

  it('reports days and hours when more than a day remains', () => {
    expect(formatTimeRemaining('2026-12-05T13:00:00Z', now)).toBe('2d 03h left');
  });

  it('reports hours and minutes when less than a day remains', () => {
    expect(formatTimeRemaining('2026-12-03T12:30:00Z', now)).toBe('2h 30m left');
  });

  it('reports minutes and seconds when less than an hour remains', () => {
    expect(formatTimeRemaining('2026-12-03T10:05:30Z', now)).toBe('5m 30s left');
  });

  it('reports seconds when less than a minute remains', () => {
    expect(formatTimeRemaining('2026-12-03T10:00:30Z', now)).toBe('30s left');
  });

  it('reports the poll as closed once the deadline has passed', () => {
    expect(formatTimeRemaining('2026-12-03T09:59:59Z', now)).toBe('Voting closed');
    expect(formatTimeRemaining('2026-12-03T10:00:00Z', now)).toBe('Voting closed');
  });
});
