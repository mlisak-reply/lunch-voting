import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';
import {
  createPollSchema,
  pollDetailsSchema,
  problemDetailSchema,
  userNameSchema,
  voteInputSchema,
  type Poll,
  type ProblemDetail,
  type Vote,
} from '../lib/schemas';
import { calculatePollResults, isPollClosed } from '../lib/voting';
import { pollStore } from '../lib/store';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
// Vercel's edge proxy sits in front of every request and sets X-Forwarded-* headers
// (for the real client IP/host/proto). Without trusting them, @angular/ssr silently
// falls back to serving the CSR shell instead of throwing, which is hard to notice.
const angularApp = new AngularNodeAppEngine({ trustProxyHeaders: true });

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

app.use(express.json());

function sendProblem(
  response: express.Response,
  status: ProblemDetail['status'],
  title: string,
  errors?: ProblemDetail['errors'],
): void {
  const problem = problemDetailSchema.parse({
    type: 'about:blank',
    title,
    status,
    ...(errors ? { errors } : {}),
  });

  response.status(status).type('application/problem+json').json(problem);
}

function validationErrors(
  issues: { path: PropertyKey[]; message: string }[],
): NonNullable<ProblemDetail['errors']> {
  return issues.map(({ path, message }) => ({
    pointer:
      path.length === 0
        ? ''
        : `/${path.map((part) => String(part).replace(/~/g, '~0').replace(/\//g, '~1')).join('/')}`,
    detail: message,
  }));
}

function getPollDetails(poll: Poll, votes: Vote[]) {
  return pollDetailsSchema.parse({
    poll,
    results: calculatePollResults(poll, votes),
  });
}

app.get('/api/polls', async (_request, response) => {
  response.json(await pollStore.listPolls());
});

app.post('/api/polls', async (request, response) => {
  const body: unknown = request.body;
  const parsed = createPollSchema.safeParse(body);

  if (!parsed.success) {
    sendProblem(response, 400, 'Poll validation failed.', validationErrors(parsed.error.issues));
    return;
  }

  const poll = await pollStore.createPoll({
    title: parsed.data.title,
    options: parsed.data.options,
    deadline: parsed.data.deadline,
    createdBy: parsed.data.createdBy,
    createdAt: new Date().toISOString(),
  });

  response.status(201).location(`/api/polls/${poll.id}`).json(poll);
});

app.get('/api/polls/:id', async (request, response) => {
  const poll = await pollStore.getPoll(request.params['id']);

  if (!poll) {
    sendProblem(response, 404, 'Poll not found.');
    return;
  }

  response.json(getPollDetails(poll, await pollStore.getVotes(poll.id)));
});

app.put('/api/polls/:id/votes/:voter', async (request, response) => {
  const voter = userNameSchema.safeParse(request.params['voter']);

  if (!voter.success) {
    sendProblem(response, 400, 'Voter name is invalid.', [
      { pointer: '/voter', detail: voter.error.issues[0]?.message ?? 'Invalid voter name.' },
    ]);
    return;
  }

  const poll = await pollStore.getPoll(request.params['id']);

  if (!poll) {
    sendProblem(response, 404, 'Poll not found.');
    return;
  }

  const body: unknown = request.body;
  const parsed = voteInputSchema.safeParse(body);

  if (!parsed.success) {
    sendProblem(response, 400, 'Vote validation failed.', validationErrors(parsed.error.issues));
    return;
  }

  if (!poll.options.some(({ id }) => id === parsed.data.optionId)) {
    sendProblem(response, 404, 'Poll option not found.');
    return;
  }

  if (isPollClosed(poll)) {
    sendProblem(response, 409, 'This poll is closed.');
    return;
  }

  await pollStore.upsertVote(poll.id, voter.data, parsed.data.optionId);
  response.json(getPollDetails(poll, await pollStore.getVotes(poll.id)));
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

app.use(
  (
    error: unknown,
    request: express.Request,
    response: express.Response,
    next: express.NextFunction,
  ) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    if (error instanceof SyntaxError && 'body' in error) {
      sendProblem(response, 400, 'Request body contains invalid JSON.');
      return;
    }

    console.error('Unhandled request error', { path: request.path, error });
    sendProblem(response, 500, 'An unexpected error occurred.');
  },
);

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
