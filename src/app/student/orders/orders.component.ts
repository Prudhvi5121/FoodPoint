import { Component, DestroyRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import * as QRCode from 'qrcode';
import { OrderService } from '../../shared/services/order.service';
import { AuthService } from '../../shared/services/auth.service';
import { Order, OrderStatus } from '../../shared/models/order.model';
import { InrCurrencyPipe } from '../../shared/pipes/currency-inr.pipe';
import { LucideStar } from '@lucide/angular';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [CommonModule, RouterModule, InrCurrencyPipe, LucideStar],
  templateUrl: './orders.component.html',
  styleUrls: ['./orders.component.scss']
})
export class OrdersComponent {
  statusSteps: OrderStatus[] = ['Pending', 'Accepted', 'Preparing', 'Ready', 'Completed'];
  qrCodeMap = signal<Record<string, string>>({});
  qrError = '';
  loadError = '';
  reviewError = '';
  reviewDrafts: Record<string, { rating: number; review: string } | undefined> = {};
  private qrGeneration = new Set<string>();

  constructor(private order: OrderService, public auth: AuthService, private destroyRef: DestroyRef) {
    this.order.refreshOrders().pipe(takeUntilDestroyed(destroyRef)).subscribe({
      error: () => this.loadError = 'Your orders could not be loaded. Please refresh the page.'
    });
  }

  get orders() {
    const email = this.auth.currentUserValue?.email;
    const orders = email
      ? [...this.order.getByStudent(email)].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      : [];
    orders.forEach((order) => this.ensureQrCode(order));
    return orders;
  }

  private async ensureQrCode(order: Order): Promise<void> {
    if (this.qrCodeMap()[order.id] || this.qrGeneration.has(order.id)) {
      return;
    }
    this.qrGeneration.add(order.id);
    try {
      const url = await QRCode.toDataURL(`${order.id}:${order.pickupCode}`, { width: 240, margin: 2 });
      this.qrCodeMap.update((map) => ({ ...map, [order.id]: url }));
    } catch {
      this.qrError = 'A pickup QR code could not be generated. Use the pickup code shown instead.';
    } finally {
      this.qrGeneration.delete(order.id);
    }
  }

  getProgressClass(order: Order, step: OrderStatus): string {
    const currentIndex = this.statusSteps.indexOf(order.status);
    const stepIndex = this.statusSteps.indexOf(step);
    return stepIndex <= currentIndex ? 'active' : '';
  }

  setRating(orderId: string, rating: number): void {
    this.reviewDrafts[orderId] = { ...(this.reviewDrafts[orderId] ?? { rating: 5, review: '' }), rating };
  }

  setReview(orderId: string, review: string): void {
    this.reviewDrafts[orderId] = { ...(this.reviewDrafts[orderId] ?? { rating: 5, review: '' }), review };
  }

  onReviewInput(orderId: string, event: Event): void {
    if (event.target instanceof HTMLTextAreaElement) {
      this.setReview(orderId, event.target.value);
    }
  }

  submitReview(orderId: string): void {
    this.reviewError = '';
    const draft = this.reviewDrafts[orderId];
    if (!draft || !draft.review.trim()) {
      return;
    }
    this.order.submitReview(orderId, draft.rating, draft.review.trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.order.refreshOrders().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          error: () => this.loadError = 'Your review was saved, but the latest order details could not be refreshed.'
        });
      },
      error: () => this.reviewError = 'Your review could not be submitted. Please try again.'
    });
  }
}
