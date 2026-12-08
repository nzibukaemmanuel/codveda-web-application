import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { GraphqlService } from './graphql.service';

export type Role = 'USER' | 'ADMIN';
export interface Session { token: string; username: string; role: Role; exp: number }

const KEY = 'codveda.token';

function decode(token: string): Session | null {
  try {
    const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return p.exp * 1000 > Date.now() ? { token, username: p.sub, role: p.role, exp: p.exp } : null;
  } catch {
    return null;
  }
}

/**
 * Holds the JWT. It lives in localStorage so a refresh keeps you signed in; the trade-off is that
 * an XSS bug could read it, so keep the CSP strict and never render untrusted HTML.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private gql = inject(GraphqlService);
  private router = inject(Router);

  readonly session = signal<Session | null>(this.restore());
  readonly isLoggedIn = computed(() => this.session() !== null);
  readonly isAdmin = computed(() => this.session()?.role === 'ADMIN');
  readonly username = computed(() => this.session()?.username ?? '');

  private restore(): Session | null {
    const t = localStorage.getItem(KEY);
    const s = t ? decode(t) : null;
    if (!s) localStorage.removeItem(KEY);
    return s;
  }

  async login(username: string, password: string) {
    const r = await this.gql.request<{ login: { token: string } }>(
      `mutation($i: LoginInput!) { login(input: $i) { token } }`, { i: { username, password } });
    this.store(r.login.token);
  }

  async register(username: string, password: string) {
    const r = await this.gql.request<{ register: { token: string } }>(
      `mutation($i: RegisterInput!) { register(input: $i) { token } }`, { i: { username, password } });
    this.store(r.register.token);
  }

  logout() {
    localStorage.removeItem(KEY);
    this.session.set(null);
    this.router.navigateByUrl('/login');
  }

  private store(token: string) {
    const s = decode(token);
    if (!s) throw new Error('Received an invalid token');
    localStorage.setItem(KEY, token);
    this.session.set(s);
  }
}
