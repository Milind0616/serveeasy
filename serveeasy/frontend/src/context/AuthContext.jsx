import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'
import { clearAccessToken, getAccessToken, saveAccessToken } from '../services/authToken'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const token = getAccessToken()
    if (!token) {
      setLoading(false)
      return () => {
        active = false
      }
    }

    api.get('/auth/me')
      .then(({ data }) => {
        if (active) setUser(data.user)
      })
      .catch(() => {
        if (active) {
          clearAccessToken()
          setUser(null)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  function acceptAuthentication(data) {
    saveAccessToken(data.token)
    setUser(data.user)
  }

  function signOut() {
    clearAccessToken()
    setUser(null)
  }

  const value = useMemo(() => ({
    user,
    loading,
    acceptAuthentication,
    signOut,
  }), [user, loading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.')
  }
  return context
}
