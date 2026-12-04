import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { problemDetailSchema } from '../../../../lib/schemas';
import { AppError, NotFoundError, PollClosedError, ValidationError } from '../errors/app-errors';

/**
 * Turns failed HTTP responses into typed `AppError`s and friendly, displayable messages, so
 * components don't each re-parse `application/problem+json` bodies or `HttpErrorResponse`.
 */
@Injectable({ providedIn: 'root' })
export class ErrorService {
  /** Classifies a failed HTTP response into a typed `AppError` with a user-facing message. */
  toAppError(response: HttpErrorResponse): AppError {
    const problem = problemDetailSchema.safeParse(response.error);
    const title = problem.success
      ? problem.data.title
      : `The request failed with status ${response.status}.`;

    if (!problem.success) {
      console.error('API returned an invalid problem response.', { status: response.status });
    }

    switch (response.status) {
      case 400:
        return new ValidationError(title, problem.success ? (problem.data.errors ?? []) : []);
      case 404:
        return new NotFoundError(title);
      case 409:
        return new PollClosedError(title);
      default:
        return new AppError(title);
    }
  }

  /** Returns a friendly message for any error a component might catch, for display to the user. */
  message(error: unknown): string {
    if (error instanceof AppError) {
      return error.message;
    }

    if (error instanceof HttpErrorResponse) {
      return this.toAppError(error).message;
    }

    console.error('Unexpected error.', error);
    return 'An unexpected error occurred. Please try again.';
  }
}
