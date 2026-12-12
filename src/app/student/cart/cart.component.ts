import { Component, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { CartService } from '../../shared/services/cart.service';
import { InrCurrencyPipe } from '../../shared/pipes/currency-inr.pipe';
import { FoodImageComponent } from '../../shared/components/food-image.component';
import { LucideMinus, LucidePlus } from '@lucide/angular';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, RouterModule, InrCurrencyPipe, FoodImageComponent, LucideMinus, LucidePlus],
  templateUrl: './cart.component.html',
  styleUrls: ['./cart.component.scss']
})
export class CartComponent {
  loading = false;
  error = '';

  constructor(private cart: CartService, private destroyRef: DestroyRef) {
    this.cart.refreshCart().pipe(takeUntilDestroyed(destroyRef)).subscribe({
      error: () => this.error = 'Your cart could not be loaded. Please refresh the page.'
    });
  }

  get items() {
    return this.cart.items;
  }

  get subtotal() {
    return this.cart.subtotal;
  }

  get total() {
    return this.cart.total;
  }

  increase(itemId: string): void {
    const item = this.items().find((item) => item.id === itemId);
    if (item) {
      this.loading = true;
      this.cart.updateQuantity(itemId, item.quantity + 1).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        error: () => { this.error = 'Could not update the item quantity.'; this.loading = false; },
        complete: () => (this.loading = false)
      });
    }
  }

  decrease(itemId: string): void {
    const item = this.items().find((item) => item.id === itemId);
    if (item && item.quantity > 1) {
      this.loading = true;
      this.cart.updateQuantity(itemId, item.quantity - 1).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        error: () => { this.error = 'Could not update the item quantity.'; this.loading = false; },
        complete: () => (this.loading = false)
      });
    }
  }

  remove(itemId: string): void {
    this.loading = true;
    this.cart.removeItem(itemId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      error: () => { this.error = 'Could not remove the item from your cart.'; this.loading = false; },
      complete: () => (this.loading = false)
    });
  }
}
