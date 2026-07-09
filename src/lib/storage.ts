import type { Product, Transaction, User, UserAccount } from '../types'

export const STORAGE_KEYS = {
  AUTH_USER: 'cashier_auth_user',
  PRODUCTS: 'cashier_products',
  TRANSACTIONS: 'cashier_transactions',
  USERS: 'cashier_users',
} as const

const readJson = <T,>(key: string, defaultValue: T): T => {
  try {
    const rawValue = sessionStorage.getItem(key)

    if (!rawValue) {
      return defaultValue
    }

    return JSON.parse(rawValue) as T
  } catch {
    return defaultValue
  }
}

const writeJson = <T,>(key: string, value: T): void => {
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    return
  }
}

export const getCurrentUser = (): User | null => {
  return readJson<User | null>(STORAGE_KEYS.AUTH_USER, null)
}

export const setCurrentUser = (user: User): void => {
  writeJson(STORAGE_KEYS.AUTH_USER, user)
}

export const clearCurrentUser = (): void => {
  try {
    sessionStorage.removeItem(STORAGE_KEYS.AUTH_USER)
  } catch {
    return
  }
}

export const getProducts = (): Product[] => {
  return readJson<Product[]>(STORAGE_KEYS.PRODUCTS, [])
}

export const saveProducts = (products: Product[]): void => {
  writeJson(STORAGE_KEYS.PRODUCTS, products)
}

export const getTransactions = (): Transaction[] => {
  return readJson<Transaction[]>(STORAGE_KEYS.TRANSACTIONS, [])
}

export const saveTransactions = (transactions: Transaction[]): void => {
  writeJson(STORAGE_KEYS.TRANSACTIONS, transactions)
}

export const getUsers = (): UserAccount[] => {
  return readJson<UserAccount[]>(STORAGE_KEYS.USERS, [])
}

export const saveUsers = (users: UserAccount[]): void => {
  writeJson(STORAGE_KEYS.USERS, users)
}

