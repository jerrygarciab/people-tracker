import { ComponentFixture, TestBed, fakeAsync, tick, waitForAsync, flush } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { signal } from '@angular/core';
import * as XLSX from 'xlsx';

import { ManagePeopleComponent } from './manage.component';
import { PeopleService } from '../../core/services/people.service';
import { PersonRecord } from '../../core/models/person.model';

describe('ManagePeopleComponent', () => {
  let component: ManagePeopleComponent;
  let fixture: ComponentFixture<ManagePeopleComponent>;
  let mockPeopleService: jasmine.SpyObj<PeopleService>;
  let mockSnackBar: jasmine.SpyObj<MatSnackBar>;

  beforeEach(async () => {
    mockPeopleService = jasmine.createSpyObj('PeopleService', [
      'upsertOne',
      'upsertMany',
      'clearAll'
    ]);

    mockSnackBar = jasmine.createSpyObj('MatSnackBar', ['open']);

    await TestBed.configureTestingModule({
      imports: [
        ManagePeopleComponent,
        ReactiveFormsModule,
        BrowserAnimationsModule
      ],
      providers: [
        { provide: PeopleService, useValue: mockPeopleService },
        { provide: MatSnackBar, useValue: mockSnackBar }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ManagePeopleComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Form Initialization', () => {
    it('should initialize manualForm with all required fields', () => {
      expect(component.manualForm).toBeDefined();
      expect(component.manualForm.get('name')).toBeDefined();
      expect(component.manualForm.get('enterpriseId')).toBeDefined();
      expect(component.manualForm.get('email')).toBeDefined();
      expect(component.manualForm.get('client')).toBeDefined();
      expect(component.manualForm.get('project')).toBeDefined();
      expect(component.manualForm.get('careerLevel')).toBeDefined();
      expect(component.manualForm.get('capability')).toBeDefined();
      expect(component.manualForm.get('practice')).toBeDefined();
      expect(component.manualForm.get('peopleLead')).toBeDefined();
      expect(component.manualForm.get('roleId')).toBeDefined();
      expect(component.manualForm.get('location')).toBeDefined();
      expect(component.manualForm.get('office')).toBeDefined();
    });

    it('should have required validators on name, enterpriseId, and email', () => {
      const nameControl = component.manualForm.get('name');
      const enterpriseIdControl = component.manualForm.get('enterpriseId');
      const emailControl = component.manualForm.get('email');

      nameControl?.setValue('');
      enterpriseIdControl?.setValue('');
      emailControl?.setValue('');

      expect(nameControl?.hasError('required')).toBe(true);
      expect(enterpriseIdControl?.hasError('required')).toBe(true);
      expect(emailControl?.hasError('required')).toBe(true);
    });

    it('should have email validator on email field', () => {
      const emailControl = component.manualForm.get('email');
      
      emailControl?.setValue('invalid-email');
      expect(emailControl?.hasError('email')).toBe(true);
      
      emailControl?.setValue('valid@email.com');
      expect(emailControl?.hasError('email')).toBe(false);
    });
  });

  describe('Signals and Computed Values', () => {
    it('should initialize importPreview as empty array', () => {
      expect(component.importPreview()).toEqual([]);
    });

    it('should initialize importStats as null', () => {
      expect(component.importStats()).toBeNull();
    });

    it('should initialize selectedFileName as empty string', () => {
      expect(component.selectedFileName()).toBe('');
    });

    it('should compute hasPreview as false when importPreview is empty', () => {
      expect(component.hasPreview()).toBe(false);
    });

    it('should compute hasPreview as true when importPreview has items', () => {
      component.importPreview.set([
        {
          name: 'Test User',
          enterpriseId: 'test123',
          email: 'test@accenture.com',
          client: '',
          project: '',
          careerLevel: '',
          capability: '',
          practice: '',
          peopleLead: '',
          roleId: '',
          location: '',
          office: ''
        }
      ]);
      expect(component.hasPreview()).toBe(true);
    });

    it('should initialize capabilities signal', () => {
      const capabilities = component.capabilities();
      expect(capabilities.length).toBeGreaterThan(0);
      expect(capabilities).toContain('Enterprise Platforms');
      expect(capabilities).toContain('Data & AI');
    });
  });

  describe('Capability-Practice Mapping', () => {
    it('should update filtered practices when capability changes', () => {
      component.manualForm.get('capability')?.setValue('Enterprise Platforms');
      
      const practices = component.filteredPractices();
      expect(practices).toContain('Oracle');
      expect(practices).toContain('Salesforce');
      expect(practices).toContain('SAP');
    });

    it('should filter capabilities based on input', () => {
      component.manualForm.get('capability')?.setValue('data');
      
      const filtered = component.filteredCapabilities();
      expect(filtered.length).toBeGreaterThan(0);
    });

    it('should filter practices based on input when capability is selected', () => {
      component.manualForm.get('capability')?.setValue('Data & AI');
      component.manualForm.get('practice')?.setValue('data');
      
      const practices = component.filteredPractices();
      expect(practices.some(p => p.toLowerCase().includes('data'))).toBe(true);
    });
  });

  describe('addManual()', () => {
    it('should not submit if form is invalid', async () => {
      component.manualForm.patchValue({
        name: '',
        enterpriseId: '',
        email: ''
      });

      await component.addManual();

      expect(mockPeopleService.upsertOne).not.toHaveBeenCalled();
    });

    it('should mark form as touched when invalid', async () => {
      spyOn(component.manualForm, 'markAllAsTouched');
      
      component.manualForm.patchValue({
        name: '',
        enterpriseId: '',
        email: ''
      });

      await component.addManual();

      expect(component.manualForm.markAllAsTouched).toHaveBeenCalled();
    });

    it('should call peopleService.upsertOne with form values when valid', async () => {
      const formValue = {
        name: 'John Doe',
        enterpriseId: 'john123',
        email: 'john@accenture.com',
        client: 'Acme Corp',
        project: 'Project X',
        careerLevel: 'Senior',
        capability: 'Data & AI',
        practice: 'MS Data & AI',
        peopleLead: 'Jane Smith',
        roleId: 'DEV',
        location: 'New York',
        office: 'NYC Office'
      };

      component.manualForm.patchValue(formValue);
      mockPeopleService.upsertOne.and.resolveTo();

      await component.addManual();

      expect(mockPeopleService.upsertOne).toHaveBeenCalledWith(formValue);
    });

    it('should reset form after successful submission', async () => {
      component.manualForm.patchValue({
        name: 'John Doe',
        enterpriseId: 'john123',
        email: 'john@accenture.com'
      });

      mockPeopleService.upsertOne.and.resolveTo();

      await component.addManual();

      expect(component.manualForm.get('name')?.value).toBe('');
      expect(component.manualForm.get('enterpriseId')?.value).toBe('');
      expect(component.manualForm.get('email')?.value).toBe('');
    });
  });

  describe('clearAll()', () => {
    it('should call peopleService.clearAll', async () => {
      mockPeopleService.clearAll.and.resolveTo();

      await component.clearAll();

      expect(mockPeopleService.clearAll).toHaveBeenCalled();
    });

    it('should clear importPreview', async () => {
      component.importPreview.set([
        {
          name: 'Test',
          enterpriseId: 'test',
          email: 'test@test.com',
          client: '',
          project: '',
          careerLevel: '',
          capability: '',
          practice: '',
          peopleLead: '',
          roleId: '',
          location: '',
          office: ''
        }
      ]);

      mockPeopleService.clearAll.and.resolveTo();

      await component.clearAll();

      expect(component.importPreview()).toEqual([]);
    });

    it('should clear importStats', async () => {
      component.importStats.set({ rows: 10, invalid: 2 });
      mockPeopleService.clearAll.and.resolveTo();

      await component.clearAll();

      expect(component.importStats()).toBeNull();
    });
  });

  describe('onFileSelected()', () => {
    let mockFile: File;
    let mockEvent: Event;
    let mockInput: Partial<HTMLInputElement>;

    beforeEach(() => {
      // Create a simple Excel buffer for testing
      const ws = XLSX.utils.aoa_to_sheet([
        ['Name', 'Enterprise ID', 'Email'],
        ['John Doe', 'john123', 'john@accenture.com'],
        ['Jane Smith', 'jane456', 'jane@accenture.com']
      ]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });

      mockFile = new File([buffer], 'test.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });

      mockInput = {
        files: [mockFile] as any,
        value: 'test.xlsx'
      };

      mockEvent = {
        target: mockInput as HTMLInputElement
      } as unknown as Event;
    });

    it('should return early if no files selected', async () => {
      const emptyInput = { files: null };
      const emptyEvent = { target: emptyInput as HTMLInputElement } as unknown as Event;

      await component.onFileSelected(emptyEvent);

      expect(component.importPreview()).toEqual([]);
    });

    it('should set selected filename', async () => {
      await component.onFileSelected(mockEvent);

      expect(component.selectedFileName()).toBe('test.xlsx');
    });

    it('should parse Excel file and populate importPreview', async () => {
      await component.onFileSelected(mockEvent);

      const preview = component.importPreview();
      expect(preview.length).toBe(2);
      expect(preview[0].name).toBe('John Doe');
      expect(preview[0].enterpriseId).toBe('john123');
      expect(preview[0].email).toBe('john@accenture.com');
    });

    it('should update importStats with row counts', async () => {
      await component.onFileSelected(mockEvent);

      const stats = component.importStats();
      expect(stats).not.toBeNull();
      expect(stats!.rows).toBe(2);
      expect(stats!.invalid).toBe(0);
    });

    it('should auto-generate email if missing but enterpriseId exists', async () => {
      // Create Excel with missing email
      const ws = XLSX.utils.aoa_to_sheet([
        ['Name', 'Enterprise ID', 'Email'],
        ['John Doe', 'john123', '']
      ]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });

      const file = new File([buffer], 'test.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });

      mockInput.files = [file] as any;

      await component.onFileSelected(mockEvent);

      const preview = component.importPreview();
      expect(preview[0].email).toBe('john123@accenture.com');
    });

    it('should skip rows with missing required fields', async () => {
      const ws = XLSX.utils.aoa_to_sheet([
        ['Name', 'Enterprise ID', 'Email'],
        ['John Doe', 'john123', 'john@accenture.com'],
        ['', 'invalid', 'test@test.com'], // Missing name
        ['Valid User', 'valid123', 'valid@test.com']
      ]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });

      const file = new File([buffer], 'test.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });

      mockInput.files = [file] as any;

      await component.onFileSelected(mockEvent);

      const preview = component.importPreview();
      const stats = component.importStats();
      
      expect(preview.length).toBe(2);
      expect(stats!.invalid).toBe(1);
    });

    it('should reset file input after processing', async () => {
      await component.onFileSelected(mockEvent);

      expect(mockInput.value).toBe('');
    });

    it('should handle empty file gracefully', async () => {
      const ws = XLSX.utils.aoa_to_sheet([['Name', 'Enterprise ID', 'Email']]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });

      const file = new File([buffer], 'empty.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });

      mockInput.files = [file] as any;

      await component.onFileSelected(mockEvent);

      expect(component.importPreview()).toEqual([]);
      expect(component.importStats()).toEqual({ rows: 0, invalid: 0 });
    });

    it('should handle various header formats', async () => {
      const ws = XLSX.utils.aoa_to_sheet([
        ['Name', 'EnterpriseId', 'Email', 'Career Level', 'People Lead', 'Role ID'],
        ['John Doe', 'john123', 'john@test.com', 'Senior', 'Jane', 'DEV']
      ]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });

      const file = new File([buffer], 'test.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });

      mockInput.files = [file] as any;

      await component.onFileSelected(mockEvent);

      const preview = component.importPreview();
      expect(preview[0].enterpriseId).toBe('john123');
      expect(preview[0].careerLevel).toBe('Senior');
      expect(preview[0].peopleLead).toBe('Jane');
      expect(preview[0].roleId).toBe('DEV');
    });
  });

  describe('importNow()', () => {
    it('should return early if no preview rows', async () => {
      component.importPreview.set([]);

      await component.importNow();

      expect(mockPeopleService.upsertMany).not.toHaveBeenCalled();
    });

    it('should call peopleService.upsertMany with preview rows', async () => {
      const testData = [
        {
          name: 'John Doe',
          enterpriseId: 'john123',
          email: 'john@test.com',
          client: '',
          project: '',
          careerLevel: '',
          capability: '',
          practice: '',
          peopleLead: '',
          roleId: '',
          location: '',
          office: ''
        },
        {
          name: 'Jane Smith',
          enterpriseId: 'jane456',
          email: 'jane@test.com',
          client: '',
          project: '',
          careerLevel: '',
          capability: '',
          practice: '',
          peopleLead: '',
          roleId: '',
          location: '',
          office: ''
        }
      ];

      component.importPreview.set(testData);
      mockPeopleService.upsertMany.and.resolveTo({ inserted: 2, updated: 0 });

      await component.importNow();

      expect(mockPeopleService.upsertMany).toHaveBeenCalledWith(testData);
    });

    it('should clear importPreview after import', async () => {
      component.importPreview.set([
        {
          name: 'Test',
          enterpriseId: 'test',
          email: 'test@test.com',
          client: '',
          project: '',
          careerLevel: '',
          capability: '',
          practice: '',
          peopleLead: '',
          roleId: '',
          location: '',
          office: ''
        }
      ]);

      mockPeopleService.upsertMany.and.resolveTo({ inserted: 1, updated: 0 });

      await component.importNow();

      expect(component.importPreview()).toEqual([]);
    });
  });
});
