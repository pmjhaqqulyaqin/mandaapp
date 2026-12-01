import React from 'react';

/**
 * Wraps React.lazy with automatic retry and backoff so transient mobile network dips
 * do not interrupt lazy route or sub-view transitions mid-session.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 4
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
        }
      }
    }
    if (lastError instanceof Error) {
      lastError.name = 'ChunkLoadError';
      throw lastError;
    }
    const chunkError = new Error(String(lastError || 'Gagal memuat modul halaman'));
    chunkError.name = 'ChunkLoadError';
    throw chunkError;
  });
}
