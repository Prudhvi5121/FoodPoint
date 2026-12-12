import { inject } from '@angular/core';
import { CanMatchFn, Router, UrlSegment } from '@angular/router';
import { AuthService } from '../shared/services/auth.service';

export const studentGuard: CanMatchFn = (_route, segments) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const returnUrl = pathFromSegments(segments);
  return auth.ready.then(() => {
    const user = auth.currentUserValue;
    if (!user) {
      return router.createUrlTree(['/login'], { queryParams: { returnUrl } });
    }
    return user.role === 'student' ? true : router.createUrlTree(['/owner/dashboard']);
  });
};

function pathFromSegments(segments: UrlSegment[]): string {
  return `/${segments.map((segment) => segment.path).filter(Boolean).join('/')}`;
}
