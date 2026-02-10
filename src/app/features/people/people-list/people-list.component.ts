import { Component, computed, effect, ViewChild, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatSortModule, MatSort } from '@angular/material/sort';
import * as XLSX from 'xlsx';

import { PERSON_COLUMNS, PersonRecord } from '../../../core/models/person.model';
import { PeopleService } from '../../../core/services/people.service';
import { FiltersService } from '../../../core/services/filters.service';
import { DEFAULT_PEOPLE_FILTERS } from '../../../core/models/people-filters.model';
import { applyPeopleFilters } from '../../../core/utils/people-filter.util';
import { PersonFormDialogComponent, PersonFormValue } from '../../../shared/person-form-dialog.component';

function uniq(values: string[]): string[] {
  return Array.from(new Set(values.filter((v) => !!v && v.trim().length > 0))).sort((a, b) => a.localeCompare(b));
}

@Component({
  selector: 'app-people-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatDialogModule,
    MatSnackBarModule,
    MatSortModule
  ],
  templateUrl: './people-list.component.html',
  styleUrl: './people-list.component.scss'
})
export class PeopleListComponent implements AfterViewInit {
  @ViewChild(MatSort) sort!: MatSort;

  readonly displayedColumns = [...PERSON_COLUMNS.map((c) => c.key), 'actions'] as const;
  readonly PERSON_COLUMNS = PERSON_COLUMNS;

  dataSource = new MatTableDataSource<PersonRecord>([]);

  readonly filters = this.fb.nonNullable.group({
    search: [''],
    client: [''],
    project: [''],
    careerLevel: [''],
    capability: [''],
    practice: [''],
    peopleLead: [''],
    roleId: [''],
    location: [''],
    office: ['']

  });

  readonly allPeople = this.peopleService.records;

  readonly options = computed(() => {
    const p = this.allPeople();
    return {
      clients: uniq(p.map((x) => x.client)),
      projects: uniq(p.map((x) => x.project)),
      careerLevels: uniq(p.map((x) => x.careerLevel)),
      capabilities: uniq(p.map((x) => x.capability)),
      practices: uniq(p.map((x) => x.practice)),
      peopleLeads: uniq(p.map((x) => x.peopleLead)),
      roleIds: uniq(p.map((x) => x.roleId)),
      locations: uniq(p.map((x) => x.location)),
      offices: uniq(p.map((x) => x.office))
    };
  });

  readonly filteredPeople = computed(() => {
    return applyPeopleFilters(this.allPeople(), this.filtersService.filters());
  });

