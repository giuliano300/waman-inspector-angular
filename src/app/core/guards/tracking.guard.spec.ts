import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { TrackingService } from '../services/tracking.service';
import { trackingGuard } from './tracking.guard';

describe('Tracking route guard', () => {
  let tracking: any;
  beforeEach(() => {
    tracking = { currentMission: jasmine.createSpy().and.resolveTo({ state: 'not-started' }) };
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: TrackingService, useValue: tracking }] });
  });
  async function check() { return await TestBed.runInInjectionContext(() => trackingGuard({} as any, {} as any)); }
  it('redirects direct inspection URLs before Start', async () => {
    expect(TestBed.inject(Router).serializeUrl(await check() as UrlTree)).toBe('/inspection-plan?trackingRequired=1');
  });
  it('allows inspection forms after Start', async () => {
    tracking.currentMission.and.resolveTo({ state: 'active' });
    expect(await check()).toBe(true);
  });
  it('fails closed when tracking status cannot be verified', async () => {
    tracking.currentMission.and.rejectWith(new Error('Offline'));
    expect(await check()).toEqual(jasmine.any(UrlTree));
  });
});
