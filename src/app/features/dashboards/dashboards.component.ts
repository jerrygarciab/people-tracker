import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  QueryList,
  ViewChildren,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatChipsModule } from '@angular/material/chips';
import { RouterLink } from '@angular/router';
import { PeopleService } from '../../core/services/people.service';
import { PersonRecord } from '../../core/models/person.model';
import { FiltersService } from '../../core/services/filters.service';
import { PeopleFilters } from '../../core/models/people-filters.model';
import { applyPeopleFilters } from '../../core/utils/people-filter.util';
import { DashboardWidgetDialogComponent, DashboardWidgetDialogData } from './widget-dialog.component';

import Chart from 'chart.js/auto';
import * as XLSX from 'xlsx';

type ChartKind = 'pie' | 'bar';

export type DashboardDimension =
  | 'client'
  | 'project'
  | 'careerLevel'
  | 'capability'
  | 'practice'
  | 'peopleLead'
  | 'roleId'
  | 'location'
  | 'office';

export interface DashboardWidgetConfig {
  id: string;
  title: string;
  chartType: ChartKind;
  dimension: DashboardDimension;
  topN: number;
  includeUnknown: boolean;
}

const WIDGETS_KEY = 'people-tracker.dashboards.v1';

const DIMENSIONS: Array<{ key: DashboardDimension; label: string }> = [
  { key: 'client', label: 'Client' },
  { key: 'project', label: 'Project' },
  { key: 'careerLevel', label: 'Career Level' },
  { key: 'capability', label: 'Capability' },
  { key: 'practice', label: 'Practice' },
  { key: 'peopleLead', label: 'People Lead' },
  { key: 'roleId', label: 'Role ID' },
  { key: 'location', label: 'Location (Lives)' },
  { key: 'office', label: 'Office (Deployed)' }
];

function titleForDimension(d: DashboardDimension): string {
  return DIMENSIONS.find((x) => x.key === d)?.label ?? d;
}

function newId(): string {
  // Good enough for local IDs.
  return Math.random().toString(16).slice(2) + '-' + Date.now().toString(16);
}

function safeSheetName(name: string): string {
  // Excel sheet names cannot contain: \ / ? * [ ] :
  return (name || 'Sheet')
    .replace(/[\\/\?\*\[\]:]/g, ' ')
    .slice(0, 31)
    .trim() || 'Sheet';
}

