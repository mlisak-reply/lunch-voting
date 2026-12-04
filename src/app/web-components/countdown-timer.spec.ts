import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CountdownTimerElement } from './countdown-timer';

describe('CountdownTimerElement', () => {
  it('shows the formatted time remaining and does not emit expired for a future deadline', () => {
    const fixture = TestBed.createComponent(CountdownTimerElement);
    const future = new Date(Date.now() + 90_000).toISOString();
    let expired = false;
    fixture.componentInstance.expired.subscribe(() => (expired = true));

    fixture.componentInstance.deadline = future;
    fixture.componentInstance.ngOnChanges();

    expect(fixture.componentInstance.display()).toMatch(/^\d+[smhd]/);
    expect(expired).toBe(false);

    fixture.componentInstance.ngOnDestroy();
  });

  it('shows "Voting closed" and emits expired exactly once for a past deadline', () => {
    const fixture = TestBed.createComponent(CountdownTimerElement);
    const past = new Date(Date.now() - 1000).toISOString();
    let expiredCount = 0;
    fixture.componentInstance.expired.subscribe(() => expiredCount++);

    fixture.componentInstance.deadline = past;
    fixture.componentInstance.ngOnChanges();

    expect(fixture.componentInstance.display()).toBe('Voting closed');
    expect(expiredCount).toBe(1);

    fixture.componentInstance.ngOnDestroy();
  });
});
