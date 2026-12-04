import { describe, expect, it } from 'vitest';
import { InMemoryPollStore } from '../../lib/store';

describe('InMemoryPollStore', () => {
  it('creates polls with generated ids for the poll and each option', async () => {
    const store = new InMemoryPollStore();
    const poll = await store.createPoll({
      title: 'Team lunch',
      options: [{ name: 'Cafe A' }, { name: 'Cafe B' }],
      deadline: '2026-12-04T12:00:00Z',
      createdBy: 'Ada Lovelace',
      createdAt: '2026-12-03T10:00:00Z',
    });

    expect(poll.id).toBeTruthy();
    expect(new Set(poll.options.map(({ id }) => id)).size).toBe(2);
    expect(await store.getPoll(poll.id)).toEqual(poll);
  });

  it('makes repeated votes idempotent and allows changing a vote', async () => {
    const store = new InMemoryPollStore();
    const poll = await store.createPoll({
      title: 'Team lunch',
      options: [{ name: 'Cafe A' }, { name: 'Cafe B' }],
      deadline: '2026-12-04T12:00:00Z',
      createdBy: 'Ada Lovelace',
      createdAt: '2026-12-03T10:00:00Z',
    });
    const firstOption = poll.options[0];
    const secondOption = poll.options[1];

    if (!firstOption || !secondOption) {
      throw new Error('Poll options were not created.');
    }

    const firstVote = await store.upsertVote(poll.id, 'Ada Lovelace', firstOption.id);
    const repeatedVote = await store.upsertVote(poll.id, 'Ada Lovelace', firstOption.id);
    const changedVote = await store.upsertVote(poll.id, 'Ada Lovelace', secondOption.id);

    expect(repeatedVote).toBe(firstVote);
    expect(changedVote.optionId).toBe(secondOption.id);
    expect(await store.getVotes(poll.id)).toEqual([changedVote]);
  });

  it('lists polls newest first', async () => {
    const store = new InMemoryPollStore();
    const older = await store.createPoll({
      title: 'Older poll',
      options: [{ name: 'Cafe A' }, { name: 'Cafe B' }],
      deadline: '2026-12-04T12:00:00Z',
      createdBy: 'Ada Lovelace',
      createdAt: '2026-12-01T10:00:00Z',
    });
    const newer = await store.createPoll({
      title: 'Newer poll',
      options: [{ name: 'Cafe A' }, { name: 'Cafe B' }],
      deadline: '2026-12-05T12:00:00Z',
      createdBy: 'Grace Hopper',
      createdAt: '2026-12-02T10:00:00Z',
    });

    expect(await store.listPolls()).toEqual([newer, older]);
  });
});
