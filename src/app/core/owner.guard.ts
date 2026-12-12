import { inject } from '@angular/core';
import { CanMatchFn, Router, UrlSegment } from '@angular/router';
import { AuthService } from '../shared/services/auth.service';

export const ownerGuard: CanMatchFn = (_route, segments) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const returnUrl = `/${segments.map((segment) => segment.path).filter(Boolean).join('/')}`;
  return auth.ready.then(() => {
    const user = auth.currentUserValue;
    if (!user) {
      return router.createUrlTree(['/login'], { queryParams: { returnUrl } });
    }
    return user.role === 'owner' ? true : router.createUrlTree(['/student/menu']);
  });
};
