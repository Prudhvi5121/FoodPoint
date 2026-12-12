import { Injectable } from '@angular/core';
import { FirebaseOptions, getApp, getApps, initializeApp } from 'firebase/app';
import {
  getDownloadURL,
  getStorage,
  ref,
  uploadBytesResumable,
  UploadTask
} from 'firebase/storage';
import { environment } from '../../../environments/environment';

const MAX_SOURCE_SIZE = 5 * 1024 * 1024;
const MAX_OUTPUT_SIZE = 300 * 1024;
const MAX_WIDTH = 1200;

@Injectable({ providedIn: 'root' })
export class MenuImageService {
  private readonly storage: ReturnType<typeof getStorage>;

  constructor() {
    const app = getApps().length
      ? getApp()
      : initializeApp(environment.firebaseConfig as FirebaseOptions);
    this.storage = getStorage(app);
  }

  async compress(file: File): Promise<Blob> {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('Choose a JPG, PNG, or WebP image.');
    }
    if (file.size > MAX_SOURCE_SIZE) {
      throw new Error('Choose an image smaller than 5 MB.');
    }

    const sourceUrl = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = sourceUrl;
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('This image could not be opened. Try another file.'));
      });

      const ratio = 4 / 3;
      const sourceRatio = image.naturalWidth / image.naturalHeight;
      const cropWidth = sourceRatio > ratio ? image.naturalHeight * ratio : image.naturalWidth;
      const cropHeight = sourceRatio > ratio ? image.naturalHeight : image.naturalWidth / ratio;
      const sourceX = (image.naturalWidth - cropWidth) / 2;
      const sourceY = (image.naturalHeight - cropHeight) / 2;
      const width = Math.min(MAX_WIDTH, Math.round(cropWidth));
      const height = Math.round(width / ratio);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image processing is unavailable in this browser.');

      context.drawImage(image, sourceX, sourceY, cropWidth, cropHeight, 0, 0, width, height);
      for (const quality of [0.86, 0.76, 0.66, 0.56, 0.46, 0.36, 0.28]) {
        const blob = await this.toWebp(canvas, quality);
        if (blob.size <= MAX_OUTPUT_SIZE) return blob;
      }
      throw new Error('This image could not be compressed below 300 KB. Try a simpler image.');
    } finally {
      URL.revokeObjectURL(sourceUrl);
    }
  }

  createUploadTask(itemId: string, image: Blob): UploadTask {
    const safeId = encodeURIComponent(itemId);
    const path = `menu/${safeId}/${Date.now()}.webp`;
    return uploadBytesResumable(ref(this.storage, path), image, { contentType: 'image/webp' });
  }

  downloadUrl(task: UploadTask): Promise<string> {
    return getDownloadURL(task.snapshot.ref);
  }

  private toWebp(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('The image could not be converted to WebP.'));
      }, 'image/webp', quality);
    });
  }
}
