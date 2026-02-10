import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import * as XLSX from 'xlsx';

import { PersonRecord } from '../../core/models/person.model';
import { PeopleService } from '../../core/services/people.service';

type PersonDraft = Omit<PersonRecord, 'updatedAtIso'>;

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

const HEADER_MAP: Record<string, keyof PersonDraft> = {
  'name': 'name',
  'enterprise id': 'enterpriseId',
  'enterpriseid': 'enterpriseId',
  'email': 'email',
  'client': 'client',
  'project': 'project',
  'career level': 'careerLevel',
  'careerlevel': 'careerLevel',
  'capability': 'capability',
  'practice': 'practice',
  'people lead': 'peopleLead',
  'peoplelead': 'peopleLead',
  'role id': 'roleId',
  'roleid': 'roleId',
  'role': 'roleId',
  'roles': 'roleId',
  'location': 'location',
  'office': 'office'
};

@Component({
  selector: 'app-manage-people',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatTabsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatSnackBarModule,
    MatAutocompleteModule
  ],
  templateUrl: './manage.component.html',
  styleUrl: './manage.component.scss'
})
export class ManagePeopleComponent {
  readonly manualForm = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    enterpriseId: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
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

  readonly importPreview = signal<PersonDraft[]>([]);
  readonly importStats = signal<{ rows: number; invalid: number } | null>(null);
  readonly selectedFileName = signal<string>('');

  readonly previewColumns = signal<Array<keyof PersonDraft>>([
    'name',
    'enterpriseId',
    'email',
    'client',
    'project',
    'careerLevel',
    'capability',
    'practice',
    'peopleLead',
    'roleId',
    'location',
    'office'
  ]);

  readonly hasPreview = computed(() => this.importPreview().length > 0);

  // Capability to Practices mapping
  private readonly capabilityPracticesMap = new Map<string, string[]>([
    [
      'Enterprise Platforms',
      ['Oracle', 'Salesforce', 'SAP', 'Workday', 'MS Business Apps']
    ],
    [
      'Data & AI',
      ['MS Data & AI', 'Data & Analytics']
    ],
    [
      'Cloud First & Infrastructure Eng',
      ['DevOps', 'MS Cloud Security', 'Service Now', 'Infrastructure']
    ],
    [
      'Software & Platform Engineering',
      ['Backend Engineering', 'QE', 'Front End Engineering', 'IX', 'MS Platform/App Dev', 'P&PES', 'Mobility Services', 'XD', 'RPA', 'CCM']
    ],
    [
      'Engineering Management',
      ['PPM', 'Agile', 'Business Analys', 'Tech Adoption']
    ]
  ]);

  readonly capabilities = signal<string[]>(Array.from(this.capabilityPracticesMap.keys()));

  // Filtered options for autocomplete
  readonly filteredCapabilities = signal<string[]>(this.capabilities());
  readonly filteredPractices = signal<string[]>([]);

  constructor(
    private readonly fb: FormBuilder,
    private readonly peopleService: PeopleService,
    private readonly snackBar: MatSnackBar
  ) {
    // Listen to capability input changes
    this.manualForm.get('capability')?.valueChanges.subscribe((value) => {
      this.filteredCapabilities.set(this.filterOptions(value, this.capabilities()));
      this.updatePracticesForCapability(value);
    });

    // Listen to practice input changes
    this.manualForm.get('practice')?.valueChanges.subscribe((value) => {
      const availablePractices = this.capabilityPracticesMap.get(
        this.manualForm.get('capability')?.value || ''
      ) || [];
      this.filteredPractices.set(this.filterOptions(value, availablePractices));
    });

    // Initialize practices for default/empty capability
    this.updatePracticesForCapability('');
  }

  /**
   * Update available practices based on selected capability
   */
  private updatePracticesForCapability(capability: string): void {
    const practices = this.capabilityPracticesMap.get(capability) || [];
    this.filteredPractices.set(practices);
  }

  /**
   * Filter options based on search input
   */
  private filterOptions(searchValue: string, options: string[]): string[] {
    if (!searchValue) return options;
    const lowerValue = searchValue.toLowerCase();
    return options.filter((option) => option.toLowerCase().includes(lowerValue));
  }

  async addManual(): Promise<void> {
    if (this.manualForm.invalid) {
      this.manualForm.markAllAsTouched();
      return;
    }

    try {
      await this.peopleService.upsertOne(this.manualForm.getRawValue());
      this.manualForm.reset({
        name: '',
        enterpriseId: '',
        email: '',
        client: '',
        project: '',
        careerLevel: '',
        capability: '',
        practice: '',
        peopleLead: '',
        roleId: '',
        location: '',
        office: ''
      });

      this.snackBar.open('✓ Person saved successfully', 'OK', {
        duration: 3000,
        panelClass: ['success-snackbar']
      });
    } catch (error) {
      this.snackBar.open('✗ Error saving person', 'OK', {
        duration: 3000,
        panelClass: ['error-snackbar']
      });
    }
  }

  async clearAll(): Promise<void> {
    await this.peopleService.clearAll();
    this.importPreview.set([]);
    this.importStats.set(null);
    this.snackBar.open('All records cleared', 'OK', { duration: 2500 });
  }

  async onFileSelected(evt: Event): Promise<void> {
    const input = evt.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];
    this.selectedFileName.set(file.name);
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];

    // Read as a 2D array so we can map headers ourselves.
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });

    if (rows.length < 2) {
      this.importPreview.set([]);
      this.importStats.set({ rows: 0, invalid: 0 });
      this.snackBar.open('The file seems empty.', 'OK', { duration: 3000 });
      return;
    }

    const headerRow = rows[0].map(normalizeHeader);
    const colIndexToField = new Map<number, keyof PersonDraft>();

    headerRow.forEach((h, idx) => {
      const field = HEADER_MAP[h];
      if (field) {
        colIndexToField.set(idx, field);
      }
    });

    const drafts: PersonDraft[] = [];
    let invalid = 0;

    for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {
      const r = rows[rowIndex];
      const draft: PersonDraft = {
        name: '',
        enterpriseId: '',
        email: '',
        client: '',
        project: '',
        careerLevel: '',
        capability: '',
        practice: '',
        peopleLead: '',
        roleId: '',
        location: '',
        office: ''
      };

      for (let i = 0; i < r.length; i++) {
        const field = colIndexToField.get(i);
        if (!field) continue;
        (draft[field] as string) = String(r[i] ?? '').trim();
      }

      // Auto-generate email if missing but enterpriseId exists
      if (!draft.email && draft.enterpriseId) {
        draft.email = `${draft.enterpriseId}@accenture.com`;
      }

      if (!draft.enterpriseId || !draft.name || !draft.email) {
        invalid++;
        continue;
      }

      drafts.push(draft);
    }

    this.importPreview.set(drafts);
    this.importStats.set({ rows: drafts.length, invalid });

    this.snackBar.open(`Loaded preview: ${drafts.length} rows (${invalid} skipped)`, 'OK', { duration: 3500 });

    // Reset file input so the same file can be re-selected.
    input.value = '';
  }

  async importNow(): Promise<void> {
    const rows = this.importPreview();
    if (rows.length === 0) return;

    const result = await this.peopleService.upsertMany(rows);
    this.importPreview.set([]);

    this.snackBar.open(
      `Import complete: ${result.inserted} inserted, ${result.updated} updated`,
      'OK',
      { duration: 4500 }
    );
  }
}
