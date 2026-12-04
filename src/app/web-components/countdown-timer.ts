import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  type OnChanges,
  type OnDestroy,
  Output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { formatTimeRemaining } from '../../../lib/voting';

/**
 * A framework-agnostic `<countdown-timer>` custom element (see `main.ts`, where it is registered
 * with `createCustomElement`). It takes a `deadline` attribute (ISO date-time string) and an
 * optional `label` attribute, and emits a plain `expired` `CustomEvent` once the deadline passes,
 * so any host page - Angular or not - can listen with `addEventListener('expired', ...)`.
 *
 * `ViewEncapsulation.ShadowDom` keeps its markup and styles isolated from the host page, while
 * still picking up the app's theme through CSS custom properties, which cross the shadow
 * boundary by inheritance. The tick loop uses `requestAnimationFrame` rather than `setInterval`
 * so it pauses automatically in background tabs, throttling its own work to roughly twice a
 * second instead of recomputing on every frame.
 */
@Component({
  selector: 'countdown-timer',
  template: `<span class="countdown" role="status">{{ label }} {{ display() }}</span>`,
  styles: [
    `
      :host {
        display: inline-block;
        font: inherit;
      }

      .countdown {
        color: var(--color-primary, #6d28d9);
        font-weight: 700;
      }
    `,
  ],
  encapsulation: ViewEncapsulation.ShadowDom,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountdownTimerElement implements OnChanges, OnDestroy {
  @Input() deadline = '';
  @Input() label = 'Time left:';
  @Output() readonly expired = new EventEmitter<void>();

  readonly display = signal('');

  private deadlineMs = NaN;
  private hasEmittedExpired = false;
  private frameId: number | null = null;
  private lastTickAt = 0;

  ngOnChanges(): void {
    this.deadlineMs = Date.parse(this.deadline);
    this.hasEmittedExpired = false;
    this.tick();

    if (this.frameId === null) {
      this.scheduleNextTick();
    }
  }

  ngOnDestroy(): void {
    if (this.frameId !== null) {
      cancelAnimationFrame(this.frameId);
    }
  }

  private scheduleNextTick(): void {
    this.frameId = requestAnimationFrame((now) => {
      if (now - this.lastTickAt >= 500) {
        this.lastTickAt = now;
        this.tick();
      }

      this.scheduleNextTick();
    });
  }

  private tick(): void {
    if (Number.isNaN(this.deadlineMs)) {
      this.display.set('');
      return;
    }

    this.display.set(formatTimeRemaining(new Date(this.deadlineMs).toISOString()));

    if (this.deadlineMs <= Date.now() && !this.hasEmittedExpired) {
      this.hasEmittedExpired = true;
      this.expired.emit();
    }
  }
}
