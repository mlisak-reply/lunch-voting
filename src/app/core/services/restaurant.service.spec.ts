import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { RestaurantService } from './restaurant.service';

describe('RestaurantService', () => {
  function createService(): RestaurantService {
    TestBed.configureTestingModule({});
    return TestBed.inject(RestaurantService);
  }

  it('lists the full static catalog', () => {
    const service = createService();

    expect(service.list().length).toBeGreaterThan(0);
  });

  it('finds a restaurant by slug', () => {
    const service = createService();
    const [first] = service.list();

    expect(service.getBySlug(first.slug)).toEqual(first);
  });

  it('returns undefined for an unknown slug', () => {
    const service = createService();

    expect(service.getBySlug('does-not-exist')).toBeUndefined();
  });

  it('returns the full catalog when the search query is blank', async () => {
    const service = createService();

    const results = await firstValueFrom(service.search('  '));

    expect(results).toEqual(service.list());
  });

  it('filters restaurants by name, cuisine, or tag (case-insensitive)', async () => {
    const service = createService();
    const target = service.list().find((restaurant) => restaurant.cuisine === 'Italian');

    const results = await firstValueFrom(service.search('italian'));

    expect(results).toContainEqual(target);
    expect(results.every((restaurant) => restaurant.cuisine === 'Italian')).toBe(true);
  });

  it('returns no results for a query that matches nothing', async () => {
    const service = createService();

    const results = await firstValueFrom(service.search('no-such-restaurant-xyz'));

    expect(results).toEqual([]);
  });
});
