import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { debounceTime } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { GraphqlService } from '../core/graphql.service';
import { RealtimeService } from '../core/realtime.service';

type Status = 'TODO' | 'IN_PROGRESS' | 'DONE';
interface Task { id: string; title: string; description: string | null; status: Status; createdAt: string; owner: { username: string } }
interface Page { items: Task[]; page: number; totalItems: number; totalPages: number }

// Ask only for the fields the list shows (the point of GraphQL); owner is batch-loaded server-side.
const LIST = `query($s: TaskStatus, $p: Int) { tasks(status: $s, page: $p, size: 10) {
  items { id title description status createdAt owner { username } } page totalItems totalPages } }`;

@Component({
  selector: 'app-tasks',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-4 text-xl font-semibold">{{ auth.isAdmin() ? 'All tasks' : 'My tasks' }}</h1>
    <form class="mb-4 flex gap-2" (ngSubmit)="create()">
      <input class="flex-1 rounded border p-2" name="t" placeholder="New task title" [(ngModel)]="title" required maxlength="255" />
      <button class="rounded bg-indigo-600 px-4 text-white">Add</button>
    </form>
    <div class="mb-3 flex items-center gap-2 text-sm">
      Filter:
      <select class="rounded border p-1" [ngModel]="filter()" (ngModelChange)="setFilter($event)">
        <option value="">All</option><option>TODO</option><option>IN_PROGRESS</option><option>DONE</option>
      </select>
      <span class="ml-auto text-slate-500">{{ data()?.totalItems ?? 0 }} total</span>
    </div>
    @if (error()) { <p class="mb-2 text-rose-600">{{ error() }}</p> }
    <ul class="space-y-2">
      @for (t of data()?.items; track t.id) {
        <li class="flex items-center gap-3 rounded bg-white p-3 shadow-sm">
          <div class="flex-1">
            <div [class.line-through]="t.status === 'DONE'">{{ t.title }}</div>
            @if (auth.isAdmin()) { <div class="text-xs text-slate-500">owner: {{ t.owner.username }}</div> }
          </div>
          <select class="rounded border p-1 text-sm" [ngModel]="t.status" (ngModelChange)="setStatus(t, $event)">
            <option>TODO</option><option>IN_PROGRESS</option><option>DONE</option>
          </select>
          <button class="text-rose-600" (click)="remove(t)" aria-label="Delete task">✕</button>
        </li>
      } @empty { <li class="text-slate-500">No tasks.</li> }
    </ul>
    @if ((data()?.totalPages ?? 0) > 1) {
      <div class="mt-4 flex items-center justify-center gap-3">
        <button class="rounded border px-3 py-1 disabled:opacity-40" [disabled]="page() === 0" (click)="go(page() - 1)">Prev</button>
        <span class="text-sm">{{ page() + 1 }} / {{ data()?.totalPages }}</span>
        <button class="rounded border px-3 py-1 disabled:opacity-40" [disabled]="page() + 1 >= (data()?.totalPages ?? 0)" (click)="go(page() + 1)">Next</button>
      </div>
    }`,
})
export class Tasks implements OnInit {
  protected auth = inject(AuthService);
  private gql = inject(GraphqlService);
  private rt = inject(RealtimeService);

  title = '';
  data = signal<Page | null>(null);
  page = signal(0);
  filter = signal<Status | ''>('');
  error = signal('');

  constructor() {
    // Server pushes (even bursts of them) collapse into a single refetch.
    this.rt.taskChanged.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(() => this.load());
  }

  ngOnInit() { this.load(); }

  async load(): Promise<void> {
    try {
      const r = await this.gql.request<{ tasks: Page }>(LIST, { s: this.filter() || null, p: this.page() });
      if (r.tasks.items.length === 0 && this.page() > 0) { this.page.set(Math.max(0, r.tasks.totalPages - 1)); return this.load(); }
      this.data.set(r.tasks);
      this.error.set('');
    } catch (e) { this.error.set((e as Error).message); }
  }

  setFilter(f: Status | '') { this.filter.set(f); this.page.set(0); this.load(); }
  go(p: number) { this.page.set(p); this.load(); }

  async create() {
    if (!this.title.trim()) return;
    await this.run(`mutation($i: CreateTaskInput!) { createTask(input: $i) { id } }`, { i: { title: this.title.trim() } });
    this.title = '';
  }
  setStatus(t: Task, status: Status) {
    return this.run(`mutation($id: ID!, $i: UpdateTaskInput!) { updateTask(id: $id, input: $i) { id } }`, { id: t.id, i: { status } });
  }
  remove(t: Task) { return this.run(`mutation($id: ID!) { deleteTask(id: $id) }`, { id: t.id }); }

  // The websocket event triggers the reload, so mutations don't also refetch (no double fetch).
  // If the socket is down we refetch ourselves so the UI never goes stale.
  private async run(q: string, v: Record<string, unknown>) {
    try {
      await this.gql.request(q, v);
      if (!this.rt.connected()) await this.load();
    } catch (e) { this.error.set((e as Error).message); }
  }
}
