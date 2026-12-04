import { z } from 'zod';

const dateTimeSchema = z.string().datetime({ offset: true });

export const userNameSchema = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters.')
  .max(30, 'Name must be at most 30 characters.')
  .regex(/^[\p{L}]+(?:[ -][\p{L}]+)*$/u, 'Use letters, spaces, and hyphens only.');

export const pollTitleSchema = z
  .string()
  .trim()
  .min(3, 'Title must be at least 3 characters.')
  .max(80);

export const pollOptionNameSchema = z.string().trim().min(1, 'Option name is required.').max(50);

export const pollDeadlineSchema = dateTimeSchema.superRefine((deadline, context) => {
  const deadlineTime = Date.parse(deadline);
  const now = Date.now();
  const maximumDeadline = now + 7 * 24 * 60 * 60 * 1000;

  if (deadlineTime <= now) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Deadline must be in the future.',
    });
  } else if (deadlineTime > maximumDeadline) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Deadline cannot be more than 7 days away.',
    });
  }
});

const pollOptionInputSchema = z.object({
  name: pollOptionNameSchema,
  restaurantSlug: z.string().min(1).optional(),
});

const pollOptionSchema = pollOptionInputSchema.extend({
  id: z.string().min(1),
});

function validateUniqueOptionNames(
  options: readonly { name: string }[],
  context: z.RefinementCtx,
): void {
  const firstIndexByName = new Map<string, number>();

  options.forEach((option, index) => {
    const key = option.name.trim().toLowerCase();

    if (!key) {
      return;
    }

    const firstIndex = firstIndexByName.get(key);

    if (firstIndex !== undefined) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, 'name'],
        message: `Option names must be unique (duplicates option ${firstIndex + 1}).`,
      });
      return;
    }

    firstIndexByName.set(key, index);
  });
}

export const createPollOptionsSchema = z
  .array(pollOptionInputSchema)
  .min(2, 'Add at least 2 options.')
  .max(10, 'A poll can have at most 10 options.')
  .superRefine(validateUniqueOptionNames);

// Validates only array-level concerns (length, uniqueness), not each option's own name
// requiredness/length - that's already enforced by each option's own form control validator.
// Used for the options FormArray so its error doesn't duplicate a per-option "required" message.
export const pollOptionsListSchema = z
  .array(z.object({ name: z.string(), restaurantSlug: z.string().optional() }))
  .min(2, 'Add at least 2 options.')
  .max(10, 'A poll can have at most 10 options.')
  .superRefine(validateUniqueOptionNames);

export const createPollSchema = z.object({
  title: pollTitleSchema,
  options: createPollOptionsSchema,
  deadline: pollDeadlineSchema,
  createdBy: userNameSchema,
});

export const pollSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(3).max(80),
  options: z.array(pollOptionSchema).min(2).max(10),
  deadline: dateTimeSchema,
  createdBy: userNameSchema,
  createdAt: dateTimeSchema,
});

export const voteInputSchema = z.object({
  optionId: z.string().min(1),
});

export const voteSchema = z.object({
  pollId: z.string().min(1),
  voter: userNameSchema,
  optionId: z.string().min(1),
  votedAt: dateTimeSchema,
});

export const pollResultsSchema = z.object({
  pollId: z.string().min(1),
  totals: z.record(z.string(), z.number().int().nonnegative()),
  totalVotes: z.number().int().nonnegative(),
  winnerId: z.string().min(1).nullable(),
  isClosed: z.boolean(),
});

export const pollDetailsSchema = z.object({
  poll: pollSchema,
  results: pollResultsSchema,
});

export const problemDetailSchema = z.object({
  type: z.string().url(),
  title: z.string().min(1),
  status: z.number().int().min(400).max(599),
  errors: z
    .array(
      z.object({
        pointer: z.string(),
        detail: z.string().min(1),
      }),
    )
    .optional(),
});

export const restaurantSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  cuisine: z.string().min(1),
  distanceMin: z.number().nonnegative(),
  priceLevel: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  tags: z.array(z.string()),
  imageUrl: z.string().url().optional(),
});

export type CreatePollInput = z.infer<typeof createPollSchema>;
export type Poll = z.infer<typeof pollSchema>;
export type PollDetails = z.infer<typeof pollDetailsSchema>;
export type PollOption = z.infer<typeof pollOptionSchema>;
export type PollResults = z.infer<typeof pollResultsSchema>;
export type ProblemDetail = z.infer<typeof problemDetailSchema>;
export type Restaurant = z.infer<typeof restaurantSchema>;
export type Vote = z.infer<typeof voteSchema>;
export type VoteInput = z.infer<typeof voteInputSchema>;
