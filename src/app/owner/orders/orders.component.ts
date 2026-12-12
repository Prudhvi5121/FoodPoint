import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { OrderService } from '../../shared/services/order.service';
import { OrderStatus } from '../../shared/models/order.model';
import { InrCurrencyPipe } from '../../shared/pipes/currency-inr.pipe';

@Component({
  selector: 'app-owner-orders',
  standalone: true,
  imports: [CommonModule, RouterModule, InrCurrencyPipe],
  templateUrl: './orders.component.html',
  styleUrls: ['./orders.component.scss']
})
export class OrdersComponent {
  statuses: OrderStatus[] = ['Pending', 'Accepted', 'Preparing', 'Ready', 'Completed', 'Rejected'];
  error = '';

  constructor(public order: OrderService) {
    this.order.refreshOrders().subscribe({
      error: () => this.error = 'Orders could not be loaded. Please refresh the page.'
    });
  }

  get orders() {
    return this.order.getAll().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  update(orderId: string, status: OrderStatus): void {
    this.error = '';
    this.order.updateStatus(orderId, status).subscribe({
      error: () => this.error = 'The order status could not be updated. Please try again.'
    });
  }
}
