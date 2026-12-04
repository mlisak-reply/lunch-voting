import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { RestaurantService } from '../../../core/services/restaurant.service';
import { PriceLevelPipe } from '../../../shared/pipes/price-level.pipe';

@Component({
  selector: 'app-restaurant-detail',
  imports: [RouterLink, PriceLevelPipe],
  templateUrl: './restaurant-detail.html',
  styleUrl: './restaurant-detail.scss',
})
export class RestaurantDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly restaurantService = inject(RestaurantService);
  private readonly slug = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('slug') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('slug') ?? '' },
  );
  readonly restaurant = computed(() => this.restaurantService.getBySlug(this.slug()));
}
