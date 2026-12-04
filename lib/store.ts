import { Redis } from '@upstash/redis';
import type { Poll, Vote } from './schemas';

type CreatePollData = Omit<Poll, 'id' | 'options'> & {
  options: Omit<Poll['options'][number], 'id'>[];
};

/**
 * Persists polls and votes. Implemented by `InMemoryPollStore` (local dev, data resets on
 * restart) and `RedisPollStore` (Upstash, durable across serverless invocations).
 */
export interface PollStore {
  listPolls(): Promise<Poll[]>;
  getPoll(pollId: string): Promise<Poll | undefined>;
  createPoll(input: CreatePollData): Promise<Poll>;
  getVotes(pollId: string): Promise<Vote[]>;
  upsertVote(pollId: string, voter: string, optionId: string): Promise<Vote>;
}

export class InMemoryPollStore implements PollStore {
  private readonly polls = new Map<string, Poll>();
  private readonly votes = new Map<string, Map<string, Vote>>();

  async listPolls(): Promise<Poll[]> {
    return [...this.polls.values()].sort(
      (left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt),
    );
  }

  async getPoll(pollId: string): Promise<Poll | undefined> {
    return this.polls.get(pollId);
  }

  async createPoll(input: CreatePollData): Promise<Poll> {
    const poll: Poll = {
      ...input,
      id: globalThis.crypto.randomUUID(),
      options: input.options.map((option) => ({ ...option, id: globalThis.crypto.randomUUID() })),
    };

    this.polls.set(poll.id, poll);
    this.votes.set(poll.id, new Map());

    return poll;
  }

  async getVotes(pollId: string): Promise<Vote[]> {
    return [...(this.votes.get(pollId)?.values() ?? [])];
  }

  async upsertVote(pollId: string, voter: string, optionId: string): Promise<Vote> {
    const pollVotes = this.votes.get(pollId);

    if (!pollVotes) {
      throw new Error(`Cannot vote on unknown poll "${pollId}".`);
    }

    const existingVote = pollVotes.get(voter);

    if (existingVote?.optionId === optionId) {
      return existingVote;
    }

    const vote: Vote = {
      pollId,
      voter,
      optionId,
      votedAt: new Date().toISOString(),
    };

    pollVotes.set(voter, vote);

    return vote;
  }
}

const POLL_INDEX_KEY = 'lunch-voting:polls';
const pollKey = (pollId: string) => `lunch-voting:poll:${pollId}`;
const votesKey = (pollId: string) => `lunch-voting:votes:${pollId}`;

/** Durable poll store backed by Upstash Redis's REST API, so it also works from serverless functions. */
export class RedisPollStore implements PollStore {
  constructor(private readonly redis: Redis) {}

  async listPolls(): Promise<Poll[]> {
    const ids = await this.redis.zrange<string[]>(POLL_INDEX_KEY, 0, -1, { rev: true });

    if (ids.length === 0) {
      return [];
    }

    const polls = await Promise.all(ids.map((id) => this.getPoll(id)));
    return polls.filter((poll): poll is Poll => poll !== undefined);
  }

  async getPoll(pollId: string): Promise<Poll | undefined> {
    const poll = await this.redis.get<Poll>(pollKey(pollId));
    return poll ?? undefined;
  }

  async createPoll(input: CreatePollData): Promise<Poll> {
    const poll: Poll = {
      ...input,
      id: globalThis.crypto.randomUUID(),
      options: input.options.map((option) => ({ ...option, id: globalThis.crypto.randomUUID() })),
    };

    await this.redis.set(pollKey(poll.id), poll);
    await this.redis.zadd(POLL_INDEX_KEY, { score: Date.parse(poll.createdAt), member: poll.id });

    return poll;
  }

  async getVotes(pollId: string): Promise<Vote[]> {
    const votes = await this.redis.hgetall<Record<string, Vote>>(votesKey(pollId));
    return votes ? Object.values(votes) : [];
  }

  async upsertVote(pollId: string, voter: string, optionId: string): Promise<Vote> {
    const key = votesKey(pollId);
    const existingVote = await this.redis.hget<Vote>(key, voter);

    if (existingVote?.optionId === optionId) {
      return existingVote;
    }

    const vote: Vote = {
      pollId,
      voter,
      optionId,
      votedAt: new Date().toISOString(),
    };

    await this.redis.hset(key, { [voter]: vote });

    return vote;
  }
}

function createPollStore(): PollStore {
  const url = process.env['UPSTASH_REDIS_REST_URL'];
  const token = process.env['UPSTASH_REDIS_REST_TOKEN'];

  if (url && token) {
    return new RedisPollStore(new Redis({ url, token }));
  }

  console.warn(
    'UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are not set; using an in-memory poll ' +
      'store. Polls and votes will be lost whenever the server restarts.',
  );
  return new InMemoryPollStore();
}

const globalStore = globalThis as typeof globalThis & {
  __lunchVotingPollStore?: PollStore;
};

/**
 * Exported as a lazily-initialized proxy rather than a plain singleton: merely importing this
 * module (e.g. when Angular's build loads `server.ts` to discover prerender routes) must not
 * attempt to connect to Redis. The real store is only constructed the first time one of its
 * methods is actually called, i.e. when a request is handled at runtime.
 */
export const pollStore: PollStore = new Proxy({} as PollStore, {
  get(_target, property, receiver) {
    const store = (globalStore.__lunchVotingPollStore ??= createPollStore());
    const value = Reflect.get(store, property, receiver);
    return typeof value === 'function' ? value.bind(store) : value;
  },
});
