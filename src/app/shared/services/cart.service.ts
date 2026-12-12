import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, switchMap, tap } from 'rxjs';
import { CartItem } from '../models/food.model';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class CartService {
  private itemsSignal = signal<CartItem[]>([]);

  readonly items = this.itemsSignal;
  readonly subtotal = computed(() => this.itemsSignal().reduce((sum, item) => sum + item.price * item.quantity, 0));
  readonly total = computed(() => this.subtotal());

  constructor(private http: HttpClient) {}

  refreshCart(): Observable<CartItem[]> {
    return this.http.get<CartItem[]>(`${environment.apiUrl}/cart`).pipe(
      tap((items) => this.itemsSignal.set(items))
    );
  }

  addItem(itemId: string, quantity = 1): Observable<CartItem[]> {
    return this.http.post<{ success: boolean }>(`${environment.apiUrl}/cart`, { itemId, quantity }).pipe(
      switchMap(() => this.refreshCart())
    );
  }

  updateQuantity(id: string, quantity: number): Observable<CartItem[]> {
    return this.http.patch<{ success: boolean }>(`${environment.apiUrl}/cart/${id}`, { quantity }).pipe(
      switchMap(() => this.refreshCart())
    );
  }

  removeItem(id: string): Observable<CartItem[]> {
    return this.http.delete<{ success: boolean }>(`${environment.apiUrl}/cart/${id}`).pipe(
      switchMap(() => this.refreshCart())
    );
  }

  clear(): Observable<CartItem[]> {
    return this.http.delete<{ success: boolean }>(`${environment.apiUrl}/cart`).pipe(
      switchMap(() => this.refreshCart())
    );
  }

  reset(): void {
    this.itemsSignal.set([]);
  }
}
