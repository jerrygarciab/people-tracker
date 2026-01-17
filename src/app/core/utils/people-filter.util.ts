import { PersonRecord } from '../models/person.model';
import { PeopleFilters } from '../models/people-filters.model';

/**
 * Single source of truth for filtering logic.
 *
 * Used by:
 * - People list view (table)
 * - Dashboards view (charts)
 */
export function applyPeopleFilters(people: PersonRecord[], filters: PeopleFilters): PersonRecord[] {
  const f = filters;
  const search = (f.search ?? '').trim().toLowerCase();

  const matchesExact = (value: string, filterValue: string) => {
    const fv = (filterValue ?? '').trim();
    return !fv || (value ?? '').trim() === fv;
  };

  return people.filter((p) => {
    const searchHit =
      !search ||
      [
        p.name,
        p.enterpriseId,
        p.email,
        p.client,
        p.project,
        p.careerLevel,
        p.capability,
        p.practice,
        p.peopleLead,
        p.roleId,
        p.location,
        p.office
      ]
        .join(' ')
        .toLowerCase()
        .includes(search);

    return (
      searchHit &&
      matchesExact(p.client, f.client) &&
      matchesExact(p.project, f.project) &&
      matchesExact(p.careerLevel, f.careerLevel) &&
      matchesExact(p.capability, f.capability) &&
      matchesExact(p.practice, f.practice) &&
      matchesExact(p.peopleLead, f.peopleLead) &&
      matchesExact(p.roleId, f.roleId) &&
      matchesExact(p.location, f.location) &&
      matchesExact(p.office, f.office)
    );
  });
}
