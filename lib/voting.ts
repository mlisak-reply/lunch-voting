import type { Poll, PollDetails, PollResults, Vote } from './schemas';

export function isPollClosed(poll: Poll, now: Date = new Date()): boolean {
  const deadline = Date.parse(poll.deadline);

  if (Number.isNaN(deadline)) {
    throw new TypeError('Poll deadline must be a valid date-time.');
  }

  return now.getTime() >= deadline;
}

export function calculatePollResults(
  poll: Poll,
  votes: readonly Vote[],
  now: Date = new Date(),
): PollResults {
  const totals = Object.fromEntries(poll.options.map(({ id }) => [id, 0])) as Record<
    string,
    number
  >;
  const firstVoteAt = new Map<string, number>();

  for (const vote of votes) {
    if (vote.pollId !== poll.id || !Object.hasOwn(totals, vote.optionId)) {
      continue;
    }

    const votedAt = Date.parse(vote.votedAt);

    if (Number.isNaN(votedAt)) {
      throw new TypeError('Vote timestamp must be a valid date-time.');
    }

    totals[vote.optionId] += 1;
    const firstVote = firstVoteAt.get(vote.optionId);

    if (firstVote === undefined || votedAt < firstVote) {
      firstVoteAt.set(vote.optionId, votedAt);
    }
  }

  const totalVotes = Object.values(totals).reduce((total, count) => total + count, 0);
  const isClosed = isPollClosed(poll, now);

  if (!isClosed || totalVotes === 0) {
    return { pollId: poll.id, totals, totalVotes, winnerId: null, isClosed };
  }

  const highestCount = Math.max(...Object.values(totals));
  const leaders = poll.options.filter(({ id }) => totals[id] === highestCount);
  const winner = leaders.reduce((earliest, candidate) => {
    const earliestVoteAt = firstVoteAt.get(earliest.id);
    const candidateVoteAt = firstVoteAt.get(candidate.id);

    if (earliestVoteAt === undefined || candidateVoteAt === undefined) {
      throw new Error('A leading option must have at least one valid vote.');
    }

    return candidateVoteAt < earliestVoteAt ? candidate : earliest;
  });

  return { pollId: poll.id, totals, totalVotes, winnerId: winner.id, isClosed };
}

/**
 * Returns a copy of `details` with the vote change applied to its totals, so the UI can show
 * an immediate result while the real request is in flight. `previousOptionId` is the option this
 * voter is known (in this session) to have already voted for, or `null` if this is their first vote.
 */
export function applyOptimisticVote(
  details: PollDetails,
  previousOptionId: string | null,
  nextOptionId: string,
): PollDetails {
  if (
    details.results.isClosed ||
    previousOptionId === nextOptionId ||
    !Object.hasOwn(details.results.totals, nextOptionId)
  ) {
    return details;
  }

  const totals = { ...details.results.totals };

  if (previousOptionId && Object.hasOwn(totals, previousOptionId)) {
    totals[previousOptionId] = Math.max(0, totals[previousOptionId] - 1);
  }

  totals[nextOptionId] += 1;

  const totalVotes = previousOptionId ? details.results.totalVotes : details.results.totalVotes + 1;

  return { ...details, results: { ...details.results, totals, totalVotes } };
}

/**
 * Formats the time left until `deadline` as a short, human-readable string (e.g. "2d 05h left").
 * Returns "Voting closed" once the deadline has passed.
 */
export function formatTimeRemaining(deadline: string, now: Date = new Date()): string {
  const deadlineTime = Date.parse(deadline);

  if (Number.isNaN(deadlineTime)) {
    throw new TypeError('Poll deadline must be a valid date-time.');
  }

  const remainingMs = deadlineTime - now.getTime();

  if (remainingMs <= 0) {
    return 'Voting closed';
  }

  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');

  if (days > 0) {
    return `${days}d ${pad(hours)}h left`;
  }

  if (hours > 0) {
    return `${hours}h ${pad(minutes)}m left`;
  }

  if (minutes > 0) {
    return `${minutes}m ${pad(seconds)}s left`;
  }

  return `${seconds}s left`;
}
