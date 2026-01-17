export interface PeopleFilters {
  search: string;
  client: string;
  project: string;
  careerLevel: string;
  capability: string;
  practice: string;
  peopleLead: string;
  roleId: string;
  location: string;
  office: string;
}

export const DEFAULT_PEOPLE_FILTERS: PeopleFilters = {
  search: '',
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
