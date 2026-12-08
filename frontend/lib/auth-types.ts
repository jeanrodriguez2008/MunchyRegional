export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  email: string | null;
  role: 'ADMIN' | 'USER' | 'REGIONAL';
  status: 'ACTIVE' | 'BLOCKED';
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SecurityQuestion {
  id: string;
  text: string;
}
