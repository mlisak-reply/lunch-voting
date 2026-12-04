import { createCustomElement } from '@angular/elements';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { CountdownTimerElement } from './app/web-components/countdown-timer';

bootstrapApplication(App, appConfig)
  .then((appRef) => {
    // Registered here (the browser-only entry point) rather than in app.config, because
    // `customElements` does not exist during SSR.
    if (!customElements.get('countdown-timer')) {
      customElements.define(
        'countdown-timer',
        createCustomElement(CountdownTimerElement, { injector: appRef.injector }),
      );
    }
  })
  .catch((err) => console.error(err));
