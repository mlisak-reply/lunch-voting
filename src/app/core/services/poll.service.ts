import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { from, map, switchMap, throwError, type Observable } from 'rxjs';
import { z } from 'zod';
import {
  createPollSchema,
  pollDetailsSchema,
  pollSchema,
  type CreatePollInput,
  type Poll,
  type PollDetails,
  type VoteInput,
} from '../../../../lib/schemas';
import { calculatePollResults } from '../../../../lib/voting';

@Injectable({ providedIn: 'root' })
export class PollService {
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  listPolls(): Observable<Poll[]> {
    const polls = this.isBrowser
      ? this.http.get<unknown>('/api/polls')
      : from(this.loadServerStore().then((store) => store.listPolls()));

    return polls.pipe(map((response) => z.array(pollSchema).parse(response)));
  }

  createPoll(input: CreatePollInput): Observable<Poll> {
    const validatedInput = createPollSchema.parse(input);

    return this.http
      .post<unknown>('/api/polls', validatedInput)
      .pipe(map((response) => pollSchema.parse(response)));
  }

  getPoll(pollId: string): Observable<PollDetails> {
    if (!this.isBrowser) {
      return from(this.loadServerStore()).pipe(
        switchMap((store) =>
          from(store.getPoll(pollId)).pipe(
            switchMap((poll) => {
              if (!poll) {
                return throwError(
                  () =>
                    new HttpErrorResponse({
                      status: 404,
                      statusText: 'Not Found',
                      error: { type: 'about:blank', title: 'Poll not found.', status: 404 },
                    }),
                );
              }

              return from(store.getVotes(pollId)).pipe(
                map((votes) =>
                  pollDetailsSchema.parse({ poll, results: calculatePollResults(poll, votes) }),
                ),
              );
            }),
          ),
        ),
      );
    }

    return this.http
      .get<unknown>(`/api/polls/${encodeURIComponent(pollId)}`)
      .pipe(map((response) => pollDetailsSchema.parse(response)));
  }

  /**
   * Lazily imports the server-only poll store (which pulls in `@upstash/redis`). Dynamic import
   * keeps it out of the browser's initial bundle, since this code path never runs client-side.
   */
  private loadServerStore() {
    return import('../../../../lib/store').then(({ pollStore }) => pollStore);
  }

  vote(pollId: string, voter: string, input: VoteInput): Observable<PollDetails> {
    return this.http
      .put<unknown>(
        `/api/polls/${encodeURIComponent(pollId)}/votes/${encodeURIComponent(voter)}`,
        input,
      )
      .pipe(map((response) => pollDetailsSchema.parse(response)));
  }
}
