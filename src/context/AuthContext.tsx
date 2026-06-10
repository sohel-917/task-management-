import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  User, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase/config';
import { UserProfile } from '../types';

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (profileUpdates: Partial<Omit<UserProfile, 'uid' | 'createdAt'>>) => Promise<void>;
  errorMsg: string | null;
  setErrorMsg: (msg: string | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync user profile document in Firestore
  const syncUserProfile = async (firebaseUser: User, displayNameInput?: string) => {
    const userDocRef = doc(db, 'users', firebaseUser.uid);
    const path = `users/${firebaseUser.uid}`;
    
    try {
      const docSnap = await getDoc(userDocRef);
      
      if (!docSnap.exists()) {
        const nameToSet = displayNameInput || firebaseUser.displayName || 'Task User';
        const profileData = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: nameToSet,
          createdAt: new Date().toISOString()
        };

        // Write to users collection
        try {
          await setDoc(userDocRef, {
            ...profileData,
            createdAt: serverTimestamp() // Set rules-compliant server timestamp
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, path);
        }

        setUserProfile(profileData);
      } else {
        const data = docSnap.data();
        setUserProfile({
          uid: data.uid,
          email: data.email,
          displayName: data.displayName,
          createdAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('Error syncing user profile:', error);
      // Fail gracefully for profile get, fallback to client state
      setUserProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: displayNameInput || firebaseUser.displayName || 'Task User',
        createdAt: new Date().toISOString()
      });
    }
  };

  const registerWithEmail = async (email: string, password: string, displayName: string) => {
    setErrorMsg(null);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(userCredential.user, { displayName });
      await syncUserProfile(userCredential.user, displayName);
    } catch (err: any) {
      console.error('Registration error:', err);
      let friendlyMessage = 'Failed to register account.';
      if (err.code === 'auth/email-already-in-use') {
        friendlyMessage = 'This email address is already in use.';
      } else if (err.code === 'auth/weak-password') {
        friendlyMessage = 'The password must be at least 6 characters.';
      } else if (err.code === 'auth/invalid-email') {
        friendlyMessage = 'Please enter a valid email address.';
      } else if (err.message) {
        friendlyMessage = err.message;
      }
      setErrorMsg(friendlyMessage);
      throw new Error(friendlyMessage);
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    setErrorMsg(null);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      await syncUserProfile(userCredential.user);
    } catch (err: any) {
      console.error('Login error:', err);
      let friendlyMessage = 'Failed to log in.';
      if (err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
        friendlyMessage = 'Invalid email or password.';
      } else if (err.message) {
        friendlyMessage = err.message;
      }
      setErrorMsg(friendlyMessage);
      throw new Error(friendlyMessage);
    }
  };

  const loginWithGoogle = async () => {
    setErrorMsg(null);
    try {
      const provider = new GoogleAuthProvider();
      const userCredential = await signInWithPopup(auth, provider);
      await syncUserProfile(userCredential.user);
    } catch (err: any) {
      console.error('Google sign-in error:', err);
      if (err.code !== 'auth/popup-closed-by-user') {
        setErrorMsg(err.message || 'Failed code connection with Google.');
        throw err;
      }
    }
  };

  const logout = async () => {
    setErrorMsg(null);
    try {
      await signOut(auth);
      setUserProfile(null);
    } catch (err: any) {
      console.error('Logout error:', err);
      throw err;
    }
  };

  const updateUserProfile = async (profileUpdates: Partial<Omit<UserProfile, 'uid' | 'createdAt'>>) => {
    if (!user) throw new Error('No authenticated user.');
    const userDocRef = doc(db, 'users', user.uid);
    const path = `users/${user.uid}`;
    
    try {
      await setDoc(userDocRef, profileUpdates, { merge: true });
      setUserProfile(prev => {
        if (!prev) return null;
        return {
          ...prev,
          ...profileUpdates
        };
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await syncUserProfile(currentUser);
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        loading,
        registerWithEmail,
        loginWithEmail,
        loginWithGoogle,
        logout,
        updateProfile: updateUserProfile,
        errorMsg,
        setErrorMsg
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
