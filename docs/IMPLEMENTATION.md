# Implementation walkthrough

This document explains what the project contains and why.

## 1) App architecture

### Pages (routes)
- `/people`: main list and filters
- `/manage`: manual entry + Excel import
- `/dashboards`: chart builder (pie/column) + Excel export

The router is configured in `src/app/app.routes.ts` and bootstrapped via `bootstrapApplication` in `src/main.ts`.

### Data model
The central model is `PersonRecord` in:
- `src/app/core/models/person.model.ts`

Fields match your requirements:
- Name, Enterprise ID, Email
- Client, Project
- Career Level, Capability, Practice
- People Lead, Role ID
- Location (where they live), Office (where deployed)

### Data storage (MVP)
For speed, this MVP uses a single client-side service:
- `src/app/core/services/people.service.ts`

It:
- Stores the list in an Angular **signal**
- Persists to `localStorage` on every change
- Uses `enterpriseId` as a **primary key** (upsert behavior)

That means Excel imports and manual edits will update existing records by Enterprise ID.

## 2) UI & Material Design 3

Material 3 theming is configured in:
- `src/styles.scss`

This uses the modern Angular Material theming API (`mat.define-theme`) and emits component themes with `mat.all-component-themes($theme)`.

The app shell is a simple M3 toolbar + router outlet:
- `src/app/app.component.*`

## 3) Shared filter state (People + Dashboards)

The app keeps a **single filter state** that is shared across pages:
- the People table uses it to filter rows
- the Dashboards page uses it to filter the dataset before aggregating charts

Files:
- `src/app/core/models/people-filters.model.ts` (type + defaults)
- `src/app/core/services/filters.service.ts` (signal + localStorage persistence)
- `src/app/core/utils/people-filter.util.ts` (single source of truth for the filtering algorithm)

How it works:
1) `FiltersService` holds a `signal<PeopleFilters>` and persists it to localStorage.
2) Both pages call `applyPeopleFilters(people, filters)` so the logic is identical.
3) The People page has the actual form UI; the Dashboards page *reads* the filters and offers a "Clear filters" shortcut.

## 4) People view (list + filters)

Location:
- `src/app/features/people/people-list/*`

Key ideas:
- A `FormGroup` holds all filter values.
- The form is synchronized with `FiltersService` (two-way):
  - on page load, the form initializes from the shared state
  - on any change, it writes back to `FiltersService`
- A `computed()` derives `filteredPeople` by calling `applyPeopleFilters(...)`.
- Dropdown options are derived dynamically from the current dataset.

Actions:
- **Add** opens a dialog with a form.
- **Edit** opens the same dialog. Enterprise ID is disabled to avoid changing the primary key.
- **Delete** removes by Enterprise ID.

Dialog component:
- `src/app/shared/person-form-dialog.component.*`

## 5) Manage view (manual + Excel import)

Location:
- `src/app/features/manage/*`

### Manual tab
- Uses a reactive form with basic validation.
- Calls `peopleService.upsertOne()`.

### Import Excel tab
- Uses the `xlsx` npm library.
- Reads the first sheet.
- Uses row 1 as headers, mapped case-insensitively.
- Skips rows missing required fields (Name, Enterprise ID, Email).
- Shows a preview table.
- Imports using `peopleService.upsertMany()`.

Header mapping logic is in `manage.component.ts` via a `HEADER_MAP`.

## 6) How you can extend it next

If you want to grow this into a production app, the usual steps are:

1) **Backend API + database**
   - Replace localStorage with a REST/GraphQL API.
   - Add auth and per-project permissions.

2) **Server-side filtering**
   - Useful when you have thousands of people.

3) **Better Excel mapping UI**
   - A step that lets you map columns instead of assuming headers.

4) **Audit log**
   - Keep who changed what and when (this MVP only stores `updatedAtIso`).

## 7) Dashboards view (charts + Excel export)

Route:
- `/dashboards`

Files:
- `src/app/features/dashboards/dashboards.component.*`
- `src/app/features/dashboards/widget-dialog.component.*`

What it does:
- Lets you create multiple **dashboard widgets**.
- Each widget can be configured as either:
  - **Pie chart** (show all categories)
  - **Column chart** (Top N categories)
- Each widget groups the People dataset by a selected field:
  - Client, Project, Career Level, Capability, Practice, People Lead, Role ID, Location, Office

How it works:
- Widget configurations are stored in `localStorage` (`people-tracker.dashboards.v1`).
- Charts are rendered with **Chart.js** using `<canvas>` elements.
- Aggregation is computed as *counts of people per category* ("Unknown" is used for empty values).

Filtering behavior:
- The dashboards do **not** aggregate over all people by default.
- Instead, they first run the dataset through the same shared filters as the People view (`FiltersService` + `applyPeopleFilters`).
- The subtitle at the top shows: "Showing X of Y" to make it obvious when filters are restricting the dataset.

Excel export:
- Each widget has a "Download Excel" action that exports its aggregated table.
- The page-level "Download all" button exports all widgets into a single workbook (one sheet per widget).
