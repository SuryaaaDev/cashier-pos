import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate } from 'react-router-dom'
import { z } from 'zod'
import { authenticateUser, demoUsers } from './authData'
import type { User } from '../../types'

interface LoginPageProps {
  currentUser: User | null
  onLogin: (user: User) => void
}

interface LoginFormValues {
  email: string
  password: string
}

const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
})

function LoginPage({ currentUser, onLogin }: LoginPageProps) {
  const [formError, setFormError] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({
    defaultValues: {
      email: 'cashier@cashier.test',
      password: 'cashier123',
    },
  })

  const handleQuickLogin = (email: string, pass: string) => {
    setValue('email', email)
    setValue('password', pass)
  }

  const handleLogin = (values: LoginFormValues): void => {
    setFormError('')
    setIsProcessing(true)

    const validation = loginSchema.safeParse(values)

    if (!validation.success) {
      validation.error.issues.forEach((issue) => {
        const fieldName = issue.path[0]

        if (fieldName === 'email' || fieldName === 'password') {
          setError(fieldName, { message: issue.message })
        }
      })
      setIsProcessing(false)
      return
    }

    const user = authenticateUser(values.email, values.password)

    if (!user) {
      setFormError('Email atau password tidak sesuai.')
      setIsProcessing(false)
      return
    }

    onLogin(user)
    setIsProcessing(false)
  }

  if (currentUser) {
    const targetPath = currentUser.role === 'admin' ? '/reports' : '/pos';
    return <Navigate to={targetPath} replace />;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-teal-50 to-emerald-50 px-4 py-12 text-slate-900 relative overflow-hidden">

      {/* Decorative Blur Spheres */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-emerald-500/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full bg-teal-500/10 blur-[120px] pointer-events-none" />

      <section className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-[2.5rem] border border-slate-300 bg-white/80 shadow-2xl md:grid-cols-[1.1fr_0.9fr]">
        
        {/* Left Side: Branding / Intro */}
        <div className="flex flex-col justify-between bg-gradient-to-br from-emerald-50 to-teal-50 p-8 md:p-12 border-r border-slate-200/50">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-lg shadow-emerald-500/15">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
                </svg>
              </div>
              <p className="text-sm font-black uppercase tracking-[0.2em] bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">
                Tisan POS
              </p>
            </div>
            
            <h1 className="mt-12 text-3xl font-extrabold tracking-tight text-gray-900 md:text-5xl leading-[1.1]">
              Sistem Kasir Modern &amp; Cepat.
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-gray-600">
              Kelola produk, transaksi kasir, dan pantau keuangan toko Anda dalam satu platform yang responsif dan elegan.
            </p>
          </div>

          {/* <div className="mt-12">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Pilih Akun Demo (Klik untuk mengisi)</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {demoUsers.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => handleQuickLogin(user.email, user.password || '')}
                  className="flex flex-col items-start rounded-2xl border border-gray-200 bg-white/50 p-4 text-left transition-all duration-200 hover:border-emerald-500/40 hover:bg-white hover:scale-[1.02] cursor-pointer group"
                >
                  <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    user.role === 'admin' 
                      ? 'bg-purple-900/30 text-purple-700 ring-1 ring-purple-500/20' 
                      : 'bg-emerald-900/30 text-emerald-700 ring-1 ring-emerald-500/20'
                  }`}>
                    {user.role}
                  </span>
                  <span className="mt-2 text-xs font-bold text-slate-800 group-hover:text-emerald-700 transition-colors">{user.name}</span>
                  <span className="text-[11px] text-slate-500 mt-0.5">{user.email}</span>
                </button>
              ))}
            </div>
          </div> */}
        </div>

        {/* Right Side: Form */}
        <form
          className="flex flex-col justify-center gap-6 p-8 md:p-12 bg-white/20"
          onSubmit={handleSubmit(handleLogin)}
        >
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Selamat Datang</h2>
            <p className="mt-2 text-sm text-slate-400">
              Masuk ke akun Anda untuk mengakses sistem POS.
            </p>
          </div>

          {formError ? (
            <div className="rounded-xl border border-red-500/20 bg-red-100/30 px-4 py-3 text-xs text-red-400">
              {formError}
            </div>
          ) : null}

          <div className="space-y-4">
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Email</span>
              <input
                type="email"
                className="mt-2 w-full rounded-2xl border border-gray-300 bg-white px-4 py-3.5 text-sm text-gray-900 placeholder-gray-500 outline-none transition-all duration-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 focus:bg-white/80"
                placeholder="nama@email.com"
                {...register('email')}
              />
              {errors.email ? (
                <span className="mt-1.5 block text-xs text-red-400">
                  {errors.email.message}
                </span>
              ) : null}
            </label>

            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Password</span>
              <input
                type="password"
                className="mt-2 w-full rounded-2xl border border-gray-300 bg-white px-4 py-3.5 text-sm text-gray-900 placeholder-gray-500 outline-none transition-all duration-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 focus:bg-white/80"
                placeholder="••••••••"
                {...register('password')}
              />
              {errors.password ? (
                <span className="mt-1.5 block text-xs text-red-400">
                  {errors.password.message}
                </span>
              ) : null}
            </label>
          </div>

          <button
            type="submit"
            disabled={isProcessing}
            className="mt-4 flex w-full items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 py-3.5 text-sm font-bold text-white transition-all duration-300 hover:opacity-90 hover:scale-[1.01] active:scale-[0.99] disabled:cursor-not-allowed disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 cursor-pointer shadow-lg shadow-emerald-600/15"
          >
            {isProcessing ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin -ml-1 mr-3 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Memproses...
              </span>
            ) : (
              'Masuk ke Sistem POS'
            )}
          </button>
        </form>
      </section>
    </main>
  )
}

export default LoginPage

