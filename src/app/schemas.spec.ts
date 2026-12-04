import { describe, expect, it } from 'vitest';
import { createPollSchema, userNameSchema } from '../../lib/schemas';

const validPoll = () => ({
  title: '  Team lunch  ',
  options: [{ name: '  Cafe One ' }, { name: 'Cafe Two' }],
  deadline: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  createdBy: 'Ada Lovelace',
});

describe('createPollSchema', () => {
  it('trims valid poll fields', () => {
    const result = createPollSchema.parse(validPoll());

    expect(result.title).toBe('Team lunch');
    expect(result.options[0]?.name).toBe('Cafe One');
  });

  it('rejects duplicate option names regardless of case', () => {
    const result = createPollSchema.safeParse({
      ...validPoll(),
      options: [{ name: 'Cafe One' }, { name: ' cafe one ' }],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some(({ path }) => path.join('.') === 'options.1.name')).toBe(
        true,
      );
    }
  });

  it('rejects deadlines that are past or more than seven days away', () => {
    const past = createPollSchema.safeParse({
      ...validPoll(),
      deadline: new Date(Date.now() - 60_000).toISOString(),
    });
    const tooFar = createPollSchema.safeParse({
      ...validPoll(),
      deadline: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString(),
    });

    expect(past.success).toBe(false);
    expect(tooFar.success).toBe(false);
  });
});

describe('userNameSchema', () => {
  it.each(['Ada Lovelace', 'Zoë Dvořák', 'Anne-Marie'])('accepts %s', (name) => {
    expect(userNameSchema.safeParse(name).success).toBe(true);
  });

  it.each(['A', 'Ada 2', 'Ada!'])('rejects %s', (name) => {
    expect(userNameSchema.safeParse(name).success).toBe(false);
  });
});
