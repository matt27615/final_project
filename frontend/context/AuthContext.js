// context/AuthContext.js
// Who is logged in. Keeps the user and the login token, saves the token in the phone's secure
// storage (Keychain / Keystore) so the user stays logged in, and exposes login / register /
// logout helpers to every screen.

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { api, setToken, setUnauthorizedHandler } from '../utils/api';
import { setKeyStatus } from '../utils/sharp';

const AuthContext = createContext(null);
const TOKEN_KEY = 'linecompare_token';

// SecureStore does not exist on the web build, so fall back to memory there.
const store = {
  get: async () => (Platform.OS === 'web' ? null : SecureStore.getItemAsync(TOKEN_KEY)),
  set: async (value) => (Platform.OS === 'web' ? null : SecureStore.setItemAsync(TOKEN_KEY, value)),
  clear: async () => (Platform.OS === 'web' ? null : SecureStore.deleteItemAsync(TOKEN_KEY)),
};

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(null);
  // Every time the user changes, tell the odds helper whether the server holds their SharpAPI key.
  const setUser = useCallback((u) => {
    setKeyStatus(!!(u && u.has_key));
    setUserState(u);
  }, []);
  const [loading, setLoading] = useState(true); // true while we check for a saved login

  const clearSession = useCallback(async () => {
    setToken(null);
    setUser(null);
    try {
      await store.clear();
    } catch (e) {
      // nothing saved
    }
  }, [setUser]);

  // On start: look for a saved token and ask the server who it belongs to.
  useEffect(() => {
    setUnauthorizedHandler(() => clearSession());
    (async () => {
      try {
        const saved = await store.get();
        if (saved) {
          setToken(saved);
          setUser(await api('/me'));
        }
      } catch (err) {
        // An expired token or an unreachable server both mean "show the login screen".
        if (err.status === 401) await clearSession();
        else setToken(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [clearSession, setUser]);

  const finishLogin = async ({ token, user: u }) => {
    setToken(token);
    try {
      await store.set(token);
    } catch (e) {
      // staying logged in after a restart is a convenience only
    }
    setUser(u);
  };

  const login = async (email, password) =>
    finishLogin(await api('/auth/login', { method: 'POST', auth: false, body: { email: email.trim(), password } }));

  const register = async (username, email, password) =>
    finishLogin(
      await api('/auth/register', { method: 'POST', auth: false, body: { username: username.trim(), email: email.trim(), password } })
    );

  const refreshUser = async () => setUser(await api('/me'));

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout: clearSession, refreshUser, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
