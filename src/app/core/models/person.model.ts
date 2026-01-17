export interface PersonRecord {
  name: string;
  enterpriseId: string;
  email: string;
  client: string;
  project: string;
  careerLevel: string;
  capability: string;
  practice: string;
  peopleLead: string;
  roleId: string;
  location: string; // where they live
  office: string;   // where deployed
  updatedAtIso: string;
}

export const PERSON_COLUMNS: Array<{ key: keyof PersonRecord; label: string }> = [
  { key: 'name', label: 'Name' },
  { key: 'enterpriseId', label: 'Enterprise ID' },
  { key: 'email', label: 'Email' },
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
