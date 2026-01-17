import { Injectable, signal } from '@angular/core';

type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'people-tracker.theme-mode';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly themeMode = signal<ThemeMode>(this.loadTheme());

  readonly isDarkMode = signal(this.themeMode() === 'dark');

  constructor() {
    // Listen to theme changes and update the DOM
    this.applyTheme(this.themeMode());
  }

  /**
   * Load theme from localStorage or default to 'light'
   */
  private loadTheme(): ThemeMode {
    const stored = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
    if (stored && ['light', 'dark'].includes(stored)) {
      return stored;
    }

    // Check system preference
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }

    return 'light';
  }

  /**
   * Toggle between light and dark mode
   */
  toggleTheme(): void {
    const newMode: ThemeMode = this.themeMode() === 'light' ? 'dark' : 'light';
    this.setTheme(newMode);
  }

  /**
   * Set theme explicitly
   */
  setTheme(mode: ThemeMode): void {
    this.themeMode.set(mode);
    this.isDarkMode.set(mode === 'dark');
    this.applyTheme(mode);
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  }

  /**
   * Apply theme to the DOM
   */
  private applyTheme(mode: ThemeMode): void {
    const html = document.documentElement;
    if (mode === 'dark') {
      html.classList.add('dark-mode');
    } else {
      html.classList.remove('dark-mode');
    }
  }

  /**
   * Get current theme mode
   */
  getTheme(): ThemeMode {
    return this.themeMode();
  }
}
