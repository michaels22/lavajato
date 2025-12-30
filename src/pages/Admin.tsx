import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Trash2, Edit2, Check, X, Key, RefreshCw, Plus, Shield, Lock, Copy, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface UserProfile {
  id: string;
  username: string;
  full_name: string;
  status: 'pending' | 'active' | 'suspended' | 'expired';
  activated_at: string | null;
  expires_at: string | null;
  created_at: string;
  email?: string;
  is_admin?: boolean;
}

interface ActivationCode {
  id: string;
  code: string;
  is_used: boolean;
  expires_at: string | null;
  created_at: string;
  max_uses: number;
  current_uses: number;
  access_duration_days: number;
}

interface AccessRenewal {
  id: string;
  user_id: string;
  renewed_by: string | null;
  days_added: number;
  previous_expires_at: string | null;
  new_expires_at: string;
  renewal_type: string;
  activation_code: string | null;
  created_at: string;
  user_profile?: { username: string; full_name: string };
  admin_profile?: { username: string; full_name: string };
}

const statusLabels: Record<string, string> = {
  pending: 'Pendente',
  active: 'Ativo',
  suspended: 'Suspenso',
  expired: 'Expirado',
};

const statusColors: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  pending: 'secondary',
  active: 'default',
  suspended: 'destructive',
  expired: 'outline',
};

