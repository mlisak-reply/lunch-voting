import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Vote&Dine - Polls',
    loadComponent: () =>
      import('./features/polls/poll-list/poll-list').then((module) => module.PollListPage),
  },
  {
    path: 'polls/new',
    title: 'Create a lunch poll - Vote&Dine',
    loadComponent: () =>
      import('./features/polls/poll-create/poll-create').then((module) => module.PollCreatePage),
  },
  {
    path: 'polls/:id',
    title: 'Lunch poll - Vote&Dine',
    loadComponent: () =>
      import('./features/polls/poll-detail/poll-detail').then((module) => module.PollDetailPage),
  },
  {
    path: 'restaurants',
    title: 'Restaurants - Vote&Dine',
    loadComponent: () =>
      import('./features/restaurants/restaurant-list/restaurant-list').then(
        (module) => module.RestaurantListPage,
      ),
  },
  {
    path: 'restaurants/:slug',
    title: 'Restaurant - Vote&Dine',
    loadComponent: () =>
      import('./features/restaurants/restaurant-detail/restaurant-detail').then(
        (module) => module.RestaurantDetailPage,
      ),
  },
  {
    path: '**',
    title: 'Page not found - Vote&Dine',
    loadComponent: () =>
      import('./features/polls/not-found/not-found').then((module) => module.NotFoundPage),
  },
];
