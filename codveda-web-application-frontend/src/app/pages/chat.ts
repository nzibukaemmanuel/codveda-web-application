import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../core/auth.service';
import { RealtimeService } from '../core/realtime.service';

@Component({
  selector: 'app-chat',
  imports: [FormsModule, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid gap-6 md:grid-cols-2">
      <section>
        <h2 class="mb-2 font-semibold">Chat</h2>
        <ul class="mb-3 h-72 space-y-1 overflow-y-auto rounded bg-white p-3 shadow-sm">
          @for (m of rt.chat(); track $index) {
            <li [class.text-indigo-700]="m.to">
              <span class="text-xs text-slate-400">{{ m.at | date: 'HH:mm' }}</span>
              <b> {{ m.from === auth.username() ? 'me' : m.from }}</b>
              @if (m.to) { <i class="text-xs"> → {{ m.to === auth.username() ? 'me' : m.to }} (private)</i> }:
              {{ m.text }}
            </li>
          } @empty { <li class="text-slate-400">No messages yet.</li> }
        </ul>
        @if (rt.error()) { <p class="mb-1 text-sm text-rose-600">{{ rt.error() }}</p> }
        <form class="flex gap-2" (ngSubmit)="send()">
          <input class="w-28 rounded border p-2" name="to" placeholder="To (all)" [(ngModel)]="to" maxlength="50" />
          <input class="flex-1 rounded border p-2" name="text" placeholder="Message" [(ngModel)]="text" maxlength="500" />
          <button class="rounded bg-indigo-600 px-3 text-white disabled:opacity-50" [disabled]="!rt.connected()">Send</button>
        </form>
      </section>
      <section>
        <h2 class="mb-2 font-semibold">Notifications</h2>
        <ul class="h-72 space-y-1 overflow-y-auto rounded bg-white p-3 shadow-sm">
          @for (n of rt.notifications(); track $index) {
            <li><span class="text-xs text-slate-400">{{ n.at | date: 'HH:mm:ss' }}</span> {{ n.message }}</li>
          } @empty { <li class="text-slate-400">Nothing yet. Task changes show up here live.</li> }
        </ul>
      </section>
    </div>`,
})
export class Chat {
  protected rt = inject(RealtimeService);
  protected auth = inject(AuthService);
  text = '';
  to = '';

  constructor() { this.rt.markRead(); this.rt.error.set(null); }

  send() {
    if (!this.text.trim()) return;
    this.rt.error.set(null);
    this.rt.send(this.text.trim(), this.to);
    this.text = '';
  }
}
