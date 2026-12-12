import { Component, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { EMPTY, catchError, finalize, of } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService, friendlyAuthError } from '../../shared/services/auth.service';
import { LucideCircleCheck, LucideEye, LucideEyeOff, LucideLock, LucideMail, LucideSmartphone } from '@lucide/angular';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    LucideCircleCheck,
    LucideEye,
    LucideEyeOff,
    LucideLock,
    LucideMail,
    LucideSmartphone
  ],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.scss']
})
export class RegisterComponent {
  error = '';
  success = '';
  loading = false;
  busyMethod = '';
  verificationPending = false;
  verificationEmail = '';
  resendingVerification = false;
  verificationCheckError = '';
  showPassword = false;
  passwordStrengthLabel = 'Enter a password';
  passwordStrengthClass = '';
  form: FormGroup;

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private router: Router,
    private destroyRef: DestroyRef
  ) {
    this.form = this.fb.group({
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required],
      agreed: [false, Validators.requiredTrue]
    });

    const confirmPassword = this.form.controls['confirmPassword'];
    const password = this.form.controls['password'];
    confirmPassword.setValidators([
      Validators.required,
      (control) => control.value === password.value ? null : { mismatch: true }
    ]);
    password.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value: string) => {
      this.updatePasswordStrength(value || '');
      confirmPassword.updateValueAndValidity({ emitEvent: false });
    });
  }

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  updatePasswordStrength(value: string): void {
    if (!value) {
      this.passwordStrengthLabel = 'Enter a password';
      this.passwordStrengthClass = '';
      return;
    }

    const strong = /(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.{8,})/.test(value);
    const medium = /(?=.*[a-zA-Z])(?=.*\d).{6,}/.test(value);

    if (strong) {
      this.passwordStrengthLabel = 'Strong password';
      this.passwordStrengthClass = 'strong';
    } else if (medium) {
      this.passwordStrengthLabel = 'Medium password';
      this.passwordStrengthClass = 'medium';
    } else {
      this.passwordStrengthLabel = 'Weak password';
      this.passwordStrengthClass = 'weak';
    }
  }

  submit(): void {
    if (this.loading) return;
    this.form.controls['confirmPassword'].updateValueAndValidity();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error = 'Check the highlighted fields and try again.';
      return;
    }

    this.error = '';
    this.loading = true;
    this.busyMethod = 'email';
    const { name, email, password } = this.form.getRawValue();

    this.auth.register(name, email, password).pipe(
      catchError((error: unknown) => {
        this.error = friendlyAuthError(error);
        return of(null);
      }),
      finalize(() => {
        this.loading = false;
        this.busyMethod = '';
      })
    ).subscribe((result) => {
      if (!result) {
        return;
      }
      this.verificationPending = !result.user.emailVerified;
      this.verificationEmail = result.user.email;
      this.success = this.verificationPending
        ? 'Check your inbox to verify your email before you continue.'
        : 'Your account is ready.';
      if (!this.verificationPending) {
        this.router.navigate([result.user.role === 'owner' ? '/owner/dashboard' : '/student/menu']);
      }
    });
  }

  signInWithGoogle(): void {
    if (this.loading) return;
    this.error = '';
    this.success = '';
    this.loading = true;
    this.busyMethod = 'google';

    this.auth.signInWithGoogle().pipe(
      catchError((error: unknown) => {
        this.error = friendlyAuthError(error);
        return of(null);
      }),
      finalize(() => {
        this.loading = false;
        this.busyMethod = '';
      })
    ).subscribe((result) => {
      if (!result) {
        return;
      }
      this.router.navigate([result.user.role === 'owner' ? '/owner/dashboard' : '/student/menu']);
    });
  }

  continueWithPhone(): void {
    this.router.navigate(['/login'], { queryParams: { method: 'phone' } });
  }

  resendVerificationEmail(): void {
    if (this.resendingVerification) return;
    this.resendingVerification = true;
    this.verificationCheckError = '';
    this.auth.resendVerificationEmail().pipe(
      takeUntilDestroyed(this.destroyRef),
      catchError((error: unknown) => {
        this.verificationCheckError = friendlyAuthError(error);
        return EMPTY;
      }),
      finalize(() => this.resendingVerification = false)
    ).subscribe((result) => {
      this.success = 'A new verification email is on its way.';
    });
  }

  async checkEmailVerification(): Promise<void> {
    this.verificationCheckError = '';
    try {
      this.verificationPending = !(await this.auth.refreshEmailVerificationStatus());
      if (!this.verificationPending) {
        this.success = 'Your email is verified. You can now order.';
        await this.router.navigate(['/student/menu']);
      } else {
        this.verificationCheckError = 'Your email is not verified yet. Open the link in your inbox, then try again.';
      }
    } catch (error: unknown) {
      this.verificationCheckError = friendlyAuthError(error);
    }
  }
}
