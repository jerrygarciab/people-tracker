import { Component, Inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { PersonRecord } from '../core/models/person.model';

export type PersonFormValue = Omit<PersonRecord, 'updatedAtIso'>;

@Component({
  selector: 'app-person-form-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule
  ],
  templateUrl: './person-form-dialog.component.html',
  styleUrl: './person-form-dialog.component.scss'
})
export class PersonFormDialogComponent {
  readonly form = this.fb.nonNullable.group({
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

  constructor(
    private readonly fb: FormBuilder,
    private readonly dialogRef: MatDialogRef<PersonFormDialogComponent, PersonFormValue | undefined>,
    @Inject(MAT_DIALOG_DATA) public readonly data: { mode: 'create' | 'edit'; person?: PersonFormValue }
  ) {
    if (data.person) {
      this.form.patchValue(data.person);
      if (data.mode === 'edit') {
        // Enterprise ID is the primary key in this MVP.
        this.form.controls.enterpriseId.disable();
      }
    }
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    this.dialogRef.close(raw);
  }

  cancel(): void {
    this.dialogRef.close(undefined);
  }
}
