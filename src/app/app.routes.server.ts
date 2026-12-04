import { inject } from '@angular/core';
import { RenderMode, ServerRoute } from '@angular/ssr';
import { RestaurantService } from './core/services/restaurant.service';

export const serverRoutes: ServerRoute[] = [
  {
    path: 'polls/new',
    renderMode: RenderMode.Client,
  },
  {
    path: 'polls/:id',
    renderMode: RenderMode.Server,
  },
  {
    path: 'restaurants/:slug',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: () =>
      Promise.resolve(
        inject(RestaurantService)
          .list()
          .map((restaurant) => ({ slug: restaurant.slug })),
      ),
  },
  {
    path: '**',
    renderMode: RenderMode.Server,
  },
];
