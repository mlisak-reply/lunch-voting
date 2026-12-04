import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs';
import { RestaurantService } from '../../../core/services/restaurant.service';
import { PriceLevelPipe } from '../../../shared/pipes/price-level.pipe';

/** Debounce window for the search input, so filtering doesn't run on every keystroke. */
const SEARCH_DEBOUNCE_MS = 250;

@Component({
  selector: 'app-restaurant-list',
  imports: [ReactiveFormsModule, RouterLink, PriceLevelPipe],
  templateUrl: './restaurant-list.html',
  styleUrl: './restaurant-list.scss',
})
export class RestaurantListPage {
  private readonly restaurantService = inject(RestaurantService);
  readonly searchControl = new FormControl('', { nonNullable: true });
  /**
   * `initialValue` renders the full catalog synchronously (no SSR delay); the debounced,
   * switchMap'd pipeline only kicks in once the user types.
   */
  readonly restaurants = toSignal(
    this.searchControl.valueChanges.pipe(
      debounceTime(SEARCH_DEBOUNCE_MS),
      distinctUntilChanged(),
      switchMap((query) => this.restaurantService.search(query)),
    ),
    { initialValue: this.restaurantService.list() },
  );
}
