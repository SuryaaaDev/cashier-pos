import { useState, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { formatCurrency, createTimestamp } from '../../lib/format'
import { getProducts, saveProducts } from '../../lib/storage'
import type { Product } from '../../types'

const productSchema = z.object({
  name: z.string().min(2, 'Nama produk minimal 2 karakter'),
  barcode: z.string().optional(),
  category: z.string().min(1, 'Kategori wajib diisi'),
  price: z.coerce.number().min(100, 'Harga minimal Rp 100'),
  stock: z.coerce.number().min(0, 'Stok tidak boleh negatif'),
})

type ProductFormValues = z.infer<typeof productSchema>

function ProductsPage() {
  const [products, setProducts] = useState<Product[]>(() => getProducts())
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('Semua')
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [deleteConfirmationId, setDeleteConfirmationId] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    defaultValues: {
      name: '',
      barcode: '',
      category: '',
      price: 0,
      stock: 0,
    },
  })

  // Get categories list
  const categories = useMemo(() => {
    const cats = products.map((p) => p.category)
    return ['Semua', ...Array.from(new Set(cats))]
  }, [products])

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return products.filter((product) => {
      const matchesSearch = !query || `${product.name} ${product.barcode ?? ''} ${product.category}`
        .toLowerCase()
        .includes(query)
      const matchesCategory = selectedCategory === 'Semua' || product.category === selectedCategory
      return matchesSearch && matchesCategory
    })
  }, [products, searchQuery, selectedCategory])

  const openAddModal = () => {
    reset({
      name: '',
      barcode: '',
      category: 'Minuman',
      price: 0,
      stock: 0,
    })
    setEditingProduct(null)
    setIsFormOpen(true)
  }

  const openEditModal = (product: Product) => {
    setEditingProduct(product)
    setValue('name', product.name)
    setValue('barcode', product.barcode ?? '')
    setValue('category', product.category)
    setValue('price', product.price)
    setValue('stock', product.stock)
    setIsFormOpen(true)
  }

  const onSubmit = (values: ProductFormValues) => {
    const validation = productSchema.safeParse(values)
    if (!validation.success) {
      return
    }
    const validatedValues = validation.data
    const now = createTimestamp()

    const updatedProducts = editingProduct
      ? products.map((p) =>
          p.id === editingProduct.id
            ? {
                ...p,
                name: validatedValues.name,
                barcode: validatedValues.barcode || undefined,
                category: validatedValues.category,
                price: validatedValues.price,
                stock: validatedValues.stock,
                updatedAt: now,
              }
            : p,
        )
      : [
          {
            id: `prd-${now.replace(/\D/g, '').substring(0, 14)}`,
            name: validatedValues.name,
            barcode: validatedValues.barcode || undefined,
            category: validatedValues.category,
            price: validatedValues.price,
            stock: validatedValues.stock,
            createdAt: now,
            updatedAt: now,
          },
          ...products,
        ]

    saveProducts(updatedProducts)
    setProducts(updatedProducts)
    setIsFormOpen(false)
    reset()
  }

  const handleDeleteProduct = (id: string) => {
    const updatedProducts = products.filter((p) => p.id !== id)
    saveProducts(updatedProducts)
    setProducts(updatedProducts)
    setDeleteConfirmationId(null)
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8">
      {/* Header Summary Card */}
      <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">Admin Area</p>
          <h2 className="text-2xl font-black text-slate-900 mt-1">Kelola Produk &amp; Harga</h2>
          <p className="text-xs text-slate-400 mt-1">Total {products.length} produk terdaftar dalam POS</p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-5 py-3 text-xs font-bold text-white transition hover:bg-emerald-700 active:scale-[0.98] shadow-lg shadow-emerald-600/10 cursor-pointer w-full md:w-auto"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          <span>Tambah Produk</span>
        </button>
      </section>

      {/* Filter and Search Bar */}
      <section className="mt-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        {/* Search */}
        <div className="relative w-full md:max-w-xs">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.602 10.602Z" />
            </svg>
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-xs outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            placeholder="Cari nama atau barcode..."
          />
        </div>

        {/* Categories Pills */}
        <div className="flex flex-wrap gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-all duration-200 cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Table List of Products */}
      <section className="mt-6 overflow-hidden rounded-3xl border border-slate-200/50 bg-white shadow-sm">
        {filteredProducts.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-[0.2em] text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-4">Kode / ID</th>
                  <th className="px-6 py-4">Nama Produk</th>
                  <th className="px-6 py-4">Kategori</th>
                  <th className="px-6 py-4 text-right">Harga</th>
                  <th className="px-6 py-4 text-center">Stok</th>
                  <th className="px-6 py-4">Barcode</th>
                  <th className="px-6 py-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                {filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50/50 transition duration-150">
                    <td className="px-6 py-4 font-mono font-bold text-slate-400">{product.id}</td>
                    <td className="px-6 py-4 font-extrabold text-slate-900">{product.name}</td>
                    <td className="px-6 py-4">
                      <span className="inline-block rounded-lg bg-slate-100 px-2 py-0.5 font-bold text-slate-500 uppercase tracking-wide text-[10px]">
                        {product.category}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right font-black text-emerald-600">{formatCurrency(product.price)}</td>
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide ${
                        product.stock > 5 
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10' 
                          : product.stock > 0 
                          ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-600/10'
                          : 'bg-red-50 text-red-700 ring-1 ring-red-600/10'
                      }`}>
                        {product.stock} pcs
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-slate-500">{product.barcode || '-'}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-600 transition cursor-pointer"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmationId(product.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-red-300 hover:text-red-600 transition cursor-pointer"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center text-slate-400 bg-white">
            <svg className="w-12 h-12 mx-auto text-slate-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.602 10.602Z" />
            </svg>
            <p className="mt-3 text-sm font-semibold">Produk tidak ditemukan</p>
            <p className="text-xs text-slate-400 mt-1">Coba filter atau daftarkan produk baru.</p>
          </div>
        )}
      </section>

      {/* Add / Edit Form Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl transition-all"
          >
            {/* Modal Header */}
            <div className="border-b border-slate-100 bg-slate-50/50 p-6">
              <h3 className="text-lg font-black text-slate-900">
                {editingProduct ? 'Edit Data Produk' : 'Tambah Produk Baru'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {editingProduct ? `Kode: ${editingProduct.id}` : 'Daftarkan produk retail baru ke POS.'}
              </p>
            </div>

            {/* Modal Fields */}
            <div className="p-6 space-y-4">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Nama Produk</span>
                <input
                  type="text"
                  className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 text-slate-900"
                  placeholder="Contoh: Roti Tawar Gandum"
                  {...register('name')}
                />
                {errors.name && <span className="text-xs text-red-500 mt-1 block font-semibold">{errors.name.message}</span>}
              </label>

              <div className="grid grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Kategori</span>
                  <select
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 text-slate-900 cursor-pointer"
                    {...register('category')}
                  >
                    <option value="Makanan">Makanan</option>
                    <option value="Minuman">Minuman</option>
                    <option value="Snack">Snack</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                  {errors.category && <span className="text-xs text-red-500 mt-1 block font-semibold">{errors.category.message}</span>}
                </label>

                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Barcode (Opsional)</span>
                  <input
                    type="text"
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 text-slate-900"
                    placeholder="Contoh: 899123456"
                    {...register('barcode')}
                  />
                  {errors.barcode && <span className="text-xs text-red-500 mt-1 block font-semibold">{errors.barcode.message}</span>}
                </label>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Harga Jual (Rupiah)</span>
                  <input
                    type="number"
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 text-slate-900"
                    placeholder="0"
                    {...register('price')}
                  />
                  {errors.price && <span className="text-xs text-red-500 mt-1 block font-semibold">{errors.price.message}</span>}
                </label>

                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Jumlah Stok</span>
                  <input
                    type="number"
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 text-slate-900"
                    placeholder="0"
                    {...register('stock')}
                  />
                  {errors.stock && <span className="text-xs text-red-500 mt-1 block font-semibold">{errors.stock.message}</span>}
                </label>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="border-t border-slate-100 bg-slate-50/50 p-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-2xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? 'Menyimpan...' : 'Simpan Produk'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmationId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-2xl p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600 mb-4">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
              </svg>
            </div>
            <h3 className="text-base font-black text-slate-900">Hapus Produk?</h3>
            <p className="text-xs text-slate-400 mt-2">
              Tindakan ini permanen. Produk ini tidak akan muncul lagi di sistem POS.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirmationId(null)}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleDeleteProduct(deleteConfirmationId)}
                className="rounded-2xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

export default ProductsPage
