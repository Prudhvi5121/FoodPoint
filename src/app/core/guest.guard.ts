import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { AuthService } from '../shared/services/auth.service';

export const guestGuard: CanMatchFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.ready.then(() => {
    if (auth.isLoggedIn()) {
      const user = auth.currentUserValue;
      return router.createUrlTree([user?.role === 'owner' ? '/owner/dashboard' : '/student/menu']);
    }
    return true;
  });
};
