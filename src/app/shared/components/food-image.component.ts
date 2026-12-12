import { Component, Input, OnChanges } from '@angular/core';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { LucideUtensilsCrossed } from '@lucide/angular';

@Component({
  selector: 'app-food-image',
  standalone: true,
  imports: [CommonModule, NgOptimizedImage, LucideUtensilsCrossed],
  template: `
    <div class="food-image-frame" [class.is-loading]="loading" [class.has-error]="failed">
      <img
        *ngIf="!failed && isPreviewImage; else optimizedImage"
        [src]="imageSource"
        [alt]="name"
        width="600"
        height="450"
        decoding="async"
        (load)="onLoad()"
        (error)="onError()"
      />
      <ng-template #optimizedImage>
        <img
          *ngIf="!failed"
          [ngSrc]="imageSource"
          [alt]="name"
          width="600"
          height="450"
          [priority]="eager"
          (load)="onLoad()"
          (error)="onError()"
        />
      </ng-template>
      <span *ngIf="loading && !failed" class="image-shimmer" aria-hidden="true"></span>
      <div *ngIf="failed" class="image-fallback" role="img" [attr.aria-label]="name || 'Food image unavailable'">
        <svg lucideUtensilsCrossed [size]="28" [strokeWidth]="2" aria-hidden="true"></svg>
        <span>{{ name }}</span>
      </div>
    </div>
  `,
  styleUrls: ['./food-image.component.scss']
})
export class FoodImageComponent implements OnChanges {
  @Input() src = '';
  @Input() name = '';
  @Input() category = '';
  @Input() eager = false;

  loading = true;
  failed = false;

  get imageSource(): string {
    return this.src.trim() || this.categoryImage;
  }

  get isPreviewImage(): boolean {
    return this.imageSource.startsWith('blob:') || this.imageSource.startsWith('data:');
  }

  ngOnChanges(): void {
    this.loading = true;
    this.failed = false;
  }

  onLoad(): void {
    this.loading = false;
  }

  onError(): void {
    this.loading = false;
    this.failed = true;
  }

  private get categoryImage(): string {
    const category = this.category.toLowerCase();
    const file = category.includes('breakfast')
      ? 'breakfast'
      : category.includes('snack')
        ? 'snacks'
        : category.includes('drink') || category.includes('beverage')
          ? 'drinks'
          : category.includes('dessert') || category.includes('sweet')
            ? 'desserts'
            : 'meals';
    return `/images/${file}.svg`;
  }
}
