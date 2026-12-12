import { Component, DestroyRef, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MenuService } from '../../shared/services/menu.service';
import { AuthService } from '../../shared/services/auth.service';
import { CartService } from '../../shared/services/cart.service';
import { OrderService } from '../../shared/services/order.service';
import { CartItem, FoodItem } from '../../shared/models/food.model';
import { Order } from '../../shared/models/order.model';
import { InrCurrencyPipe } from '../../shared/pipes/currency-inr.pipe';
import { environment } from '../../../environments/environment';
import { FoodImageComponent } from '../../shared/components/food-image.component';
import {
  LucideHand,
  LucideMinus,
  LucidePlus,
  LucideQrCode,
  LucideSearch,
  LucideUtensilsCrossed
} from '@lucide/angular';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    InrCurrencyPipe,
    FoodImageComponent,
    LucideHand,
    LucideMinus,
    LucidePlus,
    LucideQrCode,
    LucideSearch,
    LucideUtensilsCrossed
  ],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss']
})
export class HomeComponent {
  readonly menuItems = signal<FoodItem[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly orderError = signal('');
  readonly cartError = signal('');
  readonly notice = signal('');
  readonly search = signal('');
  readonly busyItemId = signal('');
  readonly firstName = computed(() => {
    const name = this.auth.currentUser()?.name?.trim();
    return name?.split(/\s+/)[0] || 'there';
  });
  readonly categories = computed(() => {
    const available = Array.from(new Set(this.menuItems().map((item) => item.category).filter(Boolean)));
    return available.length ? available : ['Breakfast', 'Lunch', 'Snacks', 'Drinks', 'Desserts'];
  });
  readonly popularItems = computed(() => [...this.menuItems()]
    .filter((item) => item.availability)
    .sort((a, b) => Number(Boolean(b.isSpecial)) - Number(Boolean(a.isSpecial)) || b.rating - a.rating)
    .slice(0, 10));
  private readonly studentOrders = computed(() => {
    const email = this.auth.currentUser()?.email;
    if (!email) return [];
    return this.order.orders()
      .filter((order) => order.studentEmail === email)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  });
  readonly activeOrder = computed(() => this.studentOrders().find((order) =>
    ['Pending', 'Accepted', 'Preparing', 'Ready'].includes(order.status)
  ));
  readonly orderAgain = computed<CartItem[]>(() => {
    const items = this.studentOrders().flatMap((order) => order.items);
    const unique = new Map<string, CartItem>();
    for (const item of items) {
      const id = item.itemId || item.id;
      if (id && !unique.has(id)) unique.set(id, item);
    }
    return Array.from(unique.values()).slice(0, 3);
  });
  readonly canteenHours = this.formatHours(environment.canteenHours.opensAt, environment.canteenHours.closesAt);
  readonly isCanteenOpen = computed(() => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    return currentMinutes >= this.minutes(environment.canteenHours.opensAt)
      && currentMinutes < this.minutes(environment.canteenHours.closesAt);
  });

  constructor(
    private menu: MenuService,
    public auth: AuthService,
    private cart: CartService,
    private order: OrderService,
    private router: Router,
    private destroyRef: DestroyRef
  ) {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.orderError.set('');
    this.menu.getMenu().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: (items) => this.menuItems.set(items),
      error: () => this.loadError.set('We couldn’t load the menu. Please try again.')
    });

    this.order.refreshOrders().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      error: () => this.orderError.set('Your recent orders are temporarily unavailable.')
    });
    this.cart.refreshCart().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      error: () => {
        this.cart.reset();
        this.cartError.set('Your cart couldn’t be loaded. You can still browse the menu.');
      }
    });
  }

  goToMenu(): void {
    const query = this.search().trim();
    void this.router.navigate(['/student/menu'], { queryParams: query ? { q: query } : {} });
  }

  onSearch(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.search.set(event.target.value);
  }

  browseCategory(category: string): void {
    void this.router.navigate(['/student/menu'], {
      queryParams: category ? { category } : {}
    });
  }

  quantity(itemId: string): number {
    return this.cart.items().find((item) => item.itemId === itemId || item.id === itemId)?.quantity ?? 0;
  }

  addToCart(item: FoodItem): void {
    this.addMenuItemToCart(item, item.id);
  }

  addOrderedItem(item: CartItem): void {
    this.addMenuItemToCart(item, item.itemId || item.id);
  }

  private addMenuItemToCart(item: FoodItem, itemId: string): void {
    const cartItem = this.cart.items().find((entry) => entry.itemId === itemId || entry.id === itemId);
    this.busyItemId.set(itemId);
    const request = cartItem
      ? this.cart.updateQuantity(cartItem.id, cartItem.quantity + 1)
      : this.cart.addItem(itemId);
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.busyItemId.set(''))
    ).subscribe({
      next: () => {
        this.cartError.set('');
        this.notice.set(`${item.name} added to your cart.`);
      },
      error: () => this.cartError.set('Couldn’t update your cart. Please try again.')
    });
  }

  decreaseQuantity(item: FoodItem): void {
    const cartItem = this.cart.items().find((entry) => entry.itemId === item.id || entry.id === item.id);
    if (!cartItem) return;
    this.busyItemId.set(item.id);
    const request = cartItem.quantity > 1
      ? this.cart.updateQuantity(cartItem.id, cartItem.quantity - 1)
      : this.cart.removeItem(cartItem.id);
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.busyItemId.set(''))
    ).subscribe({
      error: () => this.cartError.set('Couldn’t update your cart. Please try again.')
    });
  }

  orderLabel(order: Order): string {
    return order.id.length > 10 ? order.id.slice(-8).toUpperCase() : order.id.toUpperCase();
  }

  private minutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private formatHours(opensAt: string, closesAt: string): string {
    const format = (time: string) => {
      const [hours, minutes] = time.split(':').map(Number);
      const suffix = hours >= 12 ? 'PM' : 'AM';
      return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`;
    };
    return `${format(opensAt)}–${format(closesAt)}`;
  }
}
