import { Injectable, computed, signal } from '@angular/core';
import { PersonRecord } from '../models/person.model';
import { SupabaseService } from './supabase.service';

const STORAGE_KEY = 'people-tracker.records.v1';

function nowIso(): string {
  return new Date().toISOString();
}

function normalizeId(id: string): string {
  return (id ?? '').trim();
}

@Injectable({ providedIn: 'root' })
export class PeopleService {
  // Initialize with empty array, will be loaded from Supabase asynchronously
  private readonly _records = signal<PersonRecord[]>([]);

  readonly records = computed(() => this._records());

  constructor(private supabaseService: SupabaseService) {
    // Load from Supabase on service initialization
    this.initializeFromSupabase();
  }

  async upsertMany(incoming: Array<Omit<PersonRecord, 'updatedAtIso'>>): Promise<{ inserted: number; updated: number }> {
    const current = this._records();
    const byId = new Map<string, PersonRecord>(current.map((p) => [normalizeId(p.enterpriseId), p]));

    let inserted = 0;
    let updated = 0;

    for (const raw of incoming) {
      const enterpriseId = normalizeId(raw.enterpriseId);
      if (!enterpriseId) continue;

      const next: PersonRecord = {
        ...raw,
        enterpriseId,
        updatedAtIso: nowIso()
      };

      if (byId.has(enterpriseId)) {
        byId.set(enterpriseId, next);
        updated++;
      } else {
        byId.set(enterpriseId, next);
        inserted++;
      }
    }

    const merged = Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
    this._records.set(merged);
    await this.persist();

    return { inserted, updated };
  }

  async upsertOne(person: Omit<PersonRecord, 'updatedAtIso'>): Promise<void> {
    await this.upsertMany([person]);
  }

  async deleteByEnterpriseId(enterpriseId: string): Promise<void> {
    const id = normalizeId(enterpriseId);
    if (!id) return;
    const next = this._records().filter((p) => normalizeId(p.enterpriseId) !== id);
    this._records.set(next);
    await this.persist();
  }

  async clearAll(): Promise<void> {
    this._records.set([]);
    localStorage.removeItem(STORAGE_KEY);
    await this.clearSupabase();
  }

  seedIfEmpty(): void {
    if (this._records().length > 0) return;

    this.upsertMany([
      {
        name: 'Alex Rivera',
        enterpriseId: 'E123456',
        email: 'alex.rivera@example.com',
        client: 'Acme Corp',
        project: 'Billing Revamp',
        careerLevel: 'L8',
        capability: 'Frontend',
        practice: 'Web',
        peopleLead: 'Jamie Lee',
        roleId: 'DEV-001',
        location: 'Monterrey, MX',
        office: 'Austin, TX'
      },
      {
        name: 'Sam Taylor',
        enterpriseId: 'E654321',
        email: 'sam.taylor@example.com',
        client: 'Globex',
        project: 'Mobile Portal',
        careerLevel: 'L9',
        capability: 'Fullstack',
        practice: 'Cloud',
        peopleLead: 'Morgan Chen',
        roleId: 'FS-014',
        location: 'Guadalajara, MX',
        office: 'Remote'
      }
    ]);
  }

  private async persist(): Promise<void> {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this._records()));
    // Also persist to Supabase asynchronously
    await this.persistToSupabase();
  }

  /**
   * Persist records to Supabase (asynchronous)
   */
  private async persistToSupabase(): Promise<void> {
    try {
      const records = this._records();
      const { error } = await this.supabaseService.client
        .from('people')
        .upsert(records, { onConflict: 'enterpriseId' });

      if (error) {
        console.error('Failed to persist to Supabase:', error);
      }
    } catch (error) {
      console.error('Failed to persist to Supabase:', error);
    }
  }

  /**
   * Load records from localStorage (synchronous)
   */
  private load(): PersonRecord[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as PersonRecord[];
      if (!Array.isArray(parsed)) return [];
      return parsed;
    } catch {
      return [];
    }
  }

  /**
   * Load records from Supabase (asynchronous)
   */
  async loadFromSupabase(): Promise<PersonRecord[]> {
    try {
      const { data, error } = await this.supabaseService.client
        .from('people')
        .select('*')
        .order('name', { ascending: true });

      if (error) {
        console.error('Failed to load from Supabase:', error);
        return [];
      }

      return (data as PersonRecord[]) || [];
    } catch (error) {
      console.error('Failed to load from Supabase:', error);
      return [];
    }
  }

  /**
   * Initialize records from Supabase (useful on app startup)
   */
  async initializeFromSupabase(): Promise<void> {
    try {
      const records = await this.loadFromSupabase();
      if (records.length > 0) {
        this._records.set(records);
        // Sync to localStorage as cache
        localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      } else {
        // Try loading from localStorage as fallback
        const localRecords = this.load();
        if (localRecords.length > 0) {
          this._records.set(localRecords);
        }
      }
    } catch (error) {
      console.error('Failed to initialize from Supabase:', error);
      // Fallback to localStorage
      const localRecords = this.load();
      if (localRecords.length > 0) {
        this._records.set(localRecords);
      }
    }
  }

  /**
   * Clear Supabase data
   */
  async clearSupabase(): Promise<void> {
    try {
      const { error } = await this.supabaseService.client
        .from('people')
        .delete()
        .neq('enterpriseId', ''); // Delete all records

      if (error) {
        console.error('Failed to clear Supabase:', error);
      }
    } catch (error) {
      console.error('Failed to clear Supabase:', error);
    }
  }

  /**
   * Debug method to inspect storage contents
   */
  async debug(): Promise<void> {
    console.log('=== LocalStorage ===');
    const localStorageData = this.load();
    console.log(`Records count: ${localStorageData.length}`);
    console.log('Data:', localStorageData);

    console.log('\n=== Supabase ===');
    const supabaseData = await this.loadFromSupabase();
    console.log(`Records count: ${supabaseData.length}`);
    console.log('Data:', supabaseData);

    console.log('\n=== Current Signal State ===');
    console.log(`Records in memory: ${this._records().length}`);
    console.log('Data:', this._records());
  }
}
