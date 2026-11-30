import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { TrackingService } from './tracking.service';
import { API_BASE } from '../api.config';

describe('SureLock tracking service', () => {
  let service: TrackingService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthService, useValue: { currentInspector: () => ({ id: 1 }) } }] });
    service = TestBed.inject(TrackingService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('loads current tracking state using a read-only request', async () => {
    const result = service.currentMission();
    const request = http.expectOne(`${API_BASE}/TrackInspectorDemo/Current`);
    expect(request.request.method).toBe('GET');
    request.flush({ state: 'active', startTime: '11:38', endTime: null });
    expect((await result).state).toBe('active');
  });
  it('marks manual Stop explicitly without changing inspection records', async () => {
    const result = service.stopMission(true);
    const request = http.expectOne(`${API_BASE}/TrackInspectorDemo/Stop`);
    expect(request.request.body).toEqual({ manual: true });
    request.flush({ closed: true, fileGenerated: true });
    await result;
  });
  it('starts through WAMAN without returning a native-app intent', async () => {
    const result = service.startMission();
    http.expectOne(`${API_BASE}/TrackInspectorDemo/Start`).flush({ id: 1 });
    expect(await result).toBeUndefined();
  });
  it('rejects a closed mission whose JSONL was not saved', async () => {
    const result = service.stopMission();
    http.expectOne(`${API_BASE}/TrackInspectorDemo/Stop`).flush({ closed: true, fileGenerated: false });
    await expectAsync(result).toBeRejectedWithError('The GPS coordinate file was not generated.');
  });
  it('accepts a confirmed archive and an idempotent retry', async () => {
    const result = service.stopMission();
    http.expectOne(`${API_BASE}/TrackInspectorDemo/Stop`).flush({ closed: true, fileGenerated: true, alreadyClosed: true });
    expect(await result).toBeUndefined();
  });
});
