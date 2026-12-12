import { Component, computed, DestroyRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MenuService } from '../../shared/services/menu.service';
import { CartService } from '../../shared/services/cart.service';
import { FoodItem } from '../../shared/models/food.model';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { InrCurrencyPipe } from '../../shared/pipes/currency-inr.pipe';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { FoodImageComponent } from '../../shared/components/food-image.component';
import {
  LucideClock,
  LucideHeart,
  LucideMinus,
  LucidePlus,
  LucideSearch,
  LucideStar,
  LucideTag,
  LucideUtensilsCrossed
} from '@lucide/angular';

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    InrCurrencyPipe,
    FoodImageComponent,
    LucideClock,
    LucideHeart,
    LucideMinus,
    LucidePlus,
    LucideSearch,
    LucideStar,
    LucideTag,
    LucideUtensilsCrossed
  ],
  templateUrl: './menu.component.html',
  styleUrls: ['./menu.component.scss']
})
export class MenuComponent {
  search = signal('');
  category = signal('All');
  menuItems = signal<FoodItem[]>([]);
  favourites = signal<Set<string>>(new Set());
  loading = signal(true);
  error = signal('');
  notice = signal('');
  busyItemId = signal<string | null>(null);
  readonly categories = computed(() => ['All', ...Array.from(new Set(this.menuItems().map((item) => item.category))).sort()]);
  readonly featuredItems = computed(() => [...this.menuItems()].filter((item) => item.availability).sort((a, b) => Number(Boolean(b.isSpecial)) - Number(Boolean(a.isSpecial)) || b.rating - a.rating).slice(0, 5));
  readonly heroItem = computed(() => this.featuredItems()[0]);
  readonly cartCount = computed(() => this.cart.items().reduce((total, item) => total + item.quantity, 0));
  filteredMenu = computed(() => this.menuItems().filter((item) => { const query = this.search().toLowerCase(); return (item.name.toLowerCase().includes(query) || item.description.toLowerCase().includes(query)) && (this.category() === 'All' || item.category === this.category()); }));

  constructor(
    private menuService: MenuService,
    private cart: CartService,
    private route: ActivatedRoute,
    private destroyRef: DestroyRef
  ) {
    this.menuService.getMenu().pipe(takeUntilDestroyed(destroyRef)).subscribe({
      next: (items) => this.menuItems.set(items),
      error: () => {
        this.error.set('The menu could not be loaded. Please try again.');
        this.loading.set(false);
      },
      complete: () => this.loading.set(false)
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed(destroyRef)).subscribe((params) => {
      this.category.set(params.get('category') || 'All');
      this.search.set(params.get('q') || '');
    });
    this.cart.refreshCart().pipe(takeUntilDestroyed(destroyRef)).subscribe({
      error: () => {
        this.cart.reset();
        this.error.set('Your cart could not be loaded. You can still browse the menu.');
      }
    });
  }

  addToCart(item: FoodItem): void {
    const cartItem = this.cart.items().find((entry) => entry.itemId === item.id || entry.id === item.id);
    this.busyItemId.set(item.id);
    const update = cartItem
      ? this.cart.updateQuantity(cartItem.id, cartItem.quantity + 1)
      : this.cart.addItem(item.id, 1);
    update.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.busyItemId.set(null))
    ).subscribe({
      next: () => this.notice.set(`${item.name} added to your cart.`),
      error: () => this.error.set('Could not update your cart. Please try again.')
    });
  }

  decreaseQuantity(item: FoodItem): void {
    const cartItem = this.cart.items().find((entry) => entry.itemId === item.id || entry.id === item.id);
    if (!cartItem) return;
    this.busyItemId.set(item.id);
    const update = cartItem.quantity > 1
      ? this.cart.updateQuantity(cartItem.id, cartItem.quantity - 1)
      : this.cart.removeItem(cartItem.id);
    update.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.busyItemId.set(null))
    ).subscribe({
      error: () => this.error.set('Could not update your cart. Please try again.')
    });
  }

  quantity(itemId: string): number {
    return this.cart.items().find((item) => item.itemId === itemId || item.id === itemId)?.quantity ?? 0;
  }

  onSearch(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.search.set(event.target.value);
  }

  toggleFavourite(itemId: string): void { this.favourites.update((current) => { const next = new Set(current); next.has(itemId) ? next.delete(itemId) : next.add(itemId); return next; }); }
  isFavourite(itemId: string): boolean { return this.favourites().has(itemId); }
}
