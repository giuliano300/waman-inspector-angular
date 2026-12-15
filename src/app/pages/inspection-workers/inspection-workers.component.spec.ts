import { signal } from '@angular/core';
import { InspectionWorkersComponent } from './inspection-workers.component';
import { Worker } from '../../core/models/inspector.models';

describe('InspectionWorkersComponent timesheet evidence', () => {
  const component = () => new InspectionWorkersComponent(
    { snapshot: { paramMap: { get: () => '1' } } } as never,
    {} as never,
    { loading: signal(false) } as never,
  );
  const worker = (): Worker => ({
    id: 1, detailId: 2, jobTypeId: 3, name: 'Test', lastName: 'Worker', mobile: '',
    idCardNumber: 'ID1', jobType: '', timesheet: true, foundAtWork: true, otherIssues: '',
    timeSheetPhotoAvailable: false,
  });

  it('accepts a JPEG or PNG up to 5 MB', () => {
    const page = component();
    const item = worker();
    const file = new File(['image'], 'timesheet.png', { type: 'image/png' });
    page.selectTimesheetPhoto(item, { target: { files: [file], value: 'timesheet.png' } } as unknown as Event);
    expect(item.timeSheetPhotoFile).toBe(file);
    expect(page.error).toBe('');
  });

  it('rejects unsupported files before upload', () => {
    const page = component();
    const item = worker();
    const input = { files: [new File(['text'], 'timesheet.txt', { type: 'text/plain' })], value: 'timesheet.txt' };
    page.selectTimesheetPhoto(item, { target: input } as unknown as Event);
    expect(item.timeSheetPhotoFile).toBeUndefined();
    expect(input.value).toBe('');
    expect(page.error).toContain('JPEG or PNG');
  });
});
