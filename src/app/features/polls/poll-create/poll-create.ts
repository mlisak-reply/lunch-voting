import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import flatpickr from 'flatpickr';
import type { Instance as FlatpickrInstance } from 'flatpickr/dist/types/instance';
import {
  createPollOptionsSchema,
  createPollSchema,
  pollDeadlineSchema,
  pollOptionNameSchema,
  pollTitleSchema,
} from '../../../../../lib/schemas';
import { ErrorService } from '../../../core/services/error.service';
import { PollService } from '../../../core/services/poll.service';
import { UserStore } from '../../../core/user/user.store';
import { zodValidator } from '../../../shared/validators/zod-validator';

type OptionForm = FormGroup<{ name: FormControl<string> }>;

@Component({
  selector: 'app-poll-create',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './poll-create.html',
  styleUrl: './poll-create.scss',
})
export class PollCreatePage implements OnInit, AfterViewInit, OnDestroy {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly pollService = inject(PollService);
  private readonly errorService = inject(ErrorService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly deadlineInput = viewChild<ElementRef<HTMLInputElement>>('deadlineInput');
  private flatpickrInstance?: FlatpickrInstance;
  readonly userStore = inject(UserStore);
  readonly deadlineLocal = signal('');
  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);

  readonly options = new FormArray<OptionForm>([this.createOption(), this.createOption()], {
    validators: [zodValidator(createPollOptionsSchema)],
  });

  readonly form = this.formBuilder.group({
    title: this.formBuilder.control('', { validators: [zodValidator(pollTitleSchema)] }),
    deadline: this.formBuilder.control('', { validators: [zodValidator(pollDeadlineSchema)] }),
    options: this.options,
  });

  ngOnInit(): void {
    if (this.isBrowser) {
      this.updateDeadlineValue(this.formatLocalDateTime(new Date(Date.now() + 2 * 60 * 60 * 1000)));
    }
  }

  ngAfterViewInit(): void {
    const input = this.deadlineInput()?.nativeElement;

    if (!this.isBrowser || !input) {
      return;
    }

    this.flatpickrInstance = flatpickr(input, {
      enableTime: true,
      time_24hr: true,
      allowInput: true,
      dateFormat: 'Y-m-d\\TH:i',
      minDate: 'today',
      maxDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      defaultDate: this.deadlineLocal() || undefined,
      onChange: (_dates, dateStr) => this.updateDeadlineValue(dateStr),
    });
  }

  ngOnDestroy(): void {
    this.flatpickrInstance?.destroy();
  }

  addOption(): void {
    if (this.options.length < 10) {
      this.options.push(this.createOption());
      this.options.markAsDirty();
    }
  }

  removeOption(index: number): void {
    if (this.options.length > 2) {
      this.options.removeAt(index);
      this.options.markAsDirty();
    }
  }

  updateDeadline(event: Event): void {
    const target = event.target;

    if (!(target instanceof HTMLInputElement)) {
      return;
    }

    this.updateDeadlineValue(target.value);
  }

  fieldError(control: AbstractControl): string | null {
    if (!control.invalid || (!control.touched && !control.dirty)) {
      return null;
    }

    const error: unknown = control.getError('zod');
    return typeof error === 'string' ? error : null;
  }

  createPoll(): void {
    this.form.markAllAsTouched();
    this.submitError.set(null);

    const createdBy = this.userStore.name();
    if (!createdBy) {
      this.submitError.set('Choose your name in the header before creating a poll.');
      return;
    }

    if (this.form.invalid) {
      return;
    }

    const parsed = createPollSchema.safeParse({
      ...this.form.getRawValue(),
      createdBy,
    });

    if (!parsed.success) {
      this.submitError.set(
        parsed.error.issues[0]?.message ?? 'Check the poll details and try again.',
      );
      return;
    }

    this.submitting.set(true);
    this.pollService
      .createPoll(parsed.data)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (poll) => {
          void this.router.navigate(['/polls', poll.id]);
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.submitError.set(this.errorService.message(error));
        },
      });
  }

  private createOption(): OptionForm {
    return new FormGroup({
      name: new FormControl('', {
        nonNullable: true,
        validators: [zodValidator(pollOptionNameSchema)],
      }),
    });
  }

  private updateDeadlineValue(localValue: string): void {
    this.deadlineLocal.set(localValue);

    if (!localValue) {
      this.form.controls.deadline.setValue('');
      return;
    }

    const date = new Date(localValue);
    this.form.controls.deadline.setValue(Number.isNaN(date.getTime()) ? '' : date.toISOString());
  }

  private formatLocalDateTime(date: Date): string {
    const pad = (value: number) => String(value).padStart(2, '0');

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
      date.getHours(),
    )}:${pad(date.getMinutes())}`;
  }
}
