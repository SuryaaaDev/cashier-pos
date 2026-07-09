import type { Product } from '../../types'
import { createTimestamp } from '../../lib/format'

const now = createTimestamp()

export const dummyProducts: Product[] = [
  {
    id: 'prd-001',
    name: 'Kopi Susu Aren',
    barcode: '899100100001',
    category: 'Minuman',
    price: 18000,
    stock: 24,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'prd-002',
    name: 'Roti Cokelat',
    barcode: '899100100002',
    category: 'Makanan',
    price: 12000,
    stock: 18,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'prd-003',
    name: 'Air Mineral',
    barcode: '899100100003',
    category: 'Minuman',
    price: 5000,
    stock: 40,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'prd-004',
    name: 'Nasi Ayam Geprek',
    barcode: '899100100004',
    category: 'Makanan',
    price: 22000,
    stock: 10,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'prd-005',
    name: 'Keripik Kentang',
    barcode: '899100100005',
    category: 'Snack',
    price: 15000,
    stock: 16,
    createdAt: now,
    updatedAt: now,
  },
]
