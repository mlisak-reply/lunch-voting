import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <section class="not-found">
      <p class="eyebrow">404</p>
      <h1>We couldn't find that page</h1>
      <p>It may have moved, or the link may be incorrect.</p>
      <a class="button" routerLink="/">Back to polls</a>
    </section>
  `,
  styles: `
    .not-found {
      align-items: center;
      display: flex;
      flex-direction: column;
      margin: 5rem auto;
      max-width: 34rem;
      text-align: center;
    }

    .eyebrow {
      color: var(--color-primary);
      font-weight: 800;
      letter-spacing: 0.1em;
    }

    p:not(.eyebrow) {
      color: var(--color-muted);
      margin-bottom: 1.5rem;
    }
  `,
})
export class NotFoundPage {}
