import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TrackingService } from '../services/tracking.service';

export const trackingGuard: CanActivateFn = async () => {
  const tracking = inject(TrackingService);
  const router = inject(Router);
  try {
    if ((await tracking.currentMission()).state === 'active') return true;
  } catch { /* Do not open operational forms with an unknown tracking state. */ }
  return router.createUrlTree(['/inspection-plan'], { queryParams: { trackingRequired: 1 } });
};
