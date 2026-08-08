import { Component, computed, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { ThemeService } from './shared/services/theme.service';
import { AuthService } from './shared/services/auth.service';
import { CartService } from './shared/services/cart.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  template: `
    <div class="app-shell">
      <header class="topbar">
        <div class="container">
          <a routerLink="/student" class="brand" aria-label="FoodPoint home">Food<span>Point</span></a>
          <nav class="desktop-nav" aria-label="Primary navigation"><a routerLink="/student/menu">Menu</a><a routerLink="/student/orders">Orders</a></nav>
          <div class="header-actions">
            <a routerLink="/student/cart" class="cart-link" aria-label="Open cart">Bag <span>{{ cartCount() }}</span></a>
            <button class="theme-toggle" (click)="theme.toggle()" [attr.aria-pressed]="theme.isDark()" aria-label="Toggle colour theme">
              <span aria-hidden="true">{{ theme.isDark() ? '☀' : '🌙' }}</span>
            </button>
            <a routerLink="/student/profile" class="avatar" aria-label="Open your profile">{{ initials() }}</a>
          </div>
        </div>
      </header>
      <router-outlet></router-outlet>
    </div>
  `,
  styleUrls: ['./app.scss']
})
export class App {
  protected readonly title = signal('FoodPoint');
  protected readonly cartCount = computed(() => this.cart.items().reduce((total, item) => total + item.quantity, 0));
  protected readonly initials = computed(() => (this.auth.currentUserValue?.name || 'U').trim().slice(0, 1).toUpperCase());
  constructor(public theme: ThemeService, private auth: AuthService, private cart: CartService) { document.documentElement.dataset['theme'] = theme.theme(); }
}
