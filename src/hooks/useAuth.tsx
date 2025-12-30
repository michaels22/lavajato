import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isAdmin: boolean;
  isLoading: boolean;
  profile: Profile | null;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, username: string, fullName: string, activationCode: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

interface Profile {
  id: string;
  username: string;
  full_name: string;
  status: 'pending' | 'active' | 'suspended' | 'expired';
  activated_at: string | null;
  expires_at: string | null;
  force_password_change: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        // Defer fetching profile and roles
        if (session?.user) {
          setTimeout(() => {
            fetchUserData(session.user.id);
          }, 0);
        } else {
          setProfile(null);
          setIsAdmin(false);
          setIsLoading(false);
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchUserData(session.user.id);
      } else {
        setIsLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserData = async (userId: string) => {
    try {
      // Fetch profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      
      if (profileData) {
        setProfile(profileData as Profile);
      }

      // Check if admin
      const { data: roleData } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .eq('role', 'admin')
        .maybeSingle();
      
      setIsAdmin(!!roleData);
    } catch (error) {
      console.error('Error fetching user data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const signIn = async (identifier: string, password: string) => {
    let email = identifier;

    // Check if identifier is not an email (doesn't contain @)
    if (!identifier.includes('@')) {
      // Look up email by username using RPC function
      const { data: userEmail, error: lookupError } = await supabase
        .rpc('get_user_email_by_username', { username_input: identifier }) as { data: string | null; error: Error | null };

      if (lookupError || !userEmail) {
        return { error: new Error('Usuário não encontrado') };
      }

      email = userEmail;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error: error ? new Error(error.message) : null };
  };

  const signUp = async (email: string, password: string, username: string, fullName: string, activationCode: string) => {
    try {
      // Server-side validation
      const validateUsername = (u: string): boolean => /^[a-zA-Z0-9_]{3,20}$/.test(u);
      const validateFullName = (n: string): boolean => 
        n.length >= 2 && n.length <= 100 && !/[<>{}[\]\\]/.test(n);
      const validateActivationCode = (c: string): boolean => /^[A-Z0-9]{4,20}$/.test(c.toUpperCase());

      if (!validateUsername(username)) {
        return { error: new Error('Nome de usuário inválido. Use apenas letras, números e underscore (3-20 caracteres)') };
      }

      if (!validateFullName(fullName)) {
        return { error: new Error('Nome completo inválido (2-100 caracteres, sem caracteres especiais)') };
      }

      if (!validateActivationCode(activationCode)) {
        return { error: new Error('Formato de código de ativação inválido (4-20 caracteres alfanuméricos)') };
      }

      // Validate activation code using secure RPC (no direct table access)
      const { data: validationResult, error: validationError } = await supabase
        .rpc('validate_activation_code', { code_input: activationCode.toUpperCase() });

      if (validationError || !validationResult || validationResult.length === 0 || !validationResult[0].is_valid) {
        return { error: new Error('Código de ativação inválido, expirado ou já utilizado') };
      }

      const accessDurationDays = validationResult[0].access_duration_days || 30;

      // Check if username already exists
      const { data: existingUser } = await supabase
        .from('profiles')
        .select('username')
        .eq('username', username)
        .maybeSingle();

      if (existingUser) {
        return { error: new Error('Nome de usuário já existe') };
      }

      // Sign up user
      const redirectUrl = `${window.location.origin}/`;
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectUrl,
        }
      });

      if (authError) {
        return { error: new Error(authError.message) };
      }

      if (!authData.user) {
        return { error: new Error('Erro ao criar usuário') };
      }

      // Calculate expiration date based on access_duration_days
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + accessDurationDays);

      // Create profile
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: authData.user.id,
          username,
          full_name: fullName,
          status: 'active',
          activated_at: new Date().toISOString(),
          expires_at: expiresAt.toISOString(),
        });

      if (profileError) {
        console.error('Error creating profile:', profileError);
        return { error: new Error('Erro ao criar perfil: ' + profileError.message) };
      }

      // Consume activation code using secure RPC
      const { error: consumeError } = await supabase
        .rpc('consume_activation_code', { 
          code_input: activationCode.toUpperCase(),
          user_id_input: authData.user.id 
        });

      if (consumeError) {
        console.error('Error consuming activation code:', consumeError);
      }

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    setIsAdmin(false);
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      session, 
      isAdmin, 
      isLoading, 
      profile,
      signIn, 
      signUp, 
      signOut 
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
