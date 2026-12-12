import { Component, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { CartService } from '../../shared/services/cart.service';
import { OrderService } from '../../shared/services/order.service';
import { AuthService } from '../../shared/services/auth.service';
import { Order } from '../../shared/models/order.model';
import { InrCurrencyPipe } from '../../shared/pipes/currency-inr.pipe';
import { FoodImageComponent } from '../../shared/components/food-image.component';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, InrCurrencyPipe, FoodImageComponent],
  templateUrl: './checkout.component.html',
  styleUrls: ['./checkout.component.scss']
})
export class CheckoutComponent {
  paymentMethods = ['Pay at Stall', 'Online'] as const;
  successMessage = '';
  errorMessage = '';
  loading = false;
  form: FormGroup;

  constructor(private fb: FormBuilder, private cart: CartService, private order: OrderService, private auth: AuthService, private router: Router, private destroyRef: DestroyRef) {
    this.form = this.fb.group({
      paymentMethod: ['Pay at Stall', Validators.required]
    });
    this.cart.refreshCart().pipe(takeUntilDestroyed(destroyRef)).subscribe({
      error: () => this.errorMessage = 'Your cart could not be loaded. Please refresh the page.'
    });
  }

  get items() {
    return this.cart.items();
  }

  get total() {
    return this.cart.total();
  }

  get subtotal() {
    return this.cart.subtotal();
  }

  submit(): void {
    if (this.loading) {
      return;
    }

    this.errorMessage = '';
    if (!this.auth.currentUserValue) {
      this.router.navigate(['/login']);
      return;
    }

    if (!this.items.length) {
      return;
    }

    const paymentMethod = this.form.controls['paymentMethod'].value as Order['paymentMethod'];
    this.loading = true;
    this.order.placeOrder(this.items, paymentMethod).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (order) => {
        this.cart.reset();
        this.successMessage = `Order placed successfully. Your pickup code is ${order.pickupCode}.`;
        this.loading = false;
        this.router.navigate(['/student/orders']);
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error.error?.message ?? 'Unable to place your order. Please try again.';
      }
    });
  }
}