  readonly activeFilters = computed(() => {
    const filters = this.filtersService.filters();
    const active: Array<{ label: string; field: string; value: string }> = [];

    if (filters.search) active.push({ label: 'Search', field: 'search', value: filters.search });
    if (filters.client) active.push({ label: 'Client', field: 'client', value: filters.client });
    if (filters.project) active.push({ label: 'Project', field: 'project', value: filters.project });
    if (filters.careerLevel) active.push({ label: 'Career Level', field: 'careerLevel', value: filters.careerLevel });
    if (filters.capability) active.push({ label: 'Capability', field: 'capability', value: filters.capability });
    if (filters.practice) active.push({ label: 'Practice', field: 'practice', value: filters.practice });
    if (filters.peopleLead) active.push({ label: 'People Lead', field: 'peopleLead', value: filters.peopleLead });
    if (filters.roleId) active.push({ label: 'Role ID', field: 'roleId', value: filters.roleId });
    if (filters.location) active.push({ label: 'Location', field: 'location', value: filters.location });
    if (filters.office) active.push({ label: 'Office', field: 'office', value: filters.office });

    return active;
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly peopleService: PeopleService,
    private readonly filtersService: FiltersService,
    private readonly dialog: MatDialog,
    private readonly snackBar: MatSnackBar
  ) {
    this.peopleService.seedIfEmpty();

    // 1) Initialize the form from the shared filter state.
    this.filters.setValue(this.filtersService.filters(), { emitEvent: false });

    // 2) When the form changes, update the shared state.
    this.filters.valueChanges.subscribe(() => {
      this.filtersService.setFilters({ ...DEFAULT_PEOPLE_FILTERS, ...this.filters.getRawValue() });
    });

    // 3) If filters are changed from another view (e.g., dashboards "Clear"), keep the form in sync.
    effect(() => {
      const shared = this.filtersService.filters();
      queueMicrotask(() => this.filters.setValue(shared, { emitEvent: false }));
    });

    // 4) Update dataSource when filteredPeople changes
    effect(() => {
      this.dataSource.data = this.filteredPeople();
    });
  }

  ngAfterViewInit(): void {
    // Attach sort after view initialization
    this.dataSource.sort = this.sort;
  }

  clearFilters(): void {
    this.filtersService.reset();
  }

  clearFilter(field: string): void {
    const currentFilters = this.filtersService.filters();
    this.filtersService.setFilters({
      ...currentFilters,
      [field]: ''
    });
  }

  getColumnLabel(col: string): string {
    return PERSON_COLUMNS.find(c => c.key === col)?.label ?? col;
  }

  addPerson(): void {
    const ref = this.dialog.open(PersonFormDialogComponent, {
      data: { mode: 'create' }
    });

    ref.afterClosed().subscribe(async (value: PersonFormValue | undefined) => {
      if (!value) return;
      try {
        await this.peopleService.upsertOne(value);
        this.snackBar.open('✓ Person added successfully', 'OK', {
          duration: 3000,
          panelClass: ['success-snackbar']
        });
      } catch (error) {
        this.snackBar.open('✗ Error adding person', 'OK', {
          duration: 3000,
          panelClass: ['error-snackbar']
        });
      }
    });
  }

  edit(person: PersonRecord): void {
    const { updatedAtIso, ...editable } = person;
    const ref = this.dialog.open(PersonFormDialogComponent, {
      data: { mode: 'edit', person: editable }
    });

    ref.afterClosed().subscribe(async (value: PersonFormValue | undefined) => {
      if (!value) return;
      try {
        // Enterprise ID is disabled in edit mode, so the original stays.
        await this.peopleService.upsertOne({ ...value, enterpriseId: person.enterpriseId });
        this.snackBar.open('✓ Person updated successfully', 'OK', {
          duration: 3000,
          panelClass: ['success-snackbar']
        });
      } catch (error) {
        this.snackBar.open('✗ Error updating person', 'OK', {
          duration: 3000,
          panelClass: ['error-snackbar']
        });
      }
    });
  }

  async remove(person: PersonRecord): Promise<void> {
    await this.peopleService.deleteByEnterpriseId(person.enterpriseId);
    this.snackBar.open('Person removed', 'OK', { duration: 2500 });
  }

  exportToExcel(): void {
    try {
      const data = this.filteredPeople();
      
      if (data.length === 0) {
        this.snackBar.open('No data to export', 'OK', { duration: 2000 });
        return;
      }

      // Prepare data for export: map column keys to labels and reorder columns
      const exportData = data.map((person) => {
        const row: Record<string, any> = {};
        PERSON_COLUMNS.forEach((col) => {
          row[col.label] = person[col.key];
        });
        return row;
      });

      // Create worksheet
      const worksheet = XLSX.utils.json_to_sheet(exportData);
      
      // Set column widths for better readability
      const columnWidths = PERSON_COLUMNS.map((col) => ({
        wch: Math.max(col.label.length, 15)
      }));
      worksheet['!cols'] = columnWidths;

      // Apply styling to the worksheet
      const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
      
      // Header row styling (purple theme)
      const headerStyle = {
        font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 12 },
        fill: { fgColor: { rgb: '6750A4' } },
        alignment: { horizontal: 'center', vertical: 'center' },
        border: {
          top: { style: 'thin', color: { rgb: '000000' } },
          bottom: { style: 'thin', color: { rgb: '000000' } },
          left: { style: 'thin', color: { rgb: '000000' } },
          right: { style: 'thin', color: { rgb: '000000' } }
        }
      };

      // Data row styling
      const dataStyle = {
        alignment: { vertical: 'center', wrapText: true },
        border: {
          top: { style: 'thin', color: { rgb: 'E0E0E0' } },
          bottom: { style: 'thin', color: { rgb: 'E0E0E0' } },
          left: { style: 'thin', color: { rgb: 'E0E0E0' } },
          right: { style: 'thin', color: { rgb: 'E0E0E0' } }
        }
      };

      // Alternating row style (light purple tint)
      const altRowStyle = {
        ...dataStyle,
        fill: { fgColor: { rgb: 'F3F0FF' } }
      };

      // Apply styles to cells
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const headerAddress = XLSX.utils.encode_cell({ r: 0, c: C });
        if (!worksheet[headerAddress]) continue;
        worksheet[headerAddress].s = headerStyle;
      }

      // Style data rows with alternating colors
      for (let R = range.s.r + 1; R <= range.e.r; ++R) {
        const isEvenRow = (R - 1) % 2 === 0;
        const rowStyle = isEvenRow ? dataStyle : altRowStyle;
        
        for (let C = range.s.c; C <= range.e.c; ++C) {
          const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
          if (!worksheet[cellAddress]) continue;
          worksheet[cellAddress].s = rowStyle;
        }
      }

      // Set row heights
      const rowHeights = [{ hpt: 25 }]; // Header row
      for (let i = 1; i <= data.length; i++) {
        rowHeights.push({ hpt: 20 }); // Data rows
      }
      worksheet['!rows'] = rowHeights;

      // Create workbook and add worksheet
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'People');

      // Generate filename with timestamp
      const timestamp = new Date().toISOString().split('T')[0];
      const filename = `people-tracker-${timestamp}.xlsx`;

      // Write the file with cell styles
      XLSX.writeFile(workbook, filename, { cellStyles: true });

      this.snackBar.open(`✓ Exported ${data.length} records to ${filename}`, 'OK', {
        duration: 3000,
        panelClass: ['success-snackbar']
      });
    } catch (error) {
      this.snackBar.open('✗ Error exporting data', 'OK', {
        duration: 3000,
        panelClass: ['error-snackbar']
      });
    }
  }
}
