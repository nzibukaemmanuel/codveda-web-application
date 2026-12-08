import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/guards';

// Every page is lazy-loaded so the first paint only downloads what the route needs.
export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./pages/login').then(m => m.Login) },
  { path: 'tasks', canActivate: [authGuard], loadComponent: () => import('./pages/tasks').then(m => m.Tasks) },
  { path: 'chat', canActivate: [authGuard], loadComponent: () => import('./pages/chat').then(m => m.Chat) },
  { path: 'admin', canActivate: [authGuard, adminGuard], loadComponent: () => import('./pages/admin').then(m => m.Admin) },
  { path: '', pathMatch: 'full', redirectTo: 'tasks' },
  { path: '**', redirectTo: 'tasks' },
];
