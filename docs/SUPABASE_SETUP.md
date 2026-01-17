# Supabase Setup Guide

This guide will help you set up Supabase for the People Tracker application.

## Prerequisites

- A Supabase account (sign up at https://supabase.com)
- Access to your project environment variables

## Step 1: Create a Supabase Project

1. Go to https://supabase.com and sign in
2. Click "New Project"
3. Choose your organization
4. Fill in the project details:
   - **Name**: Choose a name (e.g., "people-tracker")
   - **Database Password**: Generate a strong password (save it securely)
   - **Region**: Choose the closest region to your users
5. Click "Create new project"
6. Wait for the project to be provisioned (this takes 1-2 minutes)

## Step 2: Create the Database Table

1. In your Supabase project dashboard, go to **Table Editor**
2. Click **"New table"**
3. Create a table with the following configuration:

**Table name**: `people`

**Columns**:

| Column Name    | Type      | Default Value        | Primary | Nullable | Unique |
|---------------|-----------|----------------------|---------|----------|--------|
| enterpriseId  | text      | -                    | ✓       | ✗        | ✓      |
| name          | text      | -                    | ✗       | ✗        | ✗      |
| email         | text      | -                    | ✗       | ✗        | ✗      |
| client        | text      | -                    | ✗       | ✗        | ✗      |
| project       | text      | -                    | ✗       | ✗        | ✗      |
| careerLevel   | text      | -                    | ✗       | ✗        | ✗      |
| capability    | text      | -                    | ✗       | ✗        | ✗      |
| practice      | text      | -                    | ✗       | ✗        | ✗      |
| peopleLead    | text      | -                    | ✗       | ✗        | ✗      |
| roleId        | text      | -                    | ✗       | ✗        | ✗      |
| location      | text      | -                    | ✗       | ✗        | ✗      |
| office        | text      | -                    | ✗       | ✗        | ✗      |
| updatedAtIso  | text      | -                    | ✗       | ✗        | ✗      |

4. Disable Row Level Security (RLS) for development:
   - Uncheck "Enable Row Level Security (RLS)"
   - **Note**: For production, you should enable RLS and create appropriate policies

**Alternative: Using SQL Editor**

You can also create the table using SQL:

```sql
CREATE TABLE people (
  "enterpriseId" TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  client TEXT NOT NULL,
  project TEXT NOT NULL,
  "careerLevel" TEXT NOT NULL,
  capability TEXT NOT NULL,
  practice TEXT NOT NULL,
  "peopleLead" TEXT NOT NULL,
  "roleId" TEXT NOT NULL,
  location TEXT NOT NULL,
  office TEXT NOT NULL,
  "updatedAtIso" TEXT NOT NULL
);

-- Disable RLS for development (enable for production)
ALTER TABLE people DISABLE ROW LEVEL SECURITY;
```

## Step 3: Get Your API Credentials

1. In your Supabase project dashboard, go to **Settings** → **API**
2. You'll find two important values:

   - **Project URL**: Something like `https://xxxxxxxxxxxxx.supabase.co`
   - **anon/public key**: A long string starting with `eyJ...`

3. Copy these values - you'll need them for the next step

## Step 4: Configure Your Application

1. Open `src/environments/environment.ts` (for development)
2. Replace the placeholder values:

```typescript
export const environment = {
  production: false,
  supabase: {
    url: 'https://xxxxxxxxxxxxx.supabase.co',  // Your Project URL
    anonKey: 'eyJ...'  // Your anon/public key
  }
};
```

3. Open `src/environments/environment.prod.ts` (for production)
4. Replace the placeholder values with the same credentials:

```typescript
export const environment = {
  production: true,
  supabase: {
    url: 'https://xxxxxxxxxxxxx.supabase.co',  // Your Project URL
    anonKey: 'eyJ...'  // Your anon/public key
  }
};
```

## Step 5: Test the Integration

1. Start your development server:
   ```bash
   npm start
   ```

2. Open the application in your browser (usually http://localhost:4200)

3. Test the following operations:
   - **Add a person**: Go to "Manage" and add a person manually
   - **Verify in Supabase**: Check your Supabase Table Editor to see the new record
   - **Edit a person**: Go to "People" and edit a person
   - **Delete a person**: Delete a person from the People list
   - **Import from Excel**: Upload an Excel file in the Manage section

4. All data should now be persisted in Supabase and synchronized across devices/browsers

## Step 6: Enable Row Level Security (Production)

For production deployments, you should enable Row Level Security:

1. In Supabase, go to **Authentication** → **Policies**
2. Enable RLS on the `people` table
3. Create policies based on your security requirements

Example policy for public read access:

```sql
-- Enable RLS
ALTER TABLE people ENABLE ROW LEVEL SECURITY;

-- Policy: Allow anyone to read all records
CREATE POLICY "Allow public read access"
ON people FOR SELECT
TO public
USING (true);

-- Policy: Allow anyone to insert records
CREATE POLICY "Allow public insert access"
ON people FOR INSERT
TO public
WITH CHECK (true);

-- Policy: Allow anyone to update records
CREATE POLICY "Allow public update access"
ON people FOR UPDATE
TO public
USING (true);

-- Policy: Allow anyone to delete records
CREATE POLICY "Allow public delete access"
ON people FOR DELETE
TO public
USING (true);
```

**Note**: These policies allow unrestricted access. For production, you should implement proper authentication and authorization.

## Troubleshooting

### "Failed to fetch" or CORS errors
- Check that your Supabase URL and anon key are correct
- Verify that the `people` table exists
- Check browser console for detailed error messages

### "Cannot read properties of undefined"
- Ensure environment files are properly configured
- Restart your development server after changing environment files

### Data not appearing in Supabase
- Check the browser console for errors
- Verify Row Level Security policies if RLS is enabled
- Check the Network tab to see if API calls are being made

### localStorage fallback
The application maintains localStorage as a fallback/cache. If Supabase is unavailable:
- Data is still saved to localStorage
- Data will sync to Supabase when connection is restored
- Check the console for "Falling back to localStorage" messages

## Migration from localforage

If you have existing data in localforage (IndexedDB):

1. Export your data to Excel before switching to Supabase
2. After setting up Supabase, import the Excel file
3. Your data will be uploaded to Supabase
4. You can now uninstall localforage: `npm uninstall localforage`

## Additional Resources

- [Supabase Documentation](https://supabase.com/docs)
- [Supabase JavaScript Client](https://supabase.com/docs/reference/javascript/introduction)
- [Row Level Security Guide](https://supabase.com/docs/guides/auth/row-level-security)
