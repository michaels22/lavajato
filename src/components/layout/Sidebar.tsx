import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Package, 
  Receipt, 
  Users, 
  Car,
  Droplets,
  Shield,
  LogOut,
  Menu,
  X,
  Calendar
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { format, differenceInDays, isPast } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { useState } from 'react';
import { RenewAccessModal } from './RenewAccessModal';

const navItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/' },
  { icon: Car, label: 'Lavagens', path: '/washes' },
  { icon: Users, label: 'Funcionários', path: '/employees' },
  { icon: Package, label: 'Produtos', path: '/products' },
  { icon: Receipt, label: 'Despesas', path: '/expenses' },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const { isAdmin, profile, signOut } = useAuth();

  const handleClick = () => {
    onNavigate?.();
  };

  return (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className="flex h-16 items-center gap-3 px-6 border-b border-sidebar-border">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl gradient-primary shadow-glow">
          <Droplets className="h-5 w-5 text-primary-foreground" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-sidebar-foreground">LavaJato</h1>
          <p className="text-xs text-sidebar-foreground/60">Sistema de Gestão</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 p-4">
        {/* Menu principal - oculto para admins */}
        {!isAdmin && navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={handleClick}
              className={cn(
                'flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-all duration-200',
                isActive
                  ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-glow'
                  : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground'
              )}
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </Link>
          );
        })}
        
        {/* Menu admin - visível apenas para admins */}
        {isAdmin && (
          <Link
            to="/admin"
            onClick={handleClick}
            className={cn(
              'flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-all duration-200',
              location.pathname === '/admin'
                ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-glow'
                : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground'
            )}
          >
            <Shield className="h-5 w-5" />
            Admin
          </Link>
        )}
      </nav>

      {/* User info & Logout */}
      <div className="p-4 border-t border-sidebar-border space-y-3">
        {profile && (
          <div className="rounded-lg bg-sidebar-accent p-3 space-y-2">
            <div>
              <p className="text-sm font-medium text-sidebar-foreground truncate">
                {profile.full_name}
              </p>
              <p className="text-xs text-sidebar-foreground/60 truncate">
                @{profile.username}
              </p>
            </div>
            {profile.expires_at && (
              <div className={cn(
                "flex items-center gap-2 text-xs rounded-md px-2 py-1.5",
                isPast(new Date(profile.expires_at)) 
                  ? "bg-destructive/20 text-destructive"
                  : differenceInDays(new Date(profile.expires_at), new Date()) <= 7
                    ? "bg-yellow-500/20 text-yellow-500"
                    : "bg-primary/10 text-primary"
              )}>
                <Calendar className="h-3 w-3" />
                <span>
                  {isPast(new Date(profile.expires_at)) 
                    ? "Expirado"
                    : `Vence: ${format(new Date(profile.expires_at), "dd/MM/yyyy", { locale: ptBR })}`
                  }
                </span>
              </div>
            )}
            {!isAdmin && <RenewAccessModal />}
          </div>
        )}
        <Button 
          variant="ghost" 
          className="w-full justify-start text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
          onClick={() => {
            handleClick();
            signOut();
          }}
        >
          <LogOut className="mr-2 h-4 w-4" />
          Sair
        </Button>
      </div>
    </div>
  );
}

export function Sidebar() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Mobile Header */}
      <header className="fixed top-0 left-0 right-0 z-50 flex h-16 items-center justify-between border-b border-border bg-background px-4 lg:hidden">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl gradient-primary shadow-glow">
            <Droplets className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-bold">LavaJato</h1>
          </div>
        </div>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="h-6 w-6" />
              <span className="sr-only">Menu</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0 bg-sidebar">
            <SidebarContent onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </header>

      {/* Desktop Sidebar */}
      <aside className="fixed left-0 top-0 z-40 hidden h-screen w-64 bg-sidebar border-r border-sidebar-border lg:block">
        <SidebarContent />
      </aside>
    </>
  );
}
