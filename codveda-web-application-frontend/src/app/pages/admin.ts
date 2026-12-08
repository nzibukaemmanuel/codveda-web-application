import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { GraphqlService } from '../core/graphql.service';

interface U { id: string; username: string; role: string; tasks: { status: string }[] }

@Component({
  selector: 'app-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-4 text-xl font-semibold">Users</h1>
    @if (error()) { <p class="text-rose-600">{{ error() }}</p> }
    <table class="w-full rounded bg-white text-left shadow-sm">
      <thead class="border-b text-sm text-slate-500"><tr><th class="p-2">User</th><th>Role</th><th>Tasks</th><th>Done</th></tr></thead>
      <tbody>
        @for (u of users(); track u.id) {
          <tr class="border-b last:border-0">
            <td class="p-2">{{ u.username }}</td><td>{{ u.role }}</td><td>{{ u.tasks.length }}</td><td>{{ done(u) }}</td>
          </tr>
        }
      </tbody>
    </table>`,
})
export class Admin implements OnInit {
  private gql = inject(GraphqlService);
  users = signal<U[]>([]);
  error = signal('');

  async ngOnInit() {
    try { this.users.set((await this.gql.request<{ users: U[] }>(`{ users { id username role tasks { status } } }`)).users); }
    catch (e) { this.error.set((e as Error).message); }
  }
  done(u: U) { return u.tasks.filter(t => t.status === 'DONE').length; }
}
