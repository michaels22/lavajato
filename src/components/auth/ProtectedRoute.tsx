import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { MessageCircle, RefreshCw, Loader2 } from 'lucide-react';
import { isPast } from 'date-fns';
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface ProtectedRouteProps {
  children: ReactNode;
  requireAdmin?: boolean;
}

const SUPPORT_WHATSAPP = '5511999999999'; // Altere para o número real do suporte

export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
  const { user, isAdmin, isLoading, profile, signOut } = useAuth();
  const [renewCode, setRenewCode] = useState('');
  const [isRenewing, setIsRenewing] = useState(false);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  // Check if user needs to change password
  if (profile && profile.force_password_change) {
    return <Navigate to="/change-password" replace />;
  }

  // Check if user access has expired (by expires_at date)
  const isExpired = profile?.expires_at && isPast(new Date(profile.expires_at));

  // Check if user is active OR if expired by date
  if (profile && (profile.status !== 'active' || isExpired)) {
    const statusMessages: Record<string, string> = {
      pending: 'Sua conta está pendente de ativação.',
      suspended: 'Sua conta foi suspensa.',
      expired: 'Sua conta expirou.',
    };

    const handleContactSupport = () => {
      const message = encodeURIComponent(
        `Olá! Preciso de ajuda com minha conta. Status: ${profile.status}. Usuário: ${profile.username}`
      );
      window.open(`https://wa.me/${SUPPORT_WHATSAPP}?text=${message}`, '_blank');
    };

    const handleRenew = async () => {
      if (!renewCode.trim()) {
        toast.error('Digite o código de ativação');
        return;
      }

      setIsRenewing(true);

      try {
        // Validate the activation code
        const { data: validationResult, error: validationError } = await supabase
          .rpc('validate_activation_code', { code_input: renewCode.toUpperCase() });

        if (validationError || !validationResult || validationResult.length === 0 || !validationResult[0].is_valid) {
          toast.error('Código de ativação inválido, expirado ou já utilizado');
          setIsRenewing(false);
          return;
        }

        const accessDurationDays = validationResult[0].access_duration_days || 30;

        // Calculate new expiration date from now
        const newExpiresAt = new Date();
        newExpiresAt.setDate(newExpiresAt.getDate() + accessDurationDays);

        // Update profile with new expiration date
        const { error: updateError } = await supabase
          .from('profiles')
          .update({
            expires_at: newExpiresAt.toISOString(),
            status: 'active',
          })
          .eq('id', user.id);

        if (updateError) {
          toast.error('Erro ao renovar acesso: ' + updateError.message);
          setIsRenewing(false);
          return;
        }

        // Consume the activation code
        await supabase.rpc('consume_activation_code', { 
          code_input: renewCode.toUpperCase(),
          user_id_input: user.id 
        });

        // Log renewal in history
        await supabase
          .from('access_renewals')
          .insert({
            user_id: user.id,
            renewed_by: user.id,
            days_added: accessDurationDays,
            previous_expires_at: profile?.expires_at || null,
            new_expires_at: newExpiresAt.toISOString(),
            renewal_type: 'code',
            activation_code: renewCode.toUpperCase(),
          });

        toast.success(`Acesso renovado por ${accessDurationDays} dias!`);
        window.location.reload();
      } catch (error) {
        console.error('Error renewing access:', error);
        toast.error('Erro ao renovar acesso');
      } finally {
        setIsRenewing(false);
      }
    };

    // Determine the display message
    let displayMessage = statusMessages[profile.status] || 'Sua conta está com acesso restrito.';
    if (isExpired && profile.status === 'active') {
      displayMessage = 'Seu período de acesso expirou.';
    }

    // Show renew option only if expired (not suspended)
    const canRenew = isExpired || profile.status === 'expired';

    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="text-center space-y-6 max-w-md">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-destructive">Acesso Bloqueado</h1>
            <p className="text-muted-foreground">{displayMessage}</p>
          </div>

          {canRenew && (
            <div className="bg-card border border-border rounded-lg p-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="renew-code" className="text-left block">Código de Ativação</Label>
                <Input
                  id="renew-code"
                  placeholder="Digite o código para renovar"
                  value={renewCode}
                  onChange={(e) => setRenewCode(e.target.value.toUpperCase())}
                  className="uppercase"
                  disabled={isRenewing}
                />
              </div>
              <Button 
                onClick={handleRenew} 
                className="w-full gap-2"
                disabled={isRenewing || !renewCode.trim()}
              >
                {isRenewing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Renovando...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4" />
                    Renovar Acesso
                  </>
                )}
              </Button>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Button onClick={handleContactSupport} variant="outline" className="gap-2">
              <MessageCircle className="h-4 w-4" />
              Falar com Suporte
            </Button>
            <Button onClick={signOut} variant="ghost" size="sm">
              Sair
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
