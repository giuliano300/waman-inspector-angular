import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Inspection } from '../../core/models/inspector.models';
import { InspectionService } from '../../core/services/inspection.service';
import { TrackingService } from '../../core/services/tracking.service';
import { SignatureDialogComponent } from '../../shared/signature-dialog/signature-dialog.component';
import { DataLoaderComponent } from '../../shared/data-loader/data-loader.component';

@Component({
  selector: 'app-inspection-declaration',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    SignatureDialogComponent,
    DataLoaderComponent,
  ],
  templateUrl: './inspection-declaration.component.html',
  styleUrl: './inspection-declaration.component.scss',
})
export class InspectionDeclarationComponent implements OnInit {
  readonly minimumAbsenceReasonLength = 10;
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly loading = this.data.loading;
  inspection?: Inspection;
  signatureOpen = false;
  error = '';
  closing = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private data: InspectionService,
    private tracking: TrackingService,
  ) {}

  async ngOnInit(): Promise<void> {
    try {
      this.inspection = await this.data.loadInspection(this.id);
    } catch {
      this.error = 'Inspection details could not be loaded.';
    }
  }

  confirm(value: string): void {
    if (this.inspection) this.inspection.representativeSignature = value;
    this.signatureOpen = false;
  }

  get absenceReasonLength(): number {
    return this.inspection?.absenceComment.trim().length ?? 0;
  }

  async closeInspection(): Promise<void> {
    if (!this.inspection || this.closing) return;
    if (
      this.inspection.representativePresent &&
      !this.inspection.representativeSignature
    ) {
      this.error = 'Representative signature is required.';
      return;
    }
    if (
      !this.inspection.representativePresent &&
      this.absenceReasonLength < this.minimumAbsenceReasonLength
    ) {
      this.error = `Please enter at least ${this.minimumAbsenceReasonLength} characters for the representative’s absence. You have entered ${this.absenceReasonLength}.`;
      return;
    }
    this.inspection.absenceComment = this.inspection.absenceComment.trim();
    this.error = '';
    this.closing = true;
    try {
      // Retrying GPS/PDF must not submit an already-closed inspection again.
      if (this.inspection.status !== 'closed')
        await this.data.saveEnd(this.inspection);
      const remainingInspections = await this.data.loadToday(true);
      if (remainingInspections.length === 0) {
        try {
          await this.tracking.stopMission();
        } catch (trackingError) {
          console.error(
            'GPS tracking could not be closed through the API.',
            trackingError,
          );
          this.error =
            'The inspection was closed, but the GPS file could not be generated. Press Close inspection again to retry.';
          return;
        }
      }
      await this.data.generateReport(this.id);
      await this.router.navigate(['/inspection', this.id, 'report']);
    } catch {
      this.error =
        this.inspection.status === 'closed'
          ? 'The inspection is closed, but a follow-up operation failed. Press Close inspection again to retry without resubmitting the inspection.'
          : 'The inspection could not be closed. Check the connection and try again.';
    } finally {
      this.closing = false;
    }
  }

  formatDate(date: string): string {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })
      .format(new Date(date + 'T00:00:00Z'))
      .toLowerCase();
  }
}
