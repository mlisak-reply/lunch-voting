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
import AirDatepicker from 'air-datepicker';
import type { AirDatepickerLocale } from 'air-datepicker';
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

// Air Datepicker defaults to Russian; inline the English locale here rather than importing
// `air-datepicker/locale/en` (a CommonJS module that triggers an esbuild optimization-bailout warning).
const AIR_DATEPICKER_LOCALE_EN: AirDatepickerLocale = {
  days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  daysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  daysMin: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
  months: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  today: 'Today',
  clear: 'Clear',
  dateFormat: 'MM/dd/yyyy',
  timeFormat: 'hh:mm aa',
  firstDay: 0,
};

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
  private datepicker?: AirDatepicker<HTMLInputElement>;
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

    const defaultDate = this.deadlineLocal() ? new Date(this.deadlineLocal()) : new Date();

    this.datepicker = new AirDatepicker(input, {
      locale: AIR_DATEPICKER_LOCALE_EN,
      timepicker: true,
      dateFormat: 'yyyy-MM-dd',
      timeFormat: 'HH:mm',
      dateTimeSeparator: 'T',
      minDate: new Date(),
      maxDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      selectedDates: [defaultDate],
      autoClose: true,
      onSelect: ({ formattedDate }) => {
        if (typeof formattedDate === 'string') {
          this.updateDeadlineValue(formattedDate);
        }
      },
    });
  }

  ngOnDestroy(): void {
    this.datepicker?.destroy();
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
