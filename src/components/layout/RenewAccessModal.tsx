import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RefreshCw, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

export function RenewAccessModal() {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { user, profile } = useAuth();

  const handleRenew = async () => {
    if (!code.trim()) {
      toast.error('Digite o código de ativação');
      return;
    }

    if (!user) {
      toast.error('Usuário não autenticado');
      return;
    }

    setIsLoading(true);

    try {
      // Validate the activation code
      const { data: validationResult, error: validationError } = await supabase
        .rpc('validate_activation_code', { code_input: code.toUpperCase() });

      if (validationError || !validationResult || validationResult.length === 0 || !validationResult[0].is_valid) {
        toast.error('Código de ativação inválido, expirado ou já utilizado');
        setIsLoading(false);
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
        setIsLoading(false);
        return;
      }

      // Consume the activation code
      const { error: consumeError } = await supabase
        .rpc('consume_activation_code', { 
          code_input: code.toUpperCase(),
          user_id_input: user.id 
        });

      if (consumeError) {
        console.error('Error consuming activation code:', consumeError);
      }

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
          activation_code: code.toUpperCase(),
        });

      toast.success(`Acesso renovado por ${accessDurationDays} dias!`);
      setCode('');
      setOpen(false);
      
      // Reload page to refresh profile data
      window.location.reload();
    } catch (error) {
      console.error('Error renewing access:', error);
      toast.error('Erro ao renovar acesso');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button 
          variant="outline" 
          size="sm" 
          className="w-full gap-2"
        >
          <RefreshCw className="h-4 w-4" />
          Renovar Acesso
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Renovar Acesso</DialogTitle>
          <DialogDescription>
            Digite um novo código de ativação para estender seu período de acesso.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="activation-code">Código de Ativação</Label>
            <Input
              id="activation-code"
              placeholder="Digite o código"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="uppercase"
              disabled={isLoading}
            />
          </div>
          <Button 
            onClick={handleRenew} 
            className="w-full"
            disabled={isLoading || !code.trim()}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Renovando...
              </>
            ) : (
              'Renovar'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
