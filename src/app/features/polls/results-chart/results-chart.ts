import { Component, input } from '@angular/core';
import type { Poll, PollResults } from '../../../../../lib/schemas';

/**
 * Renders the vote-tally bar chart for a poll. Kept as a separate component so `poll-detail`
 * can load it lazily via `@defer`, trimming it out of the poll page's initial bundle.
 */
@Component({
  selector: 'app-results-chart',
  templateUrl: './results-chart.html',
  styleUrl: './results-chart.scss',
})
export class ResultsChartComponent {
  readonly options = input.required<Poll['options']>();
  readonly results = input.required<PollResults>();
}
