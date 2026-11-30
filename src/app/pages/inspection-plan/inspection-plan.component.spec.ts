import { signal } from '@angular/core';
import { InspectionPlanComponent } from './inspection-plan.component';

describe('Daily tracking controls', () => {
  let page: InspectionPlanComponent;
  let tracking: any;
  let router: any;
  beforeEach(() => {
    tracking = {
      currentMission: jasmine.createSpy().and.resolveTo({ state: 'active', startTime: '11:38', remainingVisits: 0 }),
      startMission: jasmine.createSpy().and.resolveTo(), stopMission: jasmine.createSpy().and.resolveTo(),
    };
    router = { navigate: jasmine.createSpy().and.resolveTo(true) };
    const data = { inspections: signal([{ id: 1 }, { id: 2 }]), loading: signal(false), loadToday: jasmine.createSpy().and.resolveTo([]) };
    page = new InspectionPlanComponent(data as any, tracking, router);
    page.stopDialog = { nativeElement: { showModal: jasmine.createSpy(), close: jasmine.createSpy() } } as any;
  });
  it('restores daily state without starting a mission', async () => {
    await page.ngOnInit();
    expect(page.mission()?.state).toBe('active');
    expect(tracking.startMission).not.toHaveBeenCalled();
  });
  it('opening multiple visits never restarts daily tracking', async () => {
    await page.ngOnInit();
    await page.openInspection({ id: 1 } as any);
    await page.openInspection({ id: 2 } as any);
    expect(router.navigate).toHaveBeenCalledTimes(2);
    expect(tracking.startMission).not.toHaveBeenCalled();
  });
  it('offers one explicit daily start and guards duplicate clicks', async () => {
    tracking.currentMission.and.resolveTo({ state: 'not-started' });
    await page.ngOnInit();
    let finish!: () => void;
    tracking.startMission.and.returnValue(new Promise<void>(resolve => { finish = resolve; }));
    const pending = page.startDay();
    await page.startDay();
    expect(tracking.startMission).toHaveBeenCalledTimes(1);
    tracking.currentMission.and.resolveTo({ state: 'active' });
    finish();
    await pending;
    expect(page.mission()?.state).toBe('active');
    expect(router.navigate).not.toHaveBeenCalled();
  });
  it('cancelling the stop dialog never stops tracking', async () => {
    await page.ngOnInit();
    await page.requestStop();
    page.cancelStop();
    expect(page.stopDialog!.nativeElement.showModal).toHaveBeenCalled();
    expect(tracking.stopMission).not.toHaveBeenCalled();
  });
  it('explicit confirmation uses manual Stop', async () => {
    await page.ngOnInit();
    tracking.currentMission.and.resolveTo({ state: 'closed', fileGenerated: true });
    await page.confirmStop();
    expect(tracking.stopMission).toHaveBeenCalledOnceWith(true);
    expect(page.mission()?.state).toBe('closed');
    expect(page.stopDialog!.nativeElement.close).toHaveBeenCalled();
  });
  it('does not offer or submit Stop while visits remain', async () => {
    tracking.currentMission.and.resolveTo({ state: 'active', remainingVisits: 2 });
    await page.ngOnInit();
    await page.requestStop();
    await page.confirmStop();
    expect(page.stopDialog!.nativeElement.showModal).not.toHaveBeenCalled();
    expect(tracking.stopMission).not.toHaveBeenCalled();
    expect(page.trackingError()).toContain('Complete all inspections');
  });
});
