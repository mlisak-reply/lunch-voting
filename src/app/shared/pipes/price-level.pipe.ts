import { Pipe, type PipeTransform } from '@angular/core';

/** Renders a 1–3 price level as repeated `$` signs (e.g. 2 -> "$$"). Pure, so it is cheap to re-run. */
@Pipe({ name: 'priceLevel' })
export class PriceLevelPipe implements PipeTransform {
  transform(priceLevel: 1 | 2 | 3): string {
    return '$'.repeat(priceLevel);
  }
}
