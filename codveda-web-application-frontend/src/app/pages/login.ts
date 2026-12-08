import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="mx-auto mt-16 max-w-sm space-y-4 rounded bg-white p-6 shadow" (ngSubmit)="submit()">
      <h1 class="text-xl font-semibold">{{ mode() === 'login' ? 'Sign in' : 'Create account' }}</h1>
      <input class="w-full rounded border p-2" name="u" placeholder="Username" autocomplete="username"
             [(ngModel)]="username" required minlength="3" />
      <input class="w-full rounded border p-2" name="p" type="password" placeholder="Password (min 8)"
             autocomplete="current-password" [(ngModel)]="password" required minlength="8" />
      @if (error()) { <p class="text-sm text-rose-600">{{ error() }}</p> }
      <button class="w-full rounded bg-indigo-600 p-2 text-white disabled:opacity-50" [disabled]="busy()">
        {{ mode() === 'login' ? 'Sign in' : 'Register' }}
      </button>
      <button type="button" class="w-full text-sm text-indigo-600"
              (click)="mode.set(mode() === 'login' ? 'register' : 'login'); error.set('')">
        {{ mode() === 'login' ? 'Need an account? Register' : 'Have an account? Sign in' }}
      </button>
    </form>`,
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);
  username = '';
  password = '';
  mode = signal<'login' | 'register'>('login');
  error = signal('');
  busy = signal(false);

  async submit() {
    this.busy.set(true);
    this.error.set('');
    try {
      await (this.mode() === 'login'
        ? this.auth.login(this.username, this.password)
        : this.auth.register(this.username, this.password));
      await this.router.navigateByUrl('/tasks');
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
