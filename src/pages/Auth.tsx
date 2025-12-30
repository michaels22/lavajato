import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { Droplets, LogIn, UserPlus, MessageCircle, AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

const SUPPORT_PHONE = '5583921475230';

const statusMessages: Record<string, string> = {
  pending: 'Sua conta está pendente de ativação.',
  suspended: 'Sua conta foi suspensa.',
  expired: 'Sua conta expirou.',
};

// Validation schemas
const loginSchema = z.object({
  identifier: z.string().min(1, 'Email ou usuário é obrigatório'),
  password: z.string().min(6, 'Senha deve ter no mínimo 6 caracteres'),
});

const signupSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Senha deve ter no mínimo 6 caracteres'),
  username: z.string().min(3, 'Usuário deve ter no mínimo 3 caracteres').max(20, 'Usuário deve ter no máximo 20 caracteres'),
  fullName: z.string().min(2, 'Nome deve ter no mínimo 2 caracteres').max(100, 'Nome deve ter no máximo 100 caracteres'),
  activationCode: z.string().min(1, 'Código de ativação é obrigatório'),
});

export default function Auth() {
  const navigate = useNavigate();
  const { user, isLoading, isAdmin, profile, signIn, signUp, signOut } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginData, setLoginData] = useState({ identifier: '', password: '' });
  const [signupData, setSignupData] = useState({
    email: '',
    password: '',
    username: '',
    fullName: '',
    activationCode: '',
  });

  // Check if user is logged in AND has active status
  const isBlocked = user && profile && profile.status !== 'active';

  useEffect(() => {
    if (!isLoading && user && profile?.status === 'active') {
      navigate(isAdmin ? '/admin' : '/');
    }
  }, [user, isLoading, isAdmin, profile, navigate]);

  const handleContactSupport = () => {
    const message = encodeURIComponent(
      `Olá! Preciso de ajuda com minha conta. Status: ${profile?.status}. Usuário: ${profile?.username}`
    );
    window.open(`https://wa.me/${SUPPORT_PHONE}?text=${message}`, '_blank');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const validation = loginSchema.safeParse(loginData);
    if (!validation.success) {
      toast.error(validation.error.errors[0].message);
      return;
    }

    setIsSubmitting(true);
    const { error } = await signIn(loginData.identifier, loginData.password);
    setIsSubmitting(false);

    if (error) {
      toast.error(error.message === 'Invalid login credentials' 
        ? 'Email/usuário ou senha incorretos' 
        : error.message);
    }
    // Navigation is handled by useEffect when isAdmin state updates
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const validation = signupSchema.safeParse(signupData);
    if (!validation.success) {
      toast.error(validation.error.errors[0].message);
      return;
    }

    setIsSubmitting(true);
    const { error } = await signUp(
      signupData.email,
      signupData.password,
      signupData.username,
      signupData.fullName,
      signupData.activationCode
    );
    setIsSubmitting(false);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success('Conta criada com sucesso!');
      navigate('/');
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary/10 via-background to-accent/10 p-4">
      <div className="w-full max-w-md space-y-4">
        {/* Blocked Account Alert */}
        {isBlocked && (
          <Alert variant="destructive" className="border-destructive/50 bg-destructive/10">
            <AlertTriangle className="h-5 w-5" />
            <AlertTitle className="text-lg font-bold">Acesso Bloqueado</AlertTitle>
            <AlertDescription className="mt-2 space-y-3">
              <p>{statusMessages[profile.status] || 'Sua conta está com acesso restrito.'}</p>
              <div className="flex gap-2">
                <Button 
                  size="sm" 
                  onClick={handleContactSupport}
                  className="gap-2"
                >
                  <MessageCircle className="h-4 w-4" />
                  Falar com Suporte
                </Button>
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => signOut()}
                >
                  Sair
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        <Card className="w-full">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <Droplets className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="text-2xl">LavaJato</CardTitle>
            <CardDescription>Sistema de Gestão</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="login" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">
                  <LogIn className="mr-2 h-4 w-4" />
                  Entrar
                </TabsTrigger>
                <TabsTrigger value="signup">
                  <UserPlus className="mr-2 h-4 w-4" />
                  Cadastrar
                </TabsTrigger>
              </TabsList>

            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="login-identifier">Email ou Usuário</Label>
                  <Input
                    id="login-identifier"
                    type="text"
                    placeholder="seu@email.com ou usuario"
                    value={loginData.identifier}
                    onChange={(e) => setLoginData({ ...loginData, identifier: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password">Senha</Label>
                  <Input
                    id="login-password"
                    type="password"
                    placeholder="••••••"
                    value={loginData.password}
                    onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                    required
                  />
                </div>
                <Button type="submit" className="w-full gradient-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Entrando...' : 'Entrar'}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignup} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signup-name">Nome Completo</Label>
                  <Input
                    id="signup-name"
                    type="text"
                    placeholder="Seu nome"
                    value={signupData.fullName}
                    onChange={(e) => setSignupData({ ...signupData, fullName: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-username">Usuário</Label>
                  <Input
                    id="signup-username"
                    type="text"
                    placeholder="seu_usuario"
                    value={signupData.username}
                    onChange={(e) => setSignupData({ ...signupData, username: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    placeholder="seu@email.com"
                    value={signupData.email}
                    onChange={(e) => setSignupData({ ...signupData, email: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Senha</Label>
                  <Input
                    id="signup-password"
                    type="password"
                    placeholder="••••••"
                    value={signupData.password}
                    onChange={(e) => setSignupData({ ...signupData, password: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-code">Código de Ativação</Label>
                  <Input
                    id="signup-code"
                    type="text"
                    placeholder="XXXXXX"
                    value={signupData.activationCode}
                    onChange={(e) => setSignupData({ ...signupData, activationCode: e.target.value.toUpperCase() })}
                    required
                  />
                </div>
                <Button type="submit" className="w-full gradient-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Criando conta...' : 'Criar Conta'}
                </Button>
              </form>
            </TabsContent>
            </Tabs>
            
            <div className="mt-4 pt-4 border-t border-border">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => window.open(`https://wa.me/${SUPPORT_PHONE}?text=Olá! Preciso de ajuda com o sistema LavaJato.`, '_blank')}
              >
                <MessageCircle className="mr-2 h-4 w-4" />
                Falar com Suporte
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
