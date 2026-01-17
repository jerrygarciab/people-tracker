import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'people'
  },
  {
    path: 'people',
    loadComponent: () =>
      import('./features/people/people-list/people-list.component').then((m) => m.PeopleListComponent)
  },
  {
    path: 'manage',
    loadComponent: () =>
      import('./features/manage/manage.component').then((m) => m.ManagePeopleComponent)
  },
  {
    path: 'dashboards',
    loadComponent: () =>
      import('./features/dashboards/dashboards.component').then((m) => m.DashboardsComponent)
  },
  {
    path: '**',
    redirectTo: 'people'
  }
];
