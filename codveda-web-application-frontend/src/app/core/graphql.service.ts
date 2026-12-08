import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export class GraphqlError extends Error {
  constructor(message: string, readonly code: string) { super(message); }
}

interface Response<T> { data?: T; errors?: { message: string; extensions?: { classification?: string } }[] }

/** Minimal GraphQL client: one POST per operation, errors surfaced as GraphqlError. */
@Injectable({ providedIn: 'root' })
export class GraphqlService {
  private http = inject(HttpClient);

  async request<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
    const res = await firstValueFrom(this.http.post<Response<T>>('/graphql', { query, variables }));
    if (res.errors?.length) {
      const e = res.errors[0];
      throw new GraphqlError(e.message, e.extensions?.classification ?? 'INTERNAL_ERROR');
    }
    return res.data as T;
  }
}
