import { Component, DestroyRef, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ThemeService } from './shared/services/theme.service';
import { AuthService } from './shared/services/auth.service';
import { CartService } from './shared/services/cart.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrls: ['./app.scss']
})
export class App {
  protected readonly cartCount = computed(() => this.cart.items().reduce((total, item) => total + item.quantity, 0));
  protected readonly isAuthRoute = signal(false);
  protected readonly accountMenuOpen = signal(false);
  protected readonly initials = computed(() =>
    (this.auth.currentUserValue?.name || 'U').trim().slice(0, 1).toUpperCase()
  );

  constructor(
    public theme: ThemeService,
    public auth: AuthService,
    private cart: CartService,
    router: Router,
    destroyRef: DestroyRef
  ) {
    document.documentElement.dataset['theme'] = theme.theme();
    this.updateAuthRoute(router.url);
    router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      takeUntilDestroyed(destroyRef)
    ).subscribe((event) => {
      this.updateAuthRoute(event.urlAfterRedirects);
      this.accountMenuOpen.set(false);
    });
  }

  protected toggleAccountMenu(): void {
    this.accountMenuOpen.update((open) => !open);
  }

  private updateAuthRoute(url: string): void {
    this.isAuthRoute.set(/^\/(login|register|forgot-password|finishSignIn)(?:[?#/]|$)/.test(url));
  }
}
