export type UserRole = 'admin' | 'cashier'

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
}

export interface UserAccount extends User {
  password?: string
}

export interface Product {
  id: string
  name: string
  barcode?: string
  category: string
  price: number
  stock: number
  createdAt: string
  updatedAt: string
}

export interface CartItem {
  productId: string
  name: string
  price: number
  quantity: number
  subtotal: number
}

export type PaymentMethod = 'cash' | 'qris' | 'transfer'

export interface Transaction {
  id: string
  items: CartItem[]
  subtotal: number
  discount: number
  tax: number
  grandTotal: number
  paidAmount: number
  changeAmount: number
  paymentMethod: PaymentMethod
  referenceNumber?: string
  cashierId: string
  cashierName: string
  createdAt: string
}
