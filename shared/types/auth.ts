export type RoleKey = 'student' | 'teacher' | 'registrar' | 'admin'

export interface SessionUser {
  id: string
  email: string
  firstName: string
  middleName: string | null
  lastName: string
  fullName: string
  status: 'pending_verification' | 'active' | 'suspended' | 'deactivated'
  roles: RoleKey[]
  emailVerified: boolean
  createdAt: string
}

export interface AuthContext {
  user: SessionUser
  roles: RoleKey[]
  sessionId: string
}

declare module 'h3' {
  interface H3EventContext {
    auth: AuthContext | null
  }
}