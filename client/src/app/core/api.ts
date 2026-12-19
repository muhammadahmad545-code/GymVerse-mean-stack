import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiResponse, Paged } from './models';

type Query = Record<string, string | number | boolean | null | undefined>;

/** Thin wrapper over HttpClient: unwraps `{ success, data }` and builds query strings. */
@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  readonly base = environment.apiUrl.replace(/\/$/, '');

  private params(query?: Query): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query || {})) {
      if (value !== null && value !== undefined && value !== '') params = params.set(key, String(value));
    }
    return params;
  }

  get<T>(path: string, query?: Query): Observable<T> {
    return this.http.get<ApiResponse<T>>(this.base + path, { params: this.params(query) }).pipe(map((r) => r.data));
  }

  page<T>(path: string, query?: Query): Observable<Paged<T>> {
    return this.http
      .get<ApiResponse<T[]>>(this.base + path, { params: this.params(query) })
      .pipe(map((r) => ({ items: r.data, meta: r.meta || { total: r.data.length, page: 1, limit: r.data.length, pages: 1 } })));
  }

  post<T>(path: string, body: unknown = {}): Observable<T> {
    return this.http.post<ApiResponse<T>>(this.base + path, body).pipe(map((r) => r.data));
  }

  /** For endpoints that only answer with a message. */
  postMessage(path: string, body: unknown = {}): Observable<string> {
    return this.http.post<ApiResponse<unknown>>(this.base + path, body).pipe(map((r) => r.message || 'Done.'));
  }

  put<T>(path: string, body: unknown = {}): Observable<T> {
    return this.http.put<ApiResponse<T>>(this.base + path, body).pipe(map((r) => r.data));
  }

  delete<T = unknown>(path: string): Observable<T> {
    return this.http.delete<ApiResponse<T>>(this.base + path).pipe(map((r) => r.data));
  }

  upload(file: File): Observable<{ id: string; url: string }> {
    const form = new FormData();
    form.append('image', file);
    return this.post<{ id: string; url: string }>('/images', form);
  }

  /** Full address of an image stored by the API. */
  imageUrl(id: string | null | undefined): string | null {
    return id ? `${this.base}/images/${id}` : null;
  }
}

/** The main message from a failed request, in words a visitor can act on. */
export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Cannot reach the server. Check your connection and try again.';
    if (err.status === 429) return err.error?.message || 'Too many tries. Please wait a few minutes.';
    return err.error?.message || fallback;
  }
  return fallback;
}

/** Field-by-field messages from a 400 answer, e.g. `{ email: 'Enter a valid email.' }`. */
export function fieldErrors(err: unknown): Record<string, string> {
  if (err instanceof HttpErrorResponse && err.status === 400 && err.error?.errors) return err.error.errors;
  return {};
}
