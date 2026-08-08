import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MenuService } from '../../shared/services/menu.service';
import { AuthService } from '../../shared/services/auth.service';
import { FoodItem } from '../../shared/models/food.model';
import { InrCurrencyPipe } from '../../shared/pipes/currency-inr.pipe';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterModule, InrCurrencyPipe],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss']
})
export class HomeComponent {
  menuItems = signal<FoodItem[]>([]);
  search = signal('');
  selectedCategory = signal('All');
  placeholderImage = 'assets/images/placeholder.png';

  get categories() {
    return ['All', ...this.menu.getCategories()];
  }

  featured = computed(() => this.menuItems().filter((item) => item.isSpecial));
  recommended = computed(() => this.menuItems().slice(0, 4));
  filteredMenu = computed(() => {
    const query = this.search().toLowerCase();
    return this.menuItems().filter((item) => {
      const matchesQuery =
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query);
      const matchesCategory =
        this.selectedCategory() === 'All' || item.category === this.selectedCategory();
      return matchesQuery && matchesCategory;
    });
  });

  constructor(private menu: MenuService, public auth: AuthService) {
    this.menu.getMenu().subscribe((items) => this.menuItems.set(items));
  }

  filterByCategory(category: string): void {
    this.selectedCategory.set(category);
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img && img.src !== this.placeholderImage) {
      img.src = this.placeholderImage;
      img.onerror = null;
    }
  }

  logout(): void {
    this.auth.logout();
  }
}
