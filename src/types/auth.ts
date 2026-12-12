export type UserRole = 'CUSTOMER' | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  company: string | null;
  phone: string | null;
  location: string | null;
  tier: string;
  defaultPayoutMethod: string;
  backupPayoutMethod: string;
  role: UserRole;
  createdAt: string;
}

export interface RegisterInput {
  fullName: string;
  email: string;
  company?: string;
  phone?: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}
