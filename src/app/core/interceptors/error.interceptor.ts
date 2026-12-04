import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ErrorService } from '../services/error.service';

/**
 * Normalizes every failed HTTP response into a typed `AppError` before it reaches subscribers,
 * so components can rely on `ErrorService.message()` without re-parsing `HttpErrorResponse`.
 */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const errorService = inject(ErrorService);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        return throwError(() => errorService.toAppError(error));
      }

      return throwError(() => error);
    }),
  );
};
