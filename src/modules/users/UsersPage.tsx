import { useState, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { getUsers, saveUsers } from '../../lib/storage'
import { createTimestamp } from '../../lib/format'
import type { UserAccount } from '../../types'

const cashierSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  email: z.string().email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
})

type CashierFormValues = z.infer<typeof cashierSchema>

function UsersPage() {
  const [users, setUsers] = useState<UserAccount[]>(() => getUsers())
  const [searchQuery, setSearchQuery] = useState('')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [formError, setFormError] = useState('')
  const [deleteConfirmationId, setDeleteConfirmationId] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CashierFormValues>({
    defaultValues: {
      name: '',
      email: '',
      password: '',
    },
  })

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return users.filter((u) => {
      return !query || `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(query)
    })
  }, [users, searchQuery])

  const onSubmit = (values: CashierFormValues) => {
    const validation = cashierSchema.safeParse(values)
    if (!validation.success) {
      return
    }
    const validatedValues = validation.data
    setFormError('')
    
    // Check if email already exists
    const emailExists = users.some((u) => u.email.toLowerCase() === validatedValues.email.toLowerCase())
    if (emailExists) {
      setFormError('Email sudah terdaftar. Gunakan email lain.')
      return
    }

    // Use imported createTimestamp to avoid purity warning on Date.now()
    const timestamp = createTimestamp()
    const newCashier: UserAccount = {
      id: `usr-${timestamp.replace(/\D/g, '').substring(6, 12)}`,
      name: validatedValues.name,
      email: validatedValues.email,
      role: 'cashier',
      password: validatedValues.password,
    }

    const updatedUsers = [...users, newCashier]
    saveUsers(updatedUsers)
    setUsers(updatedUsers)
    setIsFormOpen(false)
    reset()
  }

  const handleDeleteUser = (id: string) => {
    const userToDelete = users.find((u) => u.id === id)
    if (userToDelete?.role === 'admin') {
      alert('Tidak dapat menghapus akun Admin!')
      return
    }

    const updatedUsers = users.filter((u) => u.id !== id)
    saveUsers(updatedUsers)
    setUsers(updatedUsers)
    setDeleteConfirmationId(null)
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8">
      {/* Header Info */}
      <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">Admin Area</p>
          <h2 className="text-2xl font-black text-slate-900 mt-1">Kelola Staff / Kasir</h2>
          <p className="text-xs text-slate-400 mt-1">Total {users.length} staff terdaftar</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError('')
            reset()
            setIsFormOpen(true)
          }}
          className="flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-5 py-3 text-xs font-bold text-white transition hover:bg-emerald-700 active:scale-[0.98] shadow-lg shadow-emerald-600/10 cursor-pointer w-full md:w-auto"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0ZM3 19.235v-.11a6.375 6.375 0 0 1 12.75 0v.109A12.318 12.318 0 0 1 9.374 21c-2.331 0-4.512-.645-6.374-1.766Z" />
          </svg>
          <span>Tambah Staff Baru</span>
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
            placeholder="Cari nama atau email..."
          />
        </div>
      </section>

      {/* Staff List Table */}
      <section className="mt-6 overflow-hidden rounded-3xl border border-slate-200/50 bg-white shadow-sm">
        {filteredUsers.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-[0.2em] text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-4">ID Staff</th>
                  <th className="px-6 py-4">Nama Lengkap</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Role</th>
                  {/* <th className="px-6 py-4">Password Hash / Mock</th> */}
                  <th className="px-6 py-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50/50 transition duration-150">
                    <td className="px-6 py-4 font-mono font-bold text-slate-400">{user.id}</td>
                    <td className="px-6 py-4 font-extrabold text-slate-900">{user.name}</td>
                    <td className="px-6 py-4 font-semibold">{user.email}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-block rounded-lg px-2 py-0.5 font-bold uppercase tracking-wide text-[10px] ${
                        user.role === 'admin' 
                          ? 'bg-purple-50 text-purple-700 ring-1 ring-purple-600/10'
                          : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10'
                      }`}>
                        {user.role}
                      </span>
                    </td>
                    {/* <td className="px-6 py-4 font-mono text-slate-400">•••••••• ({user.password})</td> */}
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center">
                        {user.role === 'admin' ? (
                          <span className="text-[10px] font-bold text-slate-400 italic">Sistem Utama</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmationId(user.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-red-300 hover:text-red-600 transition cursor-pointer"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                            </svg>
                          </button>
                        )}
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
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.109A2.25 2.25 0 0 1 12.75 21.5h-1.5a2.25 2.25 0 0 1-2.25-2.263V19.13" />
            </svg>
            <p className="mt-3 text-sm font-semibold">Staff tidak ditemukan</p>
            <p className="text-xs text-slate-400 mt-1">Coba daftarkan staff kasir baru.</p>
          </div>
        )}
      </section>

      {/* Add Staff Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl transition-all"
          >
            {/* Header */}
            <div className="border-b border-slate-100 bg-slate-50/50 p-6">
              <h3 className="text-lg font-black text-slate-900">Registrasi Kasir Baru</h3>
              <p className="text-xs text-slate-400 mt-1">Akun kasir ini akan langsung dapat masuk ke sistem POS.</p>
            </div>

            {/* Error Message */}
            {formError && (
              <div className="mx-6 mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                {formError}
              </div>
            )}

            {/* Fields */}
            <div className="p-6 space-y-4">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Nama Lengkap</span>
                <input
                  type="text"
                  className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-xs outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 text-slate-900"
                  placeholder="Contoh: John"
                  {...register('name')}
                />
                {errors.name && <span className="text-xs text-red-500 mt-1 block font-semibold">{errors.name.message}</span>}
              </label>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Email Login</span>
                <input
                  type="email"
                  className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-xs outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 text-slate-900"
                  placeholder="john@tisan.test"
                  {...register('email')}
                />
                {errors.email && <span className="text-xs text-red-500 mt-1 block font-semibold">{errors.email.message}</span>}
              </label>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Password</span>
                <input
                  type="password"
                  className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-xs outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 text-slate-900"
                  placeholder="Minimal 6 karakter"
                  {...register('password')}
                />
                {errors.password && <span className="text-xs text-red-500 mt-1 block font-semibold">{errors.password.message}</span>}
              </label>
            </div>

            {/* Actions */}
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
                {isSubmitting ? 'Mendaftarkan...' : 'Daftarkan Staff'}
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
            <h3 className="text-base font-black text-slate-900">Hapus Akun Staff?</h3>
            <p className="text-xs text-slate-400 mt-2">
              Kasir ini tidak akan bisa login lagi ke dalam sistem POS.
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
                onClick={() => handleDeleteUser(deleteConfirmationId)}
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

export default UsersPage
