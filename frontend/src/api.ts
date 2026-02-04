import {
  Project,
  ProjectCreate,
  Session,
  SessionWithMessages,
  DirectoryListResponse,
  LoginResponse,
} from './types';

const API_BASE = '/api';

// ============ Auth ============

let authToken: string | null = localStorage.getItem('auth_token');

export function setAuthToken(token: string | null) {
  authToken = token;
  if (token) {
    localStorage.setItem('auth_token', token);
  } else {
    localStorage.removeItem('auth_token');
  }
}

export function getAuthToken(): string | null {
  return authToken;
}

function getHeaders(): HeadersInit {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }
  return headers;
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (response.status === 401) {
    setAuthToken(null);
    throw new Error('Unauthorized');
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Request failed' }));
    throw new Error(error.detail || 'Request failed');
  }
  return response.json();
}

export async function login(password: string): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await handleResponse<LoginResponse>(response);
  setAuthToken(data.token);
  return data;
}

export async function logout(): Promise<void> {
  try {
    await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: getHeaders(),
    });
  } finally {
    setAuthToken(null);
  }
}

export async function verifyToken(): Promise<boolean> {
  if (!authToken) return false;
  try {
    const response = await fetch(`${API_BASE}/auth/verify`, {
      headers: getHeaders(),
    });
    return response.ok;
  } catch {
    return false;
  }
}

// ============ Directories ============

export async function listDirectories(path: string = ''): Promise<DirectoryListResponse> {
  const params = path ? `?path=${encodeURIComponent(path)}` : '';
  const response = await fetch(`${API_BASE}/projects/directories${params}`, {
    headers: getHeaders(),
  });
  return handleResponse<DirectoryListResponse>(response);
}

// ============ Projects ============

export async function listProjects(): Promise<Project[]> {
  const response = await fetch(`${API_BASE}/projects`, {
    headers: getHeaders(),
  });
  return handleResponse<Project[]>(response);
}

export async function createProject(project: ProjectCreate): Promise<Project> {
  const response = await fetch(`${API_BASE}/projects`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(project),
  });
  return handleResponse<Project>(response);
}

export async function getProject(id: number): Promise<Project> {
  const response = await fetch(`${API_BASE}/projects/${id}`, {
    headers: getHeaders(),
  });
  return handleResponse<Project>(response);
}

export async function deleteProject(id: number): Promise<void> {
  const response = await fetch(`${API_BASE}/projects/${id}`, {
    method: 'DELETE',
    headers: getHeaders(),
  });
  await handleResponse<{ status: string }>(response);
}

// ============ Sessions ============

export async function listSessions(projectId: number): Promise<Session[]> {
  const response = await fetch(`${API_BASE}/projects/${projectId}/sessions`, {
    headers: getHeaders(),
  });
  return handleResponse<Session[]>(response);
}

export async function getSession(projectId: number, sessionId: number): Promise<SessionWithMessages> {
  const response = await fetch(`${API_BASE}/projects/${projectId}/sessions/${sessionId}`, {
    headers: getHeaders(),
  });
  return handleResponse<SessionWithMessages>(response);
}

export async function deleteSession(projectId: number, sessionId: number): Promise<void> {
  const response = await fetch(`${API_BASE}/projects/${projectId}/sessions/${sessionId}`, {
    method: 'DELETE',
    headers: getHeaders(),
  });
  await handleResponse<{ status: string }>(response);
}

// ============ WebSocket ============

export function createClaudeWebSocket(projectId: number): WebSocket {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  const token = getAuthToken();
  return new WebSocket(`${protocol}//${host}/ws/${projectId}?token=${token}`);
}

// ============ App Info ============

export async function getAppInfo(): Promise<{ name: string; projects_base_dir: string; default_model: string }> {
  const response = await fetch(`${API_BASE}/info`, {
    headers: getHeaders(),
  });
  return handleResponse(response);
}
