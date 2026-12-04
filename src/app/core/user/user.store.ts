import {
  afterNextRender,
  effect,
  inject,
  Injectable,
  Injector,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { userNameSchema } from '../../../../lib/schemas';

const STORAGE_KEY = 'lunch-voting:user-name';

@Injectable({ providedIn: 'root' })
export class UserStore {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly injector = inject(Injector);
  readonly name = signal<string | null>(null);

  constructor() {
    if (this.isBrowser) {
      afterNextRender(
        () => {
          const savedName = userNameSchema.safeParse(localStorage.getItem(STORAGE_KEY));

          if (savedName.success) {
            this.name.set(savedName.data);
          }

          effect(
            () => {
              const name = this.name();

              if (name) {
                localStorage.setItem(STORAGE_KEY, name);
              } else {
                localStorage.removeItem(STORAGE_KEY);
              }
            },
            { injector: this.injector },
          );
        },
        { injector: this.injector },
      );
    }
  }

  setName(value: string): string | null {
    const parsed = userNameSchema.safeParse(value);

    if (!parsed.success) {
      return parsed.error.issues[0]?.message ?? 'Enter a valid name.';
    }

    this.name.set(parsed.data);
    return null;
  }
}
