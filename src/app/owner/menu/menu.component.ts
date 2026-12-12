import { Component, computed, DestroyRef, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MenuService } from '../../shared/services/menu.service';
import { FoodItem } from '../../shared/models/food.model';
import { InrCurrencyPipe } from '../../shared/pipes/currency-inr.pipe';
import { FoodImageComponent } from '../../shared/components/food-image.component';
import { MenuImageService } from '../../shared/services/menu-image.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { UploadTask } from 'firebase/storage';

@Component({
  selector: 'app-owner-menu',
  standalone: true,
  imports: [CommonModule, InrCurrencyPipe, FoodImageComponent],
  templateUrl: './menu.component.html',
  styleUrls: ['./menu.component.scss']
})
export class MenuComponent implements OnDestroy {
  menu = signal<FoodItem[]>([]);
  menuItems = computed(() => this.menu());
  error = '';
  readonly uploadingItemId = signal<string | null>(null);
  readonly uploadProgress = signal(0);
  readonly previews = signal<Record<string, string>>({});
  private uploadTask: UploadTask | null = null;
  private stopUploadListener: (() => void) | null = null;

  constructor(
    private menuService: MenuService,
    private menuImage: MenuImageService,
    private destroyRef: DestroyRef
  ) {
    this.menuService.getMenu().pipe(takeUntilDestroyed(destroyRef)).subscribe({
      next: (items) => this.menu.set(items),
      error: () => this.error = 'Menu items could not be loaded.'
    });
  }

  ngOnDestroy(): void {
    this.uploadTask?.cancel();
    this.stopUploadListener?.();
    Object.values(this.previews()).forEach((url) => URL.revokeObjectURL(url));
  }

  async selectImage(event: Event, item: FoodItem): Promise<void> {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.uploadingItemId()) return;

    this.error = '';
    this.replacePreview(item.id, URL.createObjectURL(file));
    this.uploadingItemId.set(item.id);
    this.uploadProgress.set(0);

    try {
      const image = await this.menuImage.compress(file);
      const task = this.menuImage.createUploadTask(item.id, image);
      this.uploadTask = task;
      await new Promise<void>((resolve, reject) => {
        this.stopUploadListener = task.on(
          'state_changed',
          (snapshot) => this.uploadProgress.set(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)),
          reject,
          resolve
        );
      });
      const imageUrl = await this.menuImage.downloadUrl(task);
      const updated = await firstValueFrom(
        this.menuService.updateMenuItem(item.id, { image: imageUrl }).pipe(takeUntilDestroyed(this.destroyRef))
      );
      this.menu.update((items) => items.map((menuItem) => menuItem.id === updated.id ? updated : menuItem));
      this.removePreview(item.id);
    } catch (error) {
      if (!this.destroyRef.destroyed) this.error = this.imageError(error);
    } finally {
      this.stopUploadListener?.();
      this.stopUploadListener = null;
      this.uploadTask = null;
      if (!this.destroyRef.destroyed) this.uploadingItemId.set(null);
    }
  }

  toggleAvailability(item: FoodItem): void {
    this.error = '';
    const updatedAvailability = !item.availability;
    this.menuService.updateMenuItem(item.id, { availability: updatedAvailability })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => this.menu.update((items) => items.map((menuItem) => menuItem.id === updated.id ? updated : menuItem)),
        error: () => this.error = 'Availability could not be changed. Please try again.'
      });
  }

  private replacePreview(itemId: string, url: string): void {
    this.removePreview(itemId);
    this.previews.update((previews) => ({ ...previews, [itemId]: url }));
  }

  private removePreview(itemId: string): void {
    const current = this.previews()[itemId];
    if (current) URL.revokeObjectURL(current);
    this.previews.update((previews) => {
      const next = { ...previews };
      delete next[itemId];
      return next;
    });
  }

  private imageError(error: unknown): string {
    const code = typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
    if (code === 'storage/unauthorized') return 'You do not have permission to upload menu images.';
    if (code === 'storage/canceled') return 'The image upload was cancelled.';
    if (code === 'storage/retry-limit-exceeded') return 'The upload connection failed. Please try again.';
    if (error instanceof Error && /^(Choose|This image|Image processing)/.test(error.message)) return error.message;
    return 'The image could not be uploaded. Please try again.';
  }
}
