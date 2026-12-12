import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { AuthService } from './shared/services/auth.service';
import { CartService } from './shared/services/cart.service';
import { ThemeService } from './shared/services/theme.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: {
          currentUser: signal(null),
          currentUserValue: null,
          logoutConfirmOpen: signal(false),
          toastMessage: signal(''),
          cancelLogout: () => undefined,
          confirmSignOut: () => undefined,
          requestLogout: () => undefined,
          clearToast: () => undefined
        } },
        { provide: CartService, useValue: { items: signal([]) } },
        { provide: ThemeService, useValue: { theme: () => 'light', isDark: () => false, toggle: () => undefined } }
      ]
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the FoodPoint brand', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand')?.textContent).toContain('FoodPoint');
  });
});
