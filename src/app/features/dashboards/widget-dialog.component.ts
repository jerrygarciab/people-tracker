import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { DashboardDimension, DashboardWidgetConfig } from './dashboards.component';

export interface DashboardWidgetDialogData {
  widget: DashboardWidgetConfig;
  dimensions: Array<{ key: DashboardDimension; label: string }>;
}

@Component({
  selector: 'app-dashboard-widget-dialog',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatIconModule
  ],
  templateUrl: './widget-dialog.component.html',
  styleUrl: './widget-dialog.component.scss'
})
export class DashboardWidgetDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<DashboardWidgetDialogComponent>);
  readonly data = inject(MAT_DIALOG_DATA) as DashboardWidgetDialogData;

  readonly form = this.fb.nonNullable.group({
    id: this.fb.nonNullable.control(this.data.widget.id),
    title: this.fb.nonNullable.control(this.data.widget.title, [Validators.required, Validators.maxLength(80)]),
    chartType: this.fb.nonNullable.control(this.data.widget.chartType),
    dimension: this.fb.nonNullable.control(this.data.widget.dimension),
    topN: this.fb.nonNullable.control(this.data.widget.topN, [Validators.min(1), Validators.max(50)]),
    includeUnknown: this.fb.nonNullable.control(this.data.widget.includeUnknown)
  });

  readonly chartTypes = [
    { value: 'pie' as const, label: 'Pie chart' },
    { value: 'bar' as const, label: 'Column chart' }
  ];

  close(): void {
    this.dialogRef.close();
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const next: DashboardWidgetConfig = {
      id: raw.id,
      title: raw.title.trim(),
      chartType: raw.chartType,
      dimension: raw.dimension,
      topN: Math.max(1, Math.min(50, Number(raw.topN) || 10)),
      includeUnknown: !!raw.includeUnknown
    };

    this.dialogRef.close(next);
  }
}
