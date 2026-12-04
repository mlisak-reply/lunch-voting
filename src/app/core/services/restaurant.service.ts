import { Injectable } from '@angular/core';
import { of, type Observable } from 'rxjs';
import restaurantsData from '../../../data/restaurants.json';
import { restaurantSchema, type Restaurant } from '../../../../lib/schemas';

/**
 * Serves the static restaurant catalog bundled with the app (`src/data/restaurants.json`).
 * `search` returns an Observable (rather than a plain array) so it can be swapped for a real
 * backend call later without changing how `RestaurantListPage` consumes it.
 */
@Injectable({ providedIn: 'root' })
export class RestaurantService {
  private readonly restaurants: Restaurant[] = restaurantsData.map((restaurant) =>
    restaurantSchema.parse(restaurant),
  );

  list(): Restaurant[] {
    return this.restaurants;
  }

  getBySlug(slug: string): Restaurant | undefined {
    return this.restaurants.find((restaurant) => restaurant.slug === slug);
  }

  search(query: string): Observable<Restaurant[]> {
    const normalized = query.trim().toLowerCase();
    const results = normalized
      ? this.restaurants.filter((restaurant) =>
          [restaurant.name, restaurant.cuisine, ...restaurant.tags].some((value) =>
            value.toLowerCase().includes(normalized),
          ),
        )
      : this.restaurants;

    return of(results);
  }
}
