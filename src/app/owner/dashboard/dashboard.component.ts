import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { OrderService } from '../../shared/services/order.service';
import { MenuService } from '../../shared/services/menu.service';
import { AuthService } from '../../shared/services/auth.service';
import { FoodItem } from '../../shared/models/food.model';
import { InrCurrencyPipe } from '../../shared/pipes/currency-inr.pipe';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, InrCurrencyPipe],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent {
  menuItems = signal<FoodItem[]>([]);
  error = '';

  constructor(private order: OrderService, private menu: MenuService, public auth: AuthService) {
    this.order.refreshOrders().subscribe({
      error: () => this.error = 'Order data could not be loaded.'
    });
    this.menu.getMenu().subscribe({
      next: (items) => this.menuItems.set(items),
      error: () => this.error = 'Menu data could not be loaded.'
    });
  }

  get orders() {
    return this.order.getAll();
  }

  get todaysSales() {
    return this.orders.reduce((sum, order) => sum + order.total, 0);
  }

  get totalOrders() {
    return this.orders.length;
  }

  get recentOrders() {
    return [...this.orders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 3);
  }

  get popularFood() {
    return this.menuItems().slice(0, 3);
  }

  logout(): void {
    this.auth.logout();
  }
}
