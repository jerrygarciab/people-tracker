import { Injectable, effect, signal } from '@angular/core';
import { DEFAULT_PEOPLE_FILTERS, PeopleFilters } from '../models/people-filters.model';

const FILTERS_KEY = 'people-tracker.peopleFilters.v1';

function readFromStorage(): PeopleFilters {
  try {
    const raw = localStorage.getItem(FILTERS_KEY);
    if (!raw) return { ...DEFAULT_PEOPLE_FILTERS };
    const p = JSON.parse(raw) as Partial<PeopleFilters>;
    return {
      ...DEFAULT_PEOPLE_FILTERS,
      ...p
    };
  } catch {
    return { ...DEFAULT_PEOPLE_FILTERS };
  }
}

@Injectable({ providedIn: 'root' })
export class FiltersService {
  /** Shared filters used by both People table and Dashboards. */
  readonly filters = signal<PeopleFilters>(readFromStorage());

  constructor() {
    // Persist whenever filters change.
    effect(
      () => {
        const f = this.filters();
        localStorage.setItem(FILTERS_KEY, JSON.stringify(f));
      },
      { allowSignalWrites: true }
    );
  }

  setFilters(next: PeopleFilters): void {
    this.filters.set({ ...DEFAULT_PEOPLE_FILTERS, ...next });
  }

  patchFilters(patch: Partial<PeopleFilters>): void {
    this.filters.set({ ...this.filters(), ...patch });
  }

  reset(): void {
    this.filters.set({ ...DEFAULT_PEOPLE_FILTERS });
  }
}
