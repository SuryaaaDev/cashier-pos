import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import {
  clearCurrentUser,
  getCurrentUser,
  getProducts,
  saveProducts,
  setCurrentUser,
  getUsers,
  saveUsers,
} from './lib/storage'
import LoginPage from './modules/auth/LoginPage'
import PosPage from './modules/pos/PosPage'
import { dummyProducts } from './modules/products/dummyProducts'
import { demoUsers } from './modules/auth/authData'
import TransactionsPage from './modules/transactions/TransactionsPage'
import ProductsPage from './modules/products/ProductsPage'
import UsersPage from './modules/users/UsersPage'
import ReportsPage from './modules/reports/ReportsPage'
import type { User } from './types'

interface ProtectedLayoutProps {
  currentUser: User | null
  onLogout: () => void
}

interface AppRoutesProps {
  currentUser: User | null
  onLogin: (user: User) => void
  onLogout: () => void
}

function ProtectedLayout({ currentUser, onLogout }: ProtectedLayoutProps) {
  if (!currentUser) {
    return <Navigate to="/login" replace />
  }

  return <AppLayout currentUser={currentUser} onLogout={onLogout} />
}

function AppRoutes({ currentUser, onLogin, onLogout }: AppRoutesProps) {
  const navigate = useNavigate()

  const handleLogin = (user: User): void => {
    setCurrentUser(user)
    onLogin(user)
    navigate('/pos')
  }

  const handleLogout = (): void => {
    clearCurrentUser()
    onLogout()
    navigate('/login')
  }

  const isAdmin = currentUser?.role === 'admin'

  return (
    <Routes>
      <Route
        path="/login"
        element={<LoginPage currentUser={currentUser} onLogin={handleLogin} />}
      />
      <Route
        element={
          <ProtectedLayout
            currentUser={currentUser}
            onLogout={handleLogout}
          />
        }
      >
        <Route
          path="/pos"
          element={currentUser ? <PosPage currentUser={currentUser} /> : null}
        />
        <Route path="/transactions" element={<TransactionsPage />} />
        
        {/* Admin only routes */}
        <Route
          path="/products"
          element={isAdmin ? <ProductsPage /> : <Navigate to="/pos" replace />}
        />
        <Route
          path="/users"
          element={isAdmin ? <UsersPage /> : <Navigate to="/pos" replace />}
        />
        <Route
          path="/reports"
          element={isAdmin ? <ReportsPage /> : <Navigate to="/pos" replace />}
        />
      </Route>
      <Route path="*" element={<Navigate to={currentUser ? '/pos' : '/login'} replace />} />
    </Routes>
  )
}

function App() {
  const [currentUser, setCurrentUserState] = useState<User | null>(() =>
    getCurrentUser(),
  )

  useEffect(() => {
    if (getProducts().length === 0) {
      saveProducts(dummyProducts)
    }
    if (getUsers().length === 0) {
      saveUsers(demoUsers)
    }
  }, [])

  return (
    <BrowserRouter>
      <AppRoutes
        currentUser={currentUser}
        onLogin={setCurrentUserState}
        onLogout={() => setCurrentUserState(null)}
      />
    </BrowserRouter>
  )
}

export default App

