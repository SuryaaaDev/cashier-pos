import type { User, UserAccount } from '../../types'
import { getUsers } from '../../lib/storage'

export const demoUsers: UserAccount[] = [
  {
    id: 'usr-admin',
    name: 'Admin Toko',
    email: 'admin@cashier.test',
    role: 'admin',
    password: 'admin123',
  },
  {
    id: 'usr-cashier',
    name: 'Kasir Utama',
    email: 'cashier@cashier.test',
    role: 'cashier',
    password: 'cashier123',
  },
]

export const authenticateUser = (
  email: string,
  password: string,
): User | null => {
  // Load users from storage
  const storedUsers = getUsers()
  
  // Combine stored users with demo users as fallback
  const allUsers = storedUsers.length > 0 ? storedUsers : demoUsers
  
  const matchedUser = allUsers.find(
    (user) => user.email === email && user.password === password,
  )

  if (!matchedUser) {
    return null
  }

  return {
    id: matchedUser.id,
    name: matchedUser.name,
    email: matchedUser.email,
    role: matchedUser.role,
  }
}

