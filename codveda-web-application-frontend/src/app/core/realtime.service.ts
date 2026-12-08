import { Injectable, effect, inject, signal } from '@angular/core';
import { Client } from '@stomp/stompjs';
import { Subject } from 'rxjs';
import { AuthService } from './auth.service';

export interface TaskEvent { type: string; taskId: number; message: string; at: string }
export interface ChatMessage { from: string; to: string | null; text: string; at: string }

const MAX_KEPT = 100;

/**
 * One STOMP connection per signed-in user, opened/closed as the session changes.
 * Subscriptions: /user/queue/notifications (task events for me), /user/queue/messages (private chat),
 * /topic/chat (public room), /user/queue/errors (server-side rejections of my messages).
 */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private auth = inject(AuthService);
  private client: Client | null = null;

  readonly connected = signal(false);
  readonly notifications = signal<TaskEvent[]>([]);
  readonly unread = signal(0);
  readonly chat = signal<ChatMessage[]>([]);
  readonly error = signal<string | null>(null);
  /** Emits when one of my tasks changed (any tab, or an admin acted on it). */
  readonly taskChanged = new Subject<TaskEvent>();

  constructor() {
    effect(() => {
      const s = this.auth.session();
      this.disconnect();
      if (s) this.connect(s.token);
    });
  }

  send(text: string, to?: string) {
    this.client?.publish({
      destination: '/app/chat',
      body: JSON.stringify({ text, to: to?.trim() || null }),
      headers: { 'content-type': 'application/json' },
    });
  }

  markRead() { this.unread.set(0); }

  private connect(token: string) {
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const client = new Client({
      brokerURL: `${scheme}://${location.host}/ws`,
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
    });
    client.onConnect = () => {
      this.connected.set(true);
      client.subscribe('/user/queue/notifications', m => {
        const e: TaskEvent = JSON.parse(m.body);
        this.notifications.update(l => [e, ...l].slice(0, MAX_KEPT));
        this.unread.update(n => n + 1);
        this.taskChanged.next(e);
      });
      const onChat = (m: { body: string }) =>
        this.chat.update(l => [...l, JSON.parse(m.body) as ChatMessage].slice(-MAX_KEPT));
      client.subscribe('/topic/chat', onChat);
      client.subscribe('/user/queue/messages', onChat);
      client.subscribe('/user/queue/errors', m => this.error.set(m.body));
    };
    client.onWebSocketClose = () => this.connected.set(false);
    client.activate();
    this.client = client;
  }

  private disconnect() {
    this.client?.deactivate();
    this.client = null;
    this.connected.set(false);
    this.notifications.set([]);
    this.chat.set([]);
    this.unread.set(0);
  }
}
