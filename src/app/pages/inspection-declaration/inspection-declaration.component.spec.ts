import { signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { InspectionDeclarationComponent } from './inspection-declaration.component';
import { InspectionService } from '../../core/services/inspection.service';
import { TrackingService } from '../../core/services/tracking.service';
import { Inspection } from '../../core/models/inspector.models';

describe('Inspection closure with SureLock archive', () => {
  let page: InspectionDeclarationComponent;
  let data: any;
  let tracking: any;
  let router: any;
  beforeEach(() => {
    data = { loading: signal(false), saveEnd: jasmine.createSpy().and.callFake(async (item: Inspection) => { item.status = 'closed'; }),
      loadToday: jasmine.createSpy().and.resolveTo([]), generateReport: jasmine.createSpy().and.resolveTo() };
    tracking = { stopMission: jasmine.createSpy().and.resolveTo() };
    router = { navigate: jasmine.createSpy().and.resolveTo(true) };
    page = new InspectionDeclarationComponent({ snapshot: { paramMap: { get: () => '1' } } } as unknown as ActivatedRoute,
      router as Router, data as InspectionService, tracking as TrackingService);
    page.inspection = { id: 1, status: 'pending', representativePresent: false, absenceComment: 'No representative available.' } as Inspection;
  });
  it('retries only GPS after an archive failure, not SaveInspectionEnd', async () => {
    tracking.stopMission.and.rejectWith(new Error('Test archive failure'));
    spyOn(console, 'error');
    await page.closeInspection();
    expect(data.saveEnd).toHaveBeenCalledTimes(1);
    expect(data.generateReport).not.toHaveBeenCalled();
    expect(page.error).toContain('GPS file');
    tracking.stopMission.and.resolveTo();
    await page.closeInspection();
    expect(data.saveEnd).toHaveBeenCalledTimes(1);
    expect(tracking.stopMission).toHaveBeenCalledTimes(2);
    expect(data.generateReport).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalled();
  });
  it('does not close tracking while other visits remain', async () => {
    data.loadToday.and.resolveTo([{ id: 2 }]);
    await page.closeInspection();
    expect(tracking.stopMission).not.toHaveBeenCalled();
    expect(data.generateReport).toHaveBeenCalled();
  });
  it('publishes GPS before generating a report and preserves closed status if PDF fails', async () => {
    data.generateReport.and.callFake(async () => {
      expect(tracking.stopMission).toHaveBeenCalled();
      throw new Error('Test PDF failure');
    });
    await page.closeInspection();
    expect(page.inspection?.status).toBe('closed');
    expect(page.closing).toBe(false);
    expect(page.error).toContain('follow-up');
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
