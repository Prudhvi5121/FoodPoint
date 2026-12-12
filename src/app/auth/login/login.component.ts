import { Component, DestroyRef, ElementRef, QueryList, ViewChildren, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, take, timer } from 'rxjs';
import { AuthService, friendlyAuthError } from '../../shared/services/auth.service';
import { ThemeService } from '../../shared/services/theme.service';
import { environment } from '../../../environments/environment';
import { User } from '../../shared/models/user.model';
import {
  LucideArrowLeft,
  LucideCircleCheck,
  LucideEye,
  LucideEyeOff,
  LucideLock,
  LucideMail,
  LucideMoon,
  LucideShieldCheck,
  LucideSmartphone,
  LucideSun
} from '@lucide/angular';

type LoginStep = 'methods' | 'phone' | 'otp' | 'email-link' | 'check-inbox' | 'finish-link';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    LucideArrowLeft,
    LucideCircleCheck,
    LucideEye,
    LucideEyeOff,
    LucideLock,
    LucideMail,
    LucideMoon,
    LucideShieldCheck,
    LucideSmartphone,
    LucideSun
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent {
  @ViewChildren('otpInput') private otpInputs!: QueryList<ElementRef<HTMLInputElement>>;

  readonly step = signal<LoginStep>('methods');
  readonly loading = signal(false);
  readonly busyMethod = signal('');
  readonly error = signal('');
  readonly showPassword = signal(false);
  readonly countryCode = signal('+91');
  readonly resendCountdown = signal(0);
  readonly emailResendCountdown = signal(0);
  readonly emailForLink = signal('');
  readonly otpDigits = signal(['', '', '', '', '', '']);
  readonly countryCodes = [
    { code: '+91', name: 'India' },
    { code: '+1', name: 'United States / Canada' },
    { code: '+44', name: 'United Kingdom' },
    { code: '+61', name: 'Australia' },
    { code: '+971', name: 'United Arab Emirates' },
    { code: '+65', name: 'Singapore' }
  ];
  readonly enableApple = environment.enableApple;
  readonly enableMicrosoft = environment.enableMicrosoft;
  readonly form: FormGroup;
  readonly phoneForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    public auth: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private destroyRef: DestroyRef,
    public theme: ThemeService
  ) {
    this.form = this.fb.nonNullable.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });
    this.phoneForm = this.fb.nonNullable.group({
      phone: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]]
    });
    if (this.auth.isEmailLinkSignIn()) {
      const email = this.auth.savedSignInEmail();
      if (email) {
        this.emailForLink.set(email);
        this.completeEmailLink(email);
      } else {
        this.step.set('finish-link');
      }
    } else if (this.route.snapshot.queryParamMap.get('method') === 'phone') {
      this.showPhoneStep();
    }
  }

  private completeEmailLink(email: string): void {
    this.runAuth('email-link-complete', this.auth.finishEmailSignIn(email));
  }

  private startEmailCountdown(): void {
    this.emailResendCountdown.set(60);
    timer(1000, 1000).pipe(
      take(60),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => this.emailResendCountdown.update((value) => Math.max(0, value - 1)));
  }

  signInWithGoogle(): void {
    this.runAuth('google', this.auth.signInWithGoogle());
  }

  signInWithApple(): void {
    this.runAuth('apple', this.auth.signInWithApple());
  }

  signInWithMicrosoft(): void {
    this.runAuth('microsoft', this.auth.signInWithMicrosoft());
  }

  showEmailLinkStep(): void {
    this.error.set('');
    this.step.set('email-link');
  }

  sendEmailLink(): void {
    this.error.set('');
    const email = this.form.controls['email'].value.trim();
    if (this.form.controls['email'].invalid || !email) {
      this.form.controls['email'].markAsTouched();
      this.step.set('email-link');
      return;
    }
    this.loading.set(true);
    this.busyMethod.set('email-link');
    this.auth.sendEmailLink(email).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        this.loading.set(false);
        this.busyMethod.set('');
      })
    ).subscribe({
      next: () => {
        this.emailForLink.set(email);
        this.step.set('check-inbox');
        this.startEmailCountdown();
      },
      error: (error: unknown) => this.error.set(friendlyAuthError(error))
    });
  }

  resendEmailLink(): void {
    if (this.emailResendCountdown() > 0 || this.loading()) return;
    this.form.controls['email'].setValue(this.emailForLink());
    this.sendEmailLink();
  }

  finishEmailLink(): void {
    const email = this.form.controls['email'].value.trim();
    if (this.form.controls['email'].invalid || !email) {
      this.form.controls['email'].markAsTouched();
      return;
    }
    this.completeEmailLink(email);
  }

  submitEmail(): void {
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, password } = this.form.getRawValue();
    this.runAuth('email', this.auth.signInWithEmail(email, password));
  }

  showPhoneStep(): void {
    this.error.set('');
    this.phoneForm.reset({ phone: '' });
    this.step.set('phone');
  }

  sendPhoneCode(): void {
    this.error.set('');
    if (this.phoneForm.invalid) {
      this.phoneForm.markAllAsTouched();
      return;
    }

    const phone = this.phoneForm.controls['phone'].value;
    this.loading.set(true);
    this.busyMethod.set('phone');
    this.auth.sendOtp(`${this.countryCode()}${phone}`).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        this.loading.set(false);
        this.busyMethod.set('');
      })
    ).subscribe({
      next: () => {
        this.otpDigits.set(['', '', '', '', '', '']);
        this.step.set('otp');
        this.startResendCountdown();
        setTimeout(() => this.otpInputs?.first?.nativeElement.focus());
      },
      error: (error: unknown) => this.error.set(friendlyAuthError(error))
    });
  }

  verifyPhoneCode(): void {
    const code = this.otpDigits().join('');
    if (code.length !== 6) {
      this.error.set('Enter the 6-digit code sent to your phone.');
      return;
    }
    this.runAuth('verify', this.auth.verifyOtp(code));
  }

  resendPhoneCode(): void {
    if (this.resendCountdown() > 0 || this.loading()) return;
    this.step.set('phone');
    this.sendPhoneCode();
  }

  changePhoneNumber(): void {
    this.error.set('');
    this.otpDigits.set(['', '', '', '', '', '']);
    this.step.set('phone');
  }

  backToMethods(): void {
    this.error.set('');
    this.step.set('methods');
  }

  onCountryCodeChange(event: Event): void {
    if (event.target instanceof HTMLSelectElement) this.countryCode.set(event.target.value);
  }

  onOtpInput(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    const entered = input.value.replace(/\D/g, '').slice(0, 6);
    if (entered.length > 1) {
      this.otpDigits.set(Array.from({ length: 6 }, (_, position) => entered[position] || ''));
      input.value = entered[0];
      this.focusOtp(Math.min(entered.length - 1, 5));
      this.error.set('');
      return;
    }
    const digit = entered;
    this.otpDigits.update((current) => current.map((value, position) => position === index ? digit : value));
    input.value = digit;
    if (digit && index < 5) this.focusOtp(index + 1);
    this.error.set('');
  }

  onOtpKeydown(event: KeyboardEvent, index: number): void {
    if (event.key === 'Backspace' && !this.otpDigits()[index] && index > 0) {
      this.otpDigits.update((current) => current.map((value, position) => position === index - 1 ? '' : value));
      this.focusOtp(index - 1);
    } else if (event.key === 'ArrowLeft' && index > 0) {
      this.focusOtp(index - 1);
    } else if (event.key === 'ArrowRight' && index < 5) {
      this.focusOtp(index + 1);
    }
  }

  onOtpPaste(event: ClipboardEvent): void {
    const digits = event.clipboardData?.getData('text').replace(/\D/g, '').slice(0, 6) || '';
    if (!digits) return;
    event.preventDefault();
    this.otpDigits.set(Array.from({ length: 6 }, (_, index) => digits[index] || ''));
    this.focusOtp(Math.min(digits.length, 5));
  }

  togglePassword(): void {
    this.showPassword.update((value) => !value);
  }

  private runAuth(method: string, request: import('rxjs').Observable<{ token: string; user: User }>): void {
    if (this.loading()) return;
    this.error.set('');
    this.loading.set(true);
    this.busyMethod.set(method);
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        this.loading.set(false);
        this.busyMethod.set('');
      })
    ).subscribe({
      next: (result) => void this.redirectAfterSignIn(result.user),
      error: (error: unknown) => this.error.set(friendlyAuthError(error))
    });
  }

  private async redirectAfterSignIn(user: User): Promise<void> {
    const requestedUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '';
    const validReturnUrl = requestedUrl.startsWith('/student/') && user.role === 'student'
      ? requestedUrl
      : requestedUrl.startsWith('/owner/') && user.role === 'owner'
        ? requestedUrl
        : '';
    const destination = validReturnUrl || (user.role === 'owner' ? '/owner/dashboard' : '/student/menu');
    await this.router.navigateByUrl(destination);
  }

  private startResendCountdown(): void {
    this.resendCountdown.set(30);
    timer(1000, 1000).pipe(
      take(30),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => this.resendCountdown.update((value) => Math.max(0, value - 1)));
  }

  private focusOtp(index: number): void {
    this.otpInputs?.get(index)?.nativeElement.focus();
  }

  maskedPhone(): string {
    const number = this.phoneForm.controls['phone'].value.replace(/\D/g, '');
    return number.length === 10
      ? `${this.countryCode()} ${number.slice(0, 2)}XXXXXX${number.slice(-2)}`
      : `${this.countryCode()} ${number}`;
  }
}
