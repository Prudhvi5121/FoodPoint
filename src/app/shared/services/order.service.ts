import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { Order, OrderStatus } from '../models/order.model';
import { CartItem } from '../models/food.model';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private ordersSignal = signal<Order[]>([]);
  orders = this.ordersSignal;
  pendingOrders = computed(() => this.ordersSignal().filter((order) => order.status === 'Pending'));
  readyOrders = computed(() => this.ordersSignal().filter((order) => order.status === 'Ready'));

  constructor(private http: HttpClient) {}

  placeOrder(cartItems: CartItem[], paymentMethod: Order['paymentMethod']): Observable<Order> {
    const items = cartItems.map((item) => ({
      // Do not send the cart row's `id`; the backend needs the menu item ID.
      itemId: item.itemId,
      quantity: item.quantity
    }));
    return this.http.post<Order>('/api/orders', { items, paymentMethod });
  }

  getOrders(): Observable<Order[]> {
    return this.http.get<Order[]>('/api/orders').pipe(
      tap((orders) => this.ordersSignal.set(orders))
    );
  }

  refreshOrders(): Observable<Order[]> {
    return this.getOrders();
  }

  updateStatus(orderId: string, status: OrderStatus): Observable<Order> {
    return this.http.patch<Order>(`/api/orders/${orderId}/status`, { status }).pipe(
      tap((updatedOrder) => {
        const orders = this.ordersSignal().map((order) => (order.id === updatedOrder.id ? updatedOrder : order));
        this.ordersSignal.set(orders);
      })
    );
  }

  submitReview(orderId: string, rating: number, review: string): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>('/api/reviews', { orderId, rating, review });
  }

  getByStudent(email: string) {
    return this.ordersSignal().filter((order) => order.studentEmail === email);
  }

  getAll(): Order[] {
    return [...this.ordersSignal()];
  }

  setOrders(orders: Order[]) {
    this.ordersSignal.set(orders);
  }
}
