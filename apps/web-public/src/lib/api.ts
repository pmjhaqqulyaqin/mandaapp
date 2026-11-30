/// <reference types="vite/client" />

export const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined' ? `${window.location.origin}/api` : 'http://localhost:3001/api');

interface ApiRequestOptions extends RequestInit {
  data?: unknown;
}

export async function apiClient<T>(endpoint: string, options: ApiRequestOptions = {}): Promise<T> {
  const { data, headers, ...customConfig } = options;
  const isFormData = data instanceof FormData;
  const { method = data ? 'POST' : 'GET', ...configWithoutMethod } = customConfig;

  const config: RequestInit = {
    method,
    body: isFormData ? (data as FormData) : data ? JSON.stringify(data) : undefined,
    headers: {
      ...(!isFormData && { 'Content-Type': 'application/json' }),
      ...headers,
    },
    ...configWithoutMethod,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, config);

  if (!response.ok) {
    let errorMessage = 'Terjadi kesalahan saat memuat data';
    try {
      const errorData = await response.json();
      errorMessage = errorData?.message || errorData?.error || response.statusText;
    } catch {
      errorMessage = response.statusText;
    }
    throw new Error(errorMessage);
  }

  if (response.status === 204) {
    return {} as T;
  }

  try {
    return (await response.json()) as T;
  } catch {
    return {} as T;
  }
}