@Component({
  selector: 'app-dashboards',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatDividerModule,
    MatTooltipModule,
    MatChipsModule,
    MatDialogModule,
    RouterLink
  ],
  templateUrl: './dashboards.component.html',
  styleUrl: './dashboards.component.scss'
})
export class DashboardsComponent implements AfterViewInit {
  private readonly peopleService = inject(PeopleService);
  private readonly filtersService = inject(FiltersService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly dimensions = DIMENSIONS;

  readonly widgets = signal<DashboardWidgetConfig[]>(this.loadWidgets());
  readonly records = computed(() => this.peopleService.records());
  readonly filteredRecords = computed(() => applyPeopleFilters(this.records(), this.filtersService.filters()));

  readonly counts = computed(() => ({
    filtered: this.filteredRecords().length,
    total: this.records().length
  }));

  readonly activeFilters = computed(() => {
    const f = this.filtersService.filters();
    const out: Array<{ label: string; value: string }> = [];

    const push = (label: string, value?: string) => {
      const v = (value ?? '').trim();
      if (!v) return;
      out.push({ label, value: v });
    };

    push('Search', f.search);

    const labelFor = (key: keyof PeopleFilters) => {
      if (key === 'location') return 'Location (Lives)';
      if (key === 'office') return 'Office (Deployed)';
      const dim = DIMENSIONS.find((d) => d.key === (key as any))?.label;
      return dim ?? String(key);
    };

    (Object.keys(f) as Array<keyof PeopleFilters>).forEach((k) => {
      if (k === 'search') return;
      push(labelFor(k), f[k]);
    });

    return out;
  });

  readonly filterSummary = computed(() => this.describeFilters(this.filtersService.filters()));

  @ViewChildren('canvas')
  private canvases!: QueryList<ElementRef<HTMLCanvasElement>>;

  private readonly charts = new Map<string, Chart>();

  constructor() {
    // Keep demo data available in a fresh browser.
    this.peopleService.seedIfEmpty();

    // Persist widget layout whenever it changes.
    effect(
      () => {
        const widgets = this.widgets();
        localStorage.setItem(WIDGETS_KEY, JSON.stringify(widgets));
      },
      { allowSignalWrites: true }
    );

    // Re-render charts when data, shared filters, or widget configs change.
    effect(
      () => {
        // Touch signals
        void this.filteredRecords();
        void this.widgets();
        // Defer until the view updates.
        queueMicrotask(() => this.renderAll());
      },
      { allowSignalWrites: true }
    );

    this.destroyRef.onDestroy(() => {
      for (const c of this.charts.values()) c.destroy();
      this.charts.clear();
    });
  }

  ngAfterViewInit(): void {
    // Render once canvases exist.
    queueMicrotask(() => this.renderAll());
  }

  addWidget(): void {
    const next: DashboardWidgetConfig = {
      id: newId(),
      title: 'People by Client',
      chartType: 'pie',
      dimension: 'client',
      topN: 10,
      includeUnknown: true
    };
    this.openEditDialog(next, true);
  }

  editWidget(widget: DashboardWidgetConfig): void {
    this.openEditDialog({ ...widget }, false);
  }

  deleteWidget(widget: DashboardWidgetConfig): void {
    this.widgets.set(this.widgets().filter((w) => w.id !== widget.id));
    this.destroyChart(widget.id);
  }

  downloadWidget(widget: DashboardWidgetConfig): void {
    const rows = this.getWidgetRows(widget).map((r) => ({
      [titleForDimension(widget.dimension)]: r.label,
      People: r.value
    }));

    const sheet = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, safeSheetName(widget.title));
    XLSX.writeFile(wb, `dashboard-${safeSheetName(widget.title)}.xlsx`);
  }

