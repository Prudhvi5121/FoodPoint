import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { catchError, finalize, of } from 'rxjs';
import { AuthService, friendlyAuthError } from '../../shared/services/auth.service';
import { LucideArrowLeft } from '@lucide/angular';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, LucideArrowLeft],
  templateUrl: './forgot-password.component.html',
  styleUrls: ['./forgot-password.component.scss']
})
export class ForgotPasswordComponent {
  message = '';
  error = '';
  loading = false;
  form: FormGroup;

  constructor(private fb: FormBuilder, private auth: AuthService) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]]
    });
  }

  submit(): void {
    if (this.loading) return;
    this.message = '';
    this.error = '';

    if (this.form.invalid) {
      this.error = 'Enter a valid email address.';
      return;
    }

    const { email } = this.form.value;
    this.loading = true;
    this.auth.forgotPassword(email).pipe(
      catchError((error: unknown) => {
        this.error = friendlyAuthError(error);
        return of(null);
      }),
      finalize(() => this.loading = false)
    ).subscribe((response) => {
      if (response?.message) {
        this.message = response.message;
      }
    });
  }
}
