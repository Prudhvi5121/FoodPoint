import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CartItem } from '../models/food.model';
import { CartService } from './cart.service';

describe('CartService', () => {
  let service: CartService;
  let httpTestingController: HttpTestingController;

  const cartItem = (quantity: number, id = 'cart-row-1', price = 12): CartItem => ({
    id,
    itemId: `menu-${id}`,
    name: `Meal ${id}`,
    description: 'A test meal',
    price,
    category: 'Lunch',
    rating: 4.5,
    image: '',
    availability: true,
    quantity
  });

  const seedCart = (items: CartItem[]): void => {
    service.refreshCart().subscribe();
    httpTestingController.expectOne('/api/cart').flush(items);
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(CartService);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTestingController.verify());

  it('adds an item and refreshes the cart', () => {
    let result: CartItem[] | undefined;

    service.addItem('menu-1', 2).subscribe((items) => result = items);

    const addRequest = httpTestingController.expectOne('/api/cart');
    expect(addRequest.request.method).toBe('POST');
    expect(addRequest.request.body).toEqual({ itemId: 'menu-1', quantity: 2 });
    addRequest.flush({ success: true });

    const refreshRequest = httpTestingController.expectOne('/api/cart');
    expect(refreshRequest.request.method).toBe('GET');
    refreshRequest.flush([cartItem(2)]);

    expect(result).toEqual([cartItem(2)]);
  });

  it('increases an item quantity and refreshes the cart', () => {
    seedCart([cartItem(1)]);

    service.updateQuantity('cart-row-1', 2).subscribe();

    const updateRequest = httpTestingController.expectOne('/api/cart/cart-row-1');
    expect(updateRequest.request.method).toBe('PATCH');
    expect(updateRequest.request.body).toEqual({ quantity: 2 });
    updateRequest.flush({ success: true });
    httpTestingController.expectOne('/api/cart').flush([cartItem(2)]);

    expect(service.items()).toEqual([cartItem(2)]);
  });

  it('decreases an item quantity and refreshes the cart', () => {
    seedCart([cartItem(2)]);

    service.updateQuantity('cart-row-1', 1).subscribe();

    const updateRequest = httpTestingController.expectOne('/api/cart/cart-row-1');
    expect(updateRequest.request.method).toBe('PATCH');
    expect(updateRequest.request.body).toEqual({ quantity: 1 });
    updateRequest.flush({ success: true });
    httpTestingController.expectOne('/api/cart').flush([cartItem(1)]);

    expect(service.items()).toEqual([cartItem(1)]);
  });

  it('removes an item and refreshes the cart', () => {
    seedCart([cartItem(1)]);

    service.removeItem('cart-row-1').subscribe();

    const removeRequest = httpTestingController.expectOne('/api/cart/cart-row-1');
    expect(removeRequest.request.method).toBe('DELETE');
    removeRequest.flush({ success: true });
    httpTestingController.expectOne('/api/cart').flush([]);

    expect(service.items()).toEqual([]);
  });

  it('calculates the cart total', () => {
    seedCart([cartItem(2, 'row-1', 12), cartItem(3, 'row-2', 7)]);

    expect(service.subtotal()).toBe(45);
    expect(service.total()).toBe(45);
  });

  it('starts with an empty cart and zero total', () => {
    expect(service.items()).toEqual([]);
    expect(service.subtotal()).toBe(0);
    expect(service.total()).toBe(0);
    httpTestingController.expectNone('/api/cart');
  });
});
