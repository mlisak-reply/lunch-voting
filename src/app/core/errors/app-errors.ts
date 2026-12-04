/** Base class for errors the app shows to the user as a friendly message. */
export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** The server rejected the request body or parameters (HTTP 400). */
export class ValidationError extends AppError {
  constructor(
    message: string,
    readonly fieldErrors: readonly { pointer: string; detail: string }[] = [],
  ) {
    super(message);
  }
}

/** The requested poll, option, or other resource does not exist (HTTP 404). */
export class NotFoundError extends AppError {
  constructor(message = 'The requested resource was not found.') {
    super(message);
  }
}

/** The poll's voting deadline has already passed (HTTP 409). */
export class PollClosedError extends AppError {
  constructor(message = 'This poll is closed.') {
    super(message);
  }
}
