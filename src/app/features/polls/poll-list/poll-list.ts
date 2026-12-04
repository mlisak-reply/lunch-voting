import { DatePipe, isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  inject,
  makeStateKey,
  OnInit,
  PLATFORM_ID,
  signal,
  TransferState,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import type { Poll } from '../../../../../lib/schemas';
import { ErrorService } from '../../../core/services/error.service';
import { PollService } from '../../../core/services/poll.service';

@Component({
  selector: 'app-poll-list',
  imports: [DatePipe, RouterLink],
  templateUrl: './poll-list.html',
  styleUrl: './poll-list.scss',
})
export class PollListPage implements OnInit {
  private readonly pollService = inject(PollService);
  private readonly errorService = inject(ErrorService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly transferState = inject(TransferState);
  private readonly transferKey = makeStateKey<Poll[]>('lunch-voting.poll-list');
  private readonly hasTransferredPolls =
    this.isBrowser && this.transferState.hasKey(this.transferKey);
  readonly polls = signal<Poll[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    if (this.hasTransferredPolls) {
      this.polls.set(this.transferState.get(this.transferKey, []));
      this.transferState.remove(this.transferKey);
    }
  }

  ngOnInit(): void {
    if (!this.hasTransferredPolls) {
      this.loading.set(true);
    }

    this.pollService
      .listPolls()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (polls) => {
          this.polls.set(polls);
          if (!this.isBrowser) {
            this.transferState.set(this.transferKey, polls);
          }
          this.loading.set(false);
          this.error.set(null);
        },
        error: (error: unknown) => {
          this.error.set(this.errorService.message(error));
          this.loading.set(false);
        },
      });
  }

  isClosed(poll: Poll): boolean {
    return Date.parse(poll.deadline) <= Date.now();
  }
}
