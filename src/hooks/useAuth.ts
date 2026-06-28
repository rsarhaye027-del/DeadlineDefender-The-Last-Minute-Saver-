import { useState, useEffect } from 'react';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

export interface CustomUser {
  uid: string;
  email: string | null;
  displayName: string | null;
}

// In-memory cache for the Google OAuth access token, initialized from localStorage
let cachedGoogleAccessToken: string | null = typeof window !== 'undefined' ? localStorage.getItem('life_saver_google_access_token') : null;

export function useAuth() {
  const [user, setUser] = useState<CustomUser | null>(() => {
    const saved = localStorage.getItem('life_saver_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('life_saver_token');
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Monitor Auth state changes to automatically clear token cache if user logs out
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((firebaseUser) => {
      if (!firebaseUser) {
        cachedGoogleAccessToken = null;
      }
    });
    return () => unsubscribe();
  }, []);

  const loginWithEmail = async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Login failed.');
      }
      
      localStorage.setItem('life_saver_user', JSON.stringify(data.user));
      localStorage.setItem('life_saver_token', data.token);
      localStorage.removeItem('life_saver_guest_user');
      
      setUser(data.user);
      setToken(data.token);
      return data.user;
    } catch (err: any) {
      setError(err.message || 'Login failed.');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const registerWithEmail = async (email: string, password: string, displayName: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, displayName })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Registration failed.');
      }
      
      localStorage.setItem('life_saver_user', JSON.stringify(data.user));
      localStorage.setItem('life_saver_token', data.token);
      localStorage.removeItem('life_saver_guest_user');
      
      setUser(data.user);
      setToken(data.token);
      return data.user;
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const loginWithGoogle = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const accessToken = credential?.accessToken;
      if (!accessToken) {
        throw new Error('Failed to obtain Google access token from authentication.');
      }
      
      cachedGoogleAccessToken = accessToken;
      localStorage.setItem('life_saver_google_access_token', accessToken);
      
      const googleUser: CustomUser = {
        uid: result.user.uid,
        email: result.user.email,
        displayName: result.user.displayName,
      };
      
      localStorage.setItem('life_saver_user', JSON.stringify(googleUser));
      localStorage.setItem('life_saver_token', 'google_session_active');
      localStorage.removeItem('life_saver_guest_user');
      
      setUser(googleUser);
      setToken('google_session_active');
      return googleUser;
    } catch (err: any) {
      console.error('Google Auth Error:', err);
      setError(err.message || 'Google authentication failed.');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const connectGoogle = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const accessToken = credential?.accessToken;
      if (!accessToken) {
        throw new Error('Failed to obtain Google access token.');
      }
      cachedGoogleAccessToken = accessToken;
      localStorage.setItem('life_saver_google_access_token', accessToken);
      return accessToken;
    } catch (err: any) {
      console.error('Failed to connect Google account:', err);
      setError(err.message || 'Failed to connect Google account.');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const loginAsGuest = () => {
    const mockGuest = { uid: 'guest-user', email: 'guest@example.com', displayName: 'Guest User' };
    localStorage.setItem('life_saver_guest_user', JSON.stringify(mockGuest));
    localStorage.setItem('life_saver_user', JSON.stringify(mockGuest));
    localStorage.setItem('life_saver_token', 'mock-guest-token');
    
    setUser(mockGuest);
    setToken('mock-guest-token');
  };

  const logout = async () => {
    localStorage.removeItem('life_saver_user');
    localStorage.removeItem('life_saver_token');
    localStorage.removeItem('life_saver_guest_user');
    localStorage.removeItem('life_saver_google_access_token');
    setUser(null);
    setToken(null);
    setError(null);
    cachedGoogleAccessToken = null;
    try {
      await auth.signOut();
    } catch (err) {
      console.error('Error signing out from Firebase:', err);
    }
  };

  const requireGoogleToken = async () => {
    return cachedGoogleAccessToken;
  };

  return { 
    user, 
    token, 
    loading, 
    error,
    loginWithEmail, 
    registerWithEmail,
    loginWithGoogle,
    connectGoogle,
    loginAsGuest, 
    logout, 
    requireGoogleToken,
    hasGoogleToken: !!cachedGoogleAccessToken
  };
}
