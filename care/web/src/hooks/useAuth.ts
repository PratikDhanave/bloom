import { useNavigate } from 'react-router-dom';

const TOKEN_KEY = 'bloom_jwt';
const USER_ID_KEY = 'bloom_user_id';

export interface JWTUser {
  id: string;       // UUID from 'sub' claim
  email: string;
  role: string;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(t: string): void {
  localStorage.setItem(TOKEN_KEY, t);
  // Also extract and store user ID
  try {
    const parts = t.split('.');
    if (parts.length === 3) {
      const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4);
      const json = atob(padded);
      const data = JSON.parse(json) as Record<string, unknown>;
      const userId = typeof data.sub === 'string' ? data.sub :
                     typeof data.id === 'string' ? data.id : '';
      if (userId) {
        localStorage.setItem(USER_ID_KEY, userId);
      }
    }
  } catch {
    // Ignore parsing errors
  }
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_ID_KEY);
}

export function isAuthenticated(): boolean {
  return getToken() !== null;
}

export function getCurrentUser(): JWTUser | null {
  const token = getToken();
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    // Base64url → base64 → decode
    const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4);
    const json = atob(padded);
    const data = JSON.parse(json) as Record<string, unknown>;
    // Use 'sub' claim as user ID (standard JWT), fallback to 'id'
    const id = typeof data.sub === 'string' ? data.sub :
               typeof data.id === 'string' ? data.id :
               typeof data.email === 'string' ? data.email : 'local-user';
    const email = typeof data.email === 'string' ? data.email :
                  typeof data.sub === 'string' ? data.sub : '';
    const role = typeof data.role === 'string' ? data.role : 'user';
    return { id, email, role };
  } catch {
    return null;
  }
}

export function getCurrentUserId(): string {
  // First try to get stored user ID
  const storedId = localStorage.getItem(USER_ID_KEY);
  if (storedId) return storedId;

  // Fallback to parsing token
  const user = getCurrentUser();
  return user?.id || 'local-user';
}

export function useLogout(): () => void {
  const navigate = useNavigate();
  return () => {
    clearToken();
    navigate('/login');
  };
}
