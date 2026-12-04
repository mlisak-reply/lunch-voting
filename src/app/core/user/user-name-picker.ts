import { Component, effect, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { userNameSchema } from '../../../../lib/schemas';
import { zodValidator } from '../../shared/validators/zod-validator';
import { UserStore } from './user.store';

@Component({
  selector: 'app-user-name-picker',
  imports: [ReactiveFormsModule],
  templateUrl: './user-name-picker.html',
  styleUrl: './user-name-picker.scss',
})
export class UserNamePickerComponent {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  readonly userStore = inject(UserStore);
  readonly editing = signal(!this.userStore.name());
  readonly form = this.formBuilder.group({
    name: this.formBuilder.control(this.userStore.name() ?? '', {
      validators: [zodValidator(userNameSchema)],
    }),
  });

  constructor() {
    effect(() => {
      const name = this.userStore.name();

      if (name && !this.form.controls.name.dirty) {
        this.form.controls.name.setValue(name);
        this.editing.set(false);
      }
    });
  }

  get nameError(): string | null {
    const control = this.form.controls.name;
    const error: unknown = control.getError('zod');

    return control.invalid && (control.dirty || control.touched) && typeof error === 'string'
      ? error
      : null;
  }

  saveName(): void {
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    const error = this.userStore.setName(this.form.controls.name.value);

    if (error) {
      this.form.controls.name.setErrors({ zod: error });
      return;
    }

    this.editing.set(false);
  }

  changeName(): void {
    this.form.controls.name.setValue(this.userStore.name() ?? '');
    this.editing.set(true);
  }
}