  downloadAllWidgets(): void {
    const wb = XLSX.utils.book_new();
    for (const widget of this.widgets()) {
      const rows = this.getWidgetRows(widget).map((r) => ({
        [titleForDimension(widget.dimension)]: r.label,
        People: r.value
      }));
      const sheet = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, sheet, safeSheetName(widget.title));
    }
    XLSX.writeFile(wb, 'dashboards.xlsx');
  }

  getWidgetSubtitle(widget: DashboardWidgetConfig): string {
    const dim = titleForDimension(widget.dimension);
    const kind = widget.chartType === 'pie' ? 'Pie' : 'Column';
    const top = widget.chartType === 'bar' ? ` • Top ${widget.topN}` : '';
    const unknown = widget.includeUnknown ? '' : ' • Hide Unknown';
    return `${kind} • ${dim}${top}${unknown}`;
  }

  private openEditDialog(widget: DashboardWidgetConfig, isNew: boolean): void {
    const data: DashboardWidgetDialogData = {
      widget,
      dimensions: this.dimensions
    };

    const ref = this.dialog.open(DashboardWidgetDialogComponent, {
      width: '560px',
      data
    });

    ref.afterClosed().subscribe((result?: DashboardWidgetConfig) => {
      if (!result) return;

      if (isNew) {
        this.widgets.set([result, ...this.widgets()]);
      } else {
        this.widgets.set(this.widgets().map((w) => (w.id === result.id ? result : w)));
      }
    });
  }

  private loadWidgets(): DashboardWidgetConfig[] {
    try {
      const raw = localStorage.getItem(WIDGETS_KEY);
      if (!raw) return this.defaultWidgets();
      const parsed = JSON.parse(raw) as DashboardWidgetConfig[];
      if (!Array.isArray(parsed) || parsed.length === 0) return this.defaultWidgets();
      return parsed
        .filter((w) => w && typeof w.id === 'string')
        .map((w) => ({
          id: w.id,
          title: typeof w.title === 'string' ? w.title : 'Dashboard',
          chartType: w.chartType === 'bar' ? 'bar' : 'pie',
          dimension: (DIMENSIONS.some((d) => d.key === w.dimension) ? w.dimension : 'client') as DashboardDimension,
          topN: typeof w.topN === 'number' && w.topN > 0 ? w.topN : 10,
          includeUnknown: w.includeUnknown !== false
        }));
    } catch {
      return this.defaultWidgets();
    }
  }

  private defaultWidgets(): DashboardWidgetConfig[] {
    return [
      {
        id: newId(),
        title: 'People by Client',
        chartType: 'pie',
        dimension: 'client',
        topN: 10,
        includeUnknown: true
      },
      {
        id: newId(),
        title: 'People by Project',
        chartType: 'bar',
        dimension: 'project',
        topN: 10,
        includeUnknown: true
      }
    ];
  }

  private destroyChart(id: string): void {
    const c = this.charts.get(id);
    if (c) c.destroy();
    this.charts.delete(id);
  }

  private renderAll(): void {
    if (!this.canvases) return;

    const widgets = this.widgets();
    const liveIds = new Set(widgets.map((w) => w.id));

    // Destroy removed charts.
    for (const id of Array.from(this.charts.keys())) {
      if (!liveIds.has(id)) this.destroyChart(id);
    }

    // Create/update charts for each widget.
    for (const widget of widgets) {
      const canvasRef = this.canvases.toArray().find((c) => c.nativeElement.dataset['widgetId'] === widget.id);
      if (!canvasRef) continue;

      const data = this.getWidgetRows(widget);
      const labels = data.map((d) => d.label);
      const values = data.map((d) => d.value);

      // Recreate for simplicity (keeps type changes safe).
      this.destroyChart(widget.id);

      const ctx = canvasRef.nativeElement.getContext('2d');
      if (!ctx) continue;

      const chart = new Chart(ctx, {
        type: widget.chartType,
        data: {
          labels,
          datasets: [
            {
              label: 'People',
              data: values
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: widget.chartType === 'pie',
              position: 'bottom'
            },
            tooltip: {
              enabled: true
            }
          },
          scales:
            widget.chartType === 'bar'
              ? {
                  x: { ticks: { autoSkip: false, maxRotation: 45, minRotation: 0 } },
                  y: { beginAtZero: true, ticks: { stepSize: 1 } }
                }
              : undefined
        }
      });

      this.charts.set(widget.id, chart);
    }
  }

  private getWidgetRows(widget: DashboardWidgetConfig): Array<{ label: string; value: number }> {
    const records = this.filteredRecords();
    const counts = new Map<string, number>();

    const getDimValue = (p: PersonRecord): string => {
      const raw = (p as any)[widget.dimension] as string | undefined;
      const v = (raw ?? '').trim();
      return v || 'Unknown';
    };

    for (const p of records) {
      const label = getDimValue(p);
      if (!widget.includeUnknown && label === 'Unknown') continue;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }

    const rows = Array.from(counts.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));

    if (widget.chartType === 'bar') {
      return rows.slice(0, Math.max(1, widget.topN));
    }
    return rows;
  }

  clearFilters(): void {
    this.filtersService.reset();
  }

  private describeFilters(filters: PeopleFilters): { total: number; active: Array<{ key: string; label: string }> } {
    const entries: Array<{ key: keyof PeopleFilters; label: string }> = [
      { key: 'search', label: 'Search' },
      { key: 'client', label: 'Client' },
      { key: 'project', label: 'Project' },
      { key: 'careerLevel', label: 'Career Level' },
      { key: 'capability', label: 'Capability' },
      { key: 'practice', label: 'Practice' },
      { key: 'peopleLead', label: 'People Lead' },
      { key: 'roleId', label: 'Role ID' },
      { key: 'location', label: 'Location' },
      { key: 'office', label: 'Office' }
    ];

    const active = entries
      .map((e) => {
        const v = (filters[e.key] ?? '').trim();
        if (!v) return null;
        return { key: String(e.key), label: e.key === 'search' ? `Search: ${v}` : `${e.label}: ${v}` };
      })
      .filter((x): x is { key: string; label: string } => !!x);

    return { total: active.length, active };
  }
}
