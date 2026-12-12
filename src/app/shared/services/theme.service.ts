import { Injectable, signal, WritableSignal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private _theme: WritableSignal<'light' | 'dark'> = signal(this.getInitialTheme());
  private readonly storageKey = 'theme';
  private readonly mediaQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  constructor() {
    this.applyTheme(this._theme());

    if (typeof window !== 'undefined') {
      this.mediaQuery?.addEventListener?.('change', (event) => {
        if (!this.hasSavedTheme()) {
          this.setTheme(event.matches ? 'dark' : 'light');
        }
      });

      window.addEventListener('storage', (event) => {
        if (event.key === this.storageKey && (event.newValue === 'light' || event.newValue === 'dark')) {
          this.setTheme(event.newValue);
        }
      });
    }
  }

  theme() {
    return this._theme();
  }

  isDark() {
    return this._theme() === 'dark';
  }

  toggle() {
    const next: 'light' | 'dark' = this._theme() === 'dark' ? 'light' : 'dark';
    this.setTheme(next);
  }

  private setTheme(theme: 'light' | 'dark') {
    this._theme.set(theme);
    this.applyTheme(theme);
  }

  private applyTheme(theme: 'light' | 'dark') {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset['theme'] = theme;
      document.documentElement.style.colorScheme = theme;

      document.querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', theme === 'dark' ? '#071F18' : '#0C3B2E');
    }

    try {
      window.localStorage.setItem(this.storageKey, theme);
    } catch {}
  }

  private hasSavedTheme(): boolean {
    try {
      const savedTheme = window.localStorage.getItem(this.storageKey);
      return savedTheme === 'light' || savedTheme === 'dark';
    } catch {
      return false;
    }
  }

  private getSystemTheme(): 'light' | 'dark' {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return 'light';
    }

    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  private getInitialTheme(): 'light' | 'dark' {
    try {
      const savedTheme = window.localStorage.getItem(this.storageKey);
      if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
    } catch {
      return this.getSystemTheme();
    }
    return this.getSystemTheme();
  }
}
