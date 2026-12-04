import { DatePipe, isPlatformBrowser } from '@angular/common';
import {
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  makeStateKey,
  OnInit,
  PLATFORM_ID,
  signal,
  TransferState,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  catchError,
  concat,
  EMPTY,
  filter,
  map,
  type Observable,
  of,
  retry,
  switchMap,
  takeWhile,
  tap,
  timer,
} from 'rxjs';
import type { PollDetails } from '../../../../../lib/schemas';
import { applyOptimisticVote, formatTimeRemaining } from '../../../../../lib/voting';
import { ErrorService } from '../../../core/services/error.service';
import { PollService } from '../../../core/services/poll.service';
import { UserStore } from '../../../core/user/user.store';
import { ResultsChartComponent } from '../results-chart/results-chart';

/** How often the poll page re-fetches results while a poll is open, in milliseconds. */
const LIVE_RESULTS_INTERVAL_MS = 5000;

@Component({
  selector: 'app-poll-detail',
  imports: [DatePipe, RouterLink, ResultsChartComponent],
  templateUrl: './poll-detail.html',
  styleUrl: './poll-detail.scss',
  // `<countdown-timer>` is a native custom element (see `web-components/countdown-timer.ts`
  // and `main.ts`), not an Angular component, so the template compiler needs this schema to
  // allow its unknown tag and `deadline`/`label` attributes.
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PollDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly pollService = inject(PollService);
  private readonly errorService = inject(ErrorService);
  private readonly destroyRef = inject(DestroyRef);
  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly transferState = inject(TransferState);
  private readonly nowMs = toSignal(
    this.isBrowser ? timer(0, 1000).pipe(map(() => Date.now())) : of(Date.now()),
    { initialValue: Date.now() },
  );
  /** The option this voter is known, in this browser session, to have already voted for. */
  private previousOptionId: string | null = null;
  readonly userStore = inject(UserStore);
  readonly details = signal<PollDetails | null>(null);
  readonly selectedOptionId = signal<string | null>(null);
  readonly loading = signal(true);
  readonly voting = signal(false);
  readonly error = signal<string | null>(null);
  readonly timeRemaining = computed(() => {
    const data = this.details();
    return data ? formatTimeRemaining(data.poll.deadline, new Date(this.nowMs())) : '';
  });

  constructor() {
    const pollId = this.route.snapshot.paramMap.get('id');

    if (this.isBrowser && pollId) {
      const transferKey = this.transferKey(pollId);

      if (this.transferState.hasKey(transferKey)) {
        this.details.set(this.transferState.get(transferKey, null));
        this.loading.set(false);
        this.transferState.remove(transferKey);
      }
    }
  }

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        map((params) => params.get('id')),
        filter((id): id is string => id !== null),
        tap((pollId) => {
          if (this.details()?.poll.id !== pollId) {
            this.loading.set(true);
            this.error.set(null);
            this.details.set(null);
            this.selectedOptionId.set(null);
            this.previousOptionId = null;
          }
        }),
        switchMap((pollId) =>
          this.pollDetails$(pollId).pipe(
            catchError((error: unknown) => {
              this.error.set(this.errorService.message(error));
              this.loading.set(false);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((details) => {
        this.details.set(details);
        this.loading.set(false);
        this.error.set(null);
        if (!this.isBrowser) {
          this.transferState.set(this.transferKey(details.poll.id), details);
        }
      });
  }

  /**
   * Called when the `<countdown-timer>` web component's own clock reaches zero. Refreshes the
   * poll immediately instead of waiting for the next 5-second live-results tick, so the closed
   * state and winner appear as soon as the deadline passes.
   */
  onCountdownExpired(): void {
    const pollId = this.details()?.poll.id;

    if (!pollId) {
      return;
    }

    this.pollService
      .getPoll(pollId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((details) => this.details.set(details));
  }

  vote(): void {
    const pollDetails = this.details();
    const voter = this.userStore.name();
    const optionId = this.selectedOptionId();

    if (!pollDetails || !voter || !optionId || pollDetails.results.isClosed) {
      return;
    }

    const previousDetails = pollDetails;
    this.details.set(applyOptimisticVote(pollDetails, this.previousOptionId, optionId));
    this.voting.set(true);
    this.error.set(null);

    this.pollService
      .vote(pollDetails.poll.id, voter, { optionId })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (details) => {
          this.details.set(details);
          this.previousOptionId = optionId;
          this.voting.set(false);
        },
        error: (error: unknown) => {
          this.details.set(previousDetails);
          this.voting.set(false);
          this.error.set(this.errorService.message(error));
        },
      });
  }

  /**
   * Fetches a poll's details and, in the browser, keeps refreshing them every
   * `LIVE_RESULTS_INTERVAL_MS` until the poll closes, so results stay live without a page reload.
   * A failed refresh tick is retried with backoff, then dropped, leaving the last good results
   * on screen rather than clearing them.
   */
  private pollDetails$(pollId: string): Observable<PollDetails> {
    const initial$ = this.pollService.getPoll(pollId);

    if (!this.isBrowser) {
      return initial$;
    }

    return initial$.pipe(
      switchMap((details) =>
        concat(
          of(details),
          timer(LIVE_RESULTS_INTERVAL_MS, LIVE_RESULTS_INTERVAL_MS).pipe(
            switchMap(() =>
              this.pollService.getPoll(pollId).pipe(
                retry({ count: 2, delay: (_error, retryCount) => timer(retryCount * 1000) }),
                catchError((error: unknown) => {
                  console.error('Live results refresh failed.', error);
                  return EMPTY;
                }),
              ),
            ),
          ),
        ),
      ),
      takeWhile((details) => !details.results.isClosed, true),
    );
  }

  private transferKey(pollId: string) {
    return makeStateKey<PollDetails>(`lunch-voting.poll.${pollId}`);
  }
}