export default function Admin() {
  const navigate = useNavigate();
  const { isAdmin, isLoading, user } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [codes, setCodes] = useState<ActivationCode[]>([]);
  const [renewals, setRenewals] = useState<AccessRenewal[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<string | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [newCodeDialogOpen, setNewCodeDialogOpen] = useState(false);
  const [newCode, setNewCode] = useState({ code: '', expiresInDays: '365', maxUses: '1', accessDurationDays: '30' });
  const [editCodeDialogOpen, setEditCodeDialogOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<ActivationCode | null>(null);
  
  // Password reset states
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [passwordUser, setPasswordUser] = useState<UserProfile | null>(null);
  const [tempPassword, setTempPassword] = useState('');

  // Renew access states
  const [renewDialogOpen, setRenewDialogOpen] = useState(false);
  const [renewUser, setRenewUser] = useState<UserProfile | null>(null);
  const [renewDays, setRenewDays] = useState('30');

  useEffect(() => {
    if (!isLoading && !isAdmin) {
      toast.error('Acesso negado');
      navigate('/');
    }
  }, [isAdmin, isLoading, navigate]);

  useEffect(() => {
    if (isAdmin) {
      fetchData();
    }
  }, [isAdmin]);

  const fetchData = async () => {
    setLoadingData(true);
    try {
      // Fetch profiles
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (profilesError) throw profilesError;

      // Fetch roles for each user
      const { data: rolesData } = await supabase
        .from('user_roles')
        .select('user_id, role');

      const usersWithRoles = (profilesData || []).map(profile => ({
        ...profile,
        is_admin: rolesData?.some(r => r.user_id === profile.id && r.role === 'admin') || false,
      }));

      setUsers(usersWithRoles as UserProfile[]);

      // Fetch activation codes
      const { data: codesData, error: codesError } = await supabase
        .from('activation_codes')
        .select('*')
        .order('created_at', { ascending: false });

      if (codesError) throw codesError;
      setCodes(codesData || []);

      // Fetch access renewals with user profiles
      const { data: renewalsData, error: renewalsError } = await supabase
        .from('access_renewals')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (renewalsError) throw renewalsError;

      // Map renewals with user info
      const renewalsWithProfiles = (renewalsData || []).map(renewal => {
        const userProfile = profilesData?.find(p => p.id === renewal.user_id);
        const adminProfile = profilesData?.find(p => p.id === renewal.renewed_by);
        return {
          ...renewal,
          user_profile: userProfile ? { username: userProfile.username, full_name: userProfile.full_name } : undefined,
          admin_profile: adminProfile ? { username: adminProfile.username, full_name: adminProfile.full_name } : undefined,
        };
      });

      setRenewals(renewalsWithProfiles as AccessRenewal[]);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Erro ao carregar dados');
    } finally {
      setLoadingData(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;

    try {
      // Delete from profiles (will cascade to auth.users)
      const { error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', userToDelete);

      if (error) throw error;

      toast.success('Usuário removido!');
      fetchData();
    } catch (error) {
      console.error('Error deleting user:', error);
      toast.error('Erro ao remover usuário');
    } finally {
      setDeleteConfirmOpen(false);
      setUserToDelete(null);
    }
  };

  const handleEditUser = async () => {
    if (!editingUser) return;

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          username: editingUser.username,
          full_name: editingUser.full_name,
          status: editingUser.status,
          expires_at: editingUser.expires_at,
        })
        .eq('id', editingUser.id);

      if (error) throw error;

      // Update admin role if changed
      if (editingUser.is_admin) {
        await supabase
          .from('user_roles')
          .upsert({ user_id: editingUser.id, role: 'admin' }, { onConflict: 'user_id,role' });
      } else {
        await supabase
          .from('user_roles')
          .delete()
          .eq('user_id', editingUser.id)
          .eq('role', 'admin');
      }

      toast.success('Usuário atualizado!');
      setEditDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error updating user:', error);
      toast.error('Erro ao atualizar usuário');
    }
  };

  const handleRenewUser = async () => {
    if (!renewUser || !user) return;

    const days = parseInt(renewDays) || 30;
    if (days < 1 || days > 3650) {
      toast.error('Dias deve ser entre 1 e 3650');
      return;
    }

    try {
      const previousExpiresAt = renewUser.expires_at;
      const newExpiry = new Date();
      newExpiry.setDate(newExpiry.getDate() + days);

      const { error } = await supabase
        .from('profiles')
        .update({
          status: 'active',
          expires_at: newExpiry.toISOString(),
        })
        .eq('id', renewUser.id);

      if (error) throw error;

      // Log renewal in history
      await supabase
        .from('access_renewals')
        .insert({
          user_id: renewUser.id,
          renewed_by: user.id,
          days_added: days,
          previous_expires_at: previousExpiresAt,
          new_expires_at: newExpiry.toISOString(),
          renewal_type: 'admin',
        });

      toast.success(`Acesso renovado por ${days} dias!`);
      setRenewDialogOpen(false);
      setRenewUser(null);
      setRenewDays('30');
      fetchData();
    } catch (error) {
      console.error('Error renewing user:', error);
      toast.error('Erro ao renovar acesso');
    }
  };

  const handleActivateUser = async (userId: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          status: 'active',
          activated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (error) throw error;

      toast.success('Usuário ativado!');
      fetchData();
    } catch (error) {
      console.error('Error activating user:', error);
      toast.error('Erro ao ativar usuário');
    }
  };

  const handleSuspendUser = async (userId: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ status: 'suspended' })
        .eq('id', userId);

      if (error) throw error;

      toast.success('Usuário suspenso!');
      fetchData();
    } catch (error) {
      console.error('Error suspending user:', error);
      toast.error('Erro ao suspender usuário');
    }
  };

  const handleCreateCode = async () => {
    if (!newCode.code) {
      toast.error('Código é obrigatório');
      return;
    }

    // Validate code format (4-20 alphanumeric characters)
    const codeFormatted = newCode.code.toUpperCase();
    if (!/^[A-Z0-9]{4,20}$/.test(codeFormatted)) {
      toast.error('Código deve ter 4-20 caracteres alfanuméricos');
      return;
    }

    // Validate max_uses range
    const maxUsesValue = parseInt(newCode.maxUses) || 1;
    if (maxUsesValue < 1 || maxUsesValue > 1000) {
      toast.error('Máximo de usos deve ser entre 1 e 1000');
      return;
    }

    // Validate access_duration_days range
    const durationValue = parseInt(newCode.accessDurationDays) || 30;
    if (durationValue < 1 || durationValue > 3650) {
      toast.error('Duração de acesso deve ser entre 1 e 3650 dias');
      return;
    }

    try {
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + parseInt(newCode.expiresInDays));

      const { error } = await supabase
        .from('activation_codes')
        .insert({
          code: codeFormatted,
          expires_at: expiresAt.toISOString(),
          max_uses: maxUsesValue,
          access_duration_days: durationValue,
        });

      if (error) {
        if (error.code === '23505') {
          toast.error('Este código já existe');
        } else {
          throw error;
        }
        return;
      }

      toast.success('Código criado!');
      setNewCodeDialogOpen(false);
      setNewCode({ code: '', expiresInDays: '365', maxUses: '1', accessDurationDays: '30' });
      fetchData();
    } catch (error) {
      console.error('Error creating code:', error);
      toast.error('Erro ao criar código');
    }
  };

  const handleDeleteCode = async (codeId: string) => {
    try {
      const { error } = await supabase
        .from('activation_codes')
        .delete()
        .eq('id', codeId);

      if (error) throw error;

      toast.success('Código removido!');
      fetchData();
    } catch (error) {
      console.error('Error deleting code:', error);
      toast.error('Erro ao remover código');
    }
  };

  const handleEditCode = async () => {
    if (!editingCode) return;

    // Validate max_uses range
    if (editingCode.max_uses < 1 || editingCode.max_uses > 1000) {
      toast.error('Máximo de usos deve ser entre 1 e 1000');
      return;
    }

    // Validate access_duration_days range
    if (editingCode.access_duration_days < 1 || editingCode.access_duration_days > 3650) {
      toast.error('Duração de acesso deve ser entre 1 e 3650 dias');
      return;
    }

    try {
      const { error } = await supabase
        .from('activation_codes')
        .update({
          max_uses: editingCode.max_uses,
          access_duration_days: editingCode.access_duration_days,
          expires_at: editingCode.expires_at,
        })
        .eq('id', editingCode.id);

      if (error) throw error;

      toast.success('Código atualizado!');
      setEditCodeDialogOpen(false);
      setEditingCode(null);
      fetchData();
    } catch (error) {
      console.error('Error updating code:', error);
      toast.error('Erro ao atualizar código');
    }
  };

  const handleResetPassword = async () => {
    if (!passwordUser || !tempPassword) return;

    if (tempPassword.length < 6) {
      toast.error('A senha deve ter pelo menos 6 caracteres');
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('reset-user-password', {
        body: {
          user_id: passwordUser.id,
          new_password: tempPassword,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success('Senha redefinida! O usuário precisará criar uma nova senha ao fazer login.');
      setPasswordDialogOpen(false);
      setPasswordUser(null);
      setTempPassword('');
    } catch (error: any) {
      console.error('Error resetting password:', error);
      toast.error(error.message || 'Erro ao redefinir senha');
    }
  };

  if (isLoading || loadingData) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir este usuário? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteUser} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edit User Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Usuário</DialogTitle>
          </DialogHeader>
          {editingUser && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nome Completo</Label>
                <Input
                  value={editingUser.full_name}
                  onChange={(e) => setEditingUser({ ...editingUser, full_name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Usuário</Label>
                <Input
                  value={editingUser.username}
                  onChange={(e) => setEditingUser({ ...editingUser, username: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={editingUser.status}
                  onValueChange={(value) => setEditingUser({ ...editingUser, status: value as UserProfile['status'] })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pendente</SelectItem>
                    <SelectItem value="active">Ativo</SelectItem>
                    <SelectItem value="suspended">Suspenso</SelectItem>
                    <SelectItem value="expired">Expirado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Expira em</Label>
                <Input
                  type="date"
                  value={editingUser.expires_at?.split('T')[0] || ''}
                  onChange={(e) => setEditingUser({ 
                    ...editingUser, 
                    expires_at: e.target.value ? new Date(e.target.value).toISOString() : null 
                  })}
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is-admin"
                  checked={editingUser.is_admin || false}
                  onChange={(e) => setEditingUser({ ...editingUser, is_admin: e.target.checked })}
                  className="h-4 w-4"
                />
                <Label htmlFor="is-admin" className="flex items-center gap-1">
                  <Shield className="h-4 w-4" />
                  Administrador
                </Label>
              </div>
              <Button onClick={handleEditUser} className="w-full gradient-primary">
                Salvar Alterações
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* New Code Dialog */}
      <Dialog open={newCodeDialogOpen} onOpenChange={setNewCodeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo Código de Ativação</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Código</Label>
              <Input
                value={newCode.code}
                onChange={(e) => setNewCode({ ...newCode, code: e.target.value.toUpperCase() })}
                placeholder="EX: PROMO2024"
              />
            </div>
            <div className="space-y-2">
              <Label>Máximo de usos</Label>
              <Input
                type="number"
                value={newCode.maxUses}
                onChange={(e) => setNewCode({ ...newCode, maxUses: e.target.value })}
                min="1"
                placeholder="Quantos usuários podem usar este código"
              />
            </div>
            <div className="space-y-2">
              <Label>Duração do acesso (dias)</Label>
              <Input
                type="number"
                value={newCode.accessDurationDays}
                onChange={(e) => setNewCode({ ...newCode, accessDurationDays: e.target.value })}
                min="1"
                placeholder="Por quantos dias o usuário terá acesso"
              />
            </div>
            <div className="space-y-2">
              <Label>Código válido por (dias)</Label>
              <Input
                type="number"
                value={newCode.expiresInDays}
                onChange={(e) => setNewCode({ ...newCode, expiresInDays: e.target.value })}
                min="1"
                placeholder="Por quantos dias o código pode ser usado"
              />
            </div>
            <Button onClick={handleCreateCode} className="w-full gradient-primary">
              Criar Código
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Code Dialog */}
      <Dialog open={editCodeDialogOpen} onOpenChange={(open) => {
        setEditCodeDialogOpen(open);
        if (!open) setEditingCode(null);
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Código de Ativação</DialogTitle>
          </DialogHeader>
          {editingCode && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Código</Label>
                <Input
                  value={editingCode.code}
                  disabled
                  className="bg-muted"
                />
              </div>
              <div className="space-y-2">
                <Label>Máximo de usos</Label>
                <Input
                  type="number"
                  value={editingCode.max_uses}
                  onChange={(e) => setEditingCode({ ...editingCode, max_uses: parseInt(e.target.value) || 1 })}
                  min="1"
                />
              </div>
              <div className="space-y-2">
                <Label>Duração do acesso (dias)</Label>
                <Input
                  type="number"
                  value={editingCode.access_duration_days}
                  onChange={(e) => setEditingCode({ ...editingCode, access_duration_days: parseInt(e.target.value) || 30 })}
                  min="1"
                />
              </div>
              <div className="space-y-2">
                <Label>Expira em</Label>
                <Input
                  type="date"
                  value={editingCode.expires_at?.split('T')[0] || ''}
                  onChange={(e) => setEditingCode({ 
                    ...editingCode, 
                    expires_at: e.target.value ? new Date(e.target.value).toISOString() : null 
                  })}
                />
              </div>
              <div className="text-sm text-muted-foreground">
                Usos atuais: {editingCode.current_uses}/{editingCode.max_uses}
              </div>
              <Button onClick={handleEditCode} className="w-full gradient-primary">
                Salvar Alterações
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Password Reset Dialog */}
      <Dialog open={passwordDialogOpen} onOpenChange={(open) => {
        setPasswordDialogOpen(open);
        if (!open) {
          setPasswordUser(null);
          setTempPassword('');
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              Redefinir Senha
            </DialogTitle>
          </DialogHeader>
          {passwordUser && (
            <div className="space-y-4">
              <p className="text-muted-foreground">
                Defina uma nova senha temporária para <strong>{passwordUser.full_name}</strong> ({passwordUser.username}).
              </p>
              <p className="text-sm text-muted-foreground">
                O usuário será obrigado a criar uma nova senha ao fazer login.
              </p>
              <div className="space-y-2">
                <Label>Nova Senha Temporária</Label>
                <Input
                  type="text"
                  value={tempPassword}
                  onChange={(e) => setTempPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                />
              </div>
              <Button onClick={handleResetPassword} className="w-full gradient-primary">
                Redefinir Senha
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Renew Access Dialog */}
      <Dialog open={renewDialogOpen} onOpenChange={(open) => {
        setRenewDialogOpen(open);
        if (!open) {
          setRenewUser(null);
          setRenewDays('30');
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5" />
              Renovar Acesso
            </DialogTitle>
          </DialogHeader>
          {renewUser && (
            <div className="space-y-4">
              <p className="text-muted-foreground">
                Renovar acesso de <strong>{renewUser.full_name}</strong> ({renewUser.username}).
              </p>
              <div className="space-y-2">
                <Label>Dias de acesso</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={renewDays === '30' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setRenewDays('30')}
                  >
                    30 dias
                  </Button>
                  <Button
                    type="button"
                    variant={renewDays === '90' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setRenewDays('90')}
                  >
                    90 dias
                  </Button>
                  <Button
                    type="button"
                    variant={renewDays === '365' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setRenewDays('365')}
                  >
                    1 ano
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Ou digite um valor customizado</Label>
                <Input
                  type="number"
                  value={renewDays}
                  onChange={(e) => setRenewDays(e.target.value)}
                  min="1"
                  max="3650"
                  placeholder="Dias"
                />
              </div>
              <Button onClick={handleRenewUser} className="w-full gradient-primary">
                Renovar por {renewDays} dias
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Header */}
      <div className="flex items-center justify-between animate-fade-in">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Shield className="h-8 w-8 text-primary" />
            Painel Admin
          </h1>
          <p className="text-muted-foreground">Gerencie usuários e códigos de ativação</p>
        </div>
      </div>

      {/* Users Table */}
      <Card className="animate-slide-up">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Usuários ({users.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuário</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Expira em</TableHead>
                <TableHead>Criado em</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      {user.username}
                      {user.is_admin && (
                        <Badge variant="default" className="text-xs">
                          <Shield className="h-3 w-3 mr-1" />
                          Admin
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{user.full_name}</TableCell>
                  <TableCell>
                    <Badge variant={statusColors[user.status]}>
                      {statusLabels[user.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {user.expires_at 
                      ? user.expires_at.split('T')[0].split('-').reverse().join('/')
                      : '-'}
                  </TableCell>
                  <TableCell>
                    {user.created_at.split('T')[0].split('-').reverse().join('/')}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {/* Ativar - apenas para pendentes que não são admin */}
                      {user.status === 'pending' && !user.is_admin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleActivateUser(user.id)}
                          title="Ativar"
                        >
                          <Check className="h-4 w-4 text-green-500" />
                        </Button>
                      )}
                      {/* Suspender - apenas para ativos que não são admin */}
                      {user.status === 'active' && !user.is_admin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleSuspendUser(user.id)}
                          title="Suspender"
                        >
                          <X className="h-4 w-4 text-orange-500" />
                        </Button>
                      )}
                      {/* Renovar - apenas para não admin */}
                      {!user.is_admin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setRenewUser(user);
                            setRenewDialogOpen(true);
                          }}
                          title="Renovar Acesso"
                        >
                          <RefreshCw className="h-4 w-4 text-blue-500" />
                        </Button>
                      )}
                      {/* Redefinir Senha - apenas para não admin */}
                      {!user.is_admin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setPasswordUser(user);
                            setPasswordDialogOpen(true);
                          }}
                          title="Redefinir Senha"
                        >
                          <Lock className="h-4 w-4 text-purple-500" />
                        </Button>
                      )}
                      {/* Editar - apenas para não admin */}
                      {!user.is_admin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditingUser(user);
                            setEditDialogOpen(true);
                          }}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      )}
                      {/* Excluir - apenas para não admin */}
                      {!user.is_admin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setUserToDelete(user.id);
                            setDeleteConfirmOpen(true);
                          }}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Activation Codes Table */}
      <Card className="animate-slide-up" style={{ animationDelay: '100ms' }}>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5 text-primary" />
            Códigos de Ativação ({codes.length})
          </CardTitle>
          <Button onClick={() => setNewCodeDialogOpen(true)} className="gradient-primary">
            <Plus className="mr-2 h-4 w-4" />
            Novo Código
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Usos</TableHead>
                <TableHead>Duração Acesso</TableHead>
                <TableHead>Expira em</TableHead>
                <TableHead>Criado em</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {codes.map((code) => {
                const isFullyUsed = code.current_uses >= code.max_uses;
                return (
                  <TableRow key={code.id}>
                    <TableCell className="font-mono font-medium">
                      <div className="flex items-center gap-2">
                        {code.code}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => {
                            navigator.clipboard.writeText(code.code);
                            toast.success('Código copiado!');
                          }}
                          title="Copiar código"
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={isFullyUsed ? 'secondary' : 'default'}>
                        {isFullyUsed ? 'Esgotado' : 'Disponível'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className={isFullyUsed ? 'text-muted-foreground' : ''}>
                        {code.current_uses}/{code.max_uses}
                      </span>
                    </TableCell>
                    <TableCell>{code.access_duration_days} dias</TableCell>
                    <TableCell>
                      {code.expires_at 
                        ? code.expires_at.split('T')[0].split('-').reverse().join('/')
                        : '-'}
                    </TableCell>
                    <TableCell>
                      {code.created_at.split('T')[0].split('-').reverse().join('/')}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditingCode(code);
                            setEditCodeDialogOpen(true);
                          }}
                          title="Editar"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteCode(code.id)}
                          className="text-destructive hover:text-destructive"
                          title="Excluir"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Renewal History Table */}
      <Card className="animate-slide-up" style={{ animationDelay: '200ms' }}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            Histórico de Renovações ({renewals.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuário</TableHead>
                <TableHead>Renovado por</TableHead>
                <TableHead>Dias</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Nova Expiração</TableHead>
                <TableHead>Data</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {renewals.map((renewal) => (
                <TableRow key={renewal.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{renewal.user_profile?.full_name || 'N/A'}</p>
                      <p className="text-xs text-muted-foreground">@{renewal.user_profile?.username || 'N/A'}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    {renewal.renewal_type === 'admin' && renewal.admin_profile ? (
                      <div>
                        <p className="text-sm">{renewal.admin_profile.full_name}</p>
                        <p className="text-xs text-muted-foreground">@{renewal.admin_profile.username}</p>
                      </div>
                    ) : renewal.renewal_type === 'code' ? (
                      <span className="text-sm text-muted-foreground">Código: {renewal.activation_code}</span>
                    ) : (
                      <span className="text-sm text-muted-foreground">Próprio usuário</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">+{renewal.days_added} dias</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={renewal.renewal_type === 'admin' ? 'default' : 'secondary'}>
                      {renewal.renewal_type === 'admin' ? 'Admin' : renewal.renewal_type === 'code' ? 'Código' : 'Manual'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {renewal.new_expires_at.split('T')[0].split('-').reverse().join('/')}
                  </TableCell>
                  <TableCell>
                    {renewal.created_at.split('T')[0].split('-').reverse().join('/')}
                  </TableCell>
                </TableRow>
              ))}
              {renewals.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    Nenhuma renovação registrada
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
