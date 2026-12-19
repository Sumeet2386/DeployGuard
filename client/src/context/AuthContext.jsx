import { createContext, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .me()
      .then((data) => setUser(data.user))
      .catch(() => {
        setStoredToken('');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const loginWithPayload = (data) => {
    setStoredToken(data.token);
    setUser(data.user);
  };

  const logout = () => {
    setStoredToken('');
    setUser(null);
  };

  const refreshUser = async () => {
    const data = await api.me();
    setUser(data.user);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, loginWithPayload, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

