import { create } from 'zustand'

export type PageType = 'dashboard' | 'plans' | 'vouchers' | 'pppoe' | 'customers' | 'transactions' | 'reports' | 'isolir' | 'admins' | 'radius' | 'mikrotik'

interface AdminUser {
  id: string
  username: string
  fullName: string
  role: string
}

interface AppState {
  activePage: PageType
  setActivePage: (page: PageType) => void
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  isAuthenticated: boolean
  setIsAuthenticated: (v: boolean) => void
  admin: AdminUser | null
  setAdmin: (admin: AdminUser | null) => void
}

export const useAppStore = create<AppState>((set) => ({
  activePage: 'dashboard',
  setActivePage: (page) => set({ activePage: page }),
  sidebarOpen: false,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  isAuthenticated: false,
  setIsAuthenticated: (v) => set({ isAuthenticated: v }),
  admin: null,
  setAdmin: (admin) => set({ admin }),
}))