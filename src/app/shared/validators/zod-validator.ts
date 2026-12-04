import type { ValidationErrors, ValidatorFn } from '@angular/forms';
import type { ZodTypeAny } from 'zod';

export function zodValidator(schema: ZodTypeAny): ValidatorFn {
  return (control): ValidationErrors | null => {
    const value: unknown = control.value;
    const result = schema.safeParse(value);

    return result.success
      ? null
      : { zod: result.error.issues[0]?.message ?? 'This value is invalid.' };
  };
}
