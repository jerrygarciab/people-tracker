# People Tracker (Angular + Material 3)

This repo is an MVP Angular app for tracking people across multiple clients and projects.

- **People view**: list + filter + edit/remove.
- **Manage view**: add manually or import from an Excel file.
- **Dashboards view**: create pie/column charts from your data and export chart tables to Excel.

> Data persistence uses **Supabase** (cloud PostgreSQL database) with **localStorage** as a fallback/cache.

## Quick start

1) Install Node.js (LTS recommended).
2) **Set up Supabase** - Follow the guide in [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md)
3) In this folder:

```bash
npm install
npm start
```

Then open the URL printed by the CLI (usually `http://localhost:4200`).

## Excel template

Row 1 headers:

- Name
- Enterprise ID
- Email
- Client
- Project
- Career Level
- Capability
- Practice
- People Lead
- Role ID
- Location
- Office

Required fields: **Name**, **Enterprise ID**, **Email**.

## Docs

See `docs/IMPLEMENTATION.md` for a detailed walkthrough.
