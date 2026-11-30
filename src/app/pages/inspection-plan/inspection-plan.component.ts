import { Component, ElementRef, OnInit, ViewChild, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Inspection } from '../../core/models/inspector.models';
import { InspectionService } from '../../core/services/inspection.service';
import { MissionStatus, TrackingService } from '../../core/services/tracking.service';
import { DataLoaderComponent } from '../../shared/data-loader/data-loader.component';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
@Component({
  selector: 'app-inspection-plan',
  standalone: true,
  imports: [PageHeaderComponent, DataLoaderComponent],
  templateUrl: './inspection-plan.component.html',
  styleUrl: './inspection-plan.component.scss',
})
export class InspectionPlanComponent implements OnInit {
  @ViewChild('stopDialog') stopDialog?: ElementRef<HTMLDialogElement>;
  readonly inspections = this.data.inspections;
  readonly loading = this.data.loading;
  readonly mission = signal<MissionStatus | null>(null);
  readonly checking = signal(true);
  readonly starting = signal(false);
  readonly stopping = signal(false);
  readonly trackingError = signal('');
  readonly todayLabel = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  constructor(
    private data: InspectionService,
    private tracking: TrackingService,
    private router: Router,
  ) {}

  async ngOnInit(): Promise<void> {
    await Promise.all([this.data.loadToday().catch(() => undefined), this.refreshMission()]);
  }

  async refreshMission(): Promise<void> {
    this.checking.set(true);
    this.trackingError.set('');
    try {
      this.mission.set(await this.tracking.currentMission());
    } catch {
      this.mission.set(null);
      this.trackingError.set('Tracking status could not be loaded. Retry before starting or opening an inspection.');
    } finally { this.checking.set(false); }
  }

  maps(item: { location: string; address: string; city: string }): string {
    return (
      'https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(`${item.location} ${item.address} ${item.city}`)
    );
  }

  formatDate(date: string): string {
    const [year, month, day] = date.split('-');
    return `${day}/${month}/${year}`;
  }

  async startDay(): Promise<void> {
    if (this.starting() || this.checking() || !this.mission() || this.mission()?.state === 'active') return;
    this.starting.set(true);
    this.trackingError.set('');
    try {
      await this.tracking.startMission();
      await this.refreshMission();
    } catch {
      this.trackingError.set(
        'Tracking could not be started. Check the connection and the assigned SureLock device, then try again.',
      );
    } finally {
      this.starting.set(false);
    }
  }

  async openInspection(item: Inspection): Promise<void> {
    if (this.mission()?.state !== 'active' || this.checking() || this.stopping()) return;
    await this.router.navigate(['/inspection', item.id, 'workers']);
  }

  async requestStop(): Promise<void> {
    await this.refreshMission();
    if (!this.mission() || this.mission()!.remainingVisits > 0) {
      this.trackingError.set('Complete all inspections before stopping tracking.');
      return;
    }
    this.stopDialog?.nativeElement.showModal();
  }

  cancelStop(event?: Event): void {
    if (this.stopping()) { event?.preventDefault(); return; }
    this.stopDialog?.nativeElement.close();
  }

  async confirmStop(): Promise<void> {
    if (this.stopping()) return;
    if (!this.mission() || this.mission()!.remainingVisits > 0) {
      this.trackingError.set('Complete all inspections before stopping tracking.');
      return;
    }
    this.stopping.set(true);
    this.trackingError.set('');
    try {
      await this.tracking.stopMission(true);
      await this.refreshMission();
      this.stopDialog?.nativeElement.close();
    } catch {
      await this.refreshMission();
      this.trackingError.set(this.mission()?.remainingVisits
        ? 'Complete all inspections before stopping tracking.'
        : 'Tracking could not be fully saved. Retry to save the GPS file.');
    } finally { this.stopping.set(false); }
  }
}
