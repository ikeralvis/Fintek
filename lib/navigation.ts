import {
  Home, List, PieChart, Plane, RefreshCw, Settings, Sparkles, Target, TrendingUp, Wallet,
  type LucideIcon,
} from 'lucide-react';

/**
 * Única lista de secciones de la app. La usan las tres navegaciones, así todas enseñan lo mismo:
 *   - SideNav (lg en adelante): todas, agrupadas por `group`.
 *   - TopNav (md a lg, iPad en vertical): las de `tablet` en la barra y el resto en "Más".
 *   - BottomNav (móvil): las de `mobile` en la barra y el resto en la hoja "Más".
 */
export type NavGroup = 'daily' | 'plan' | 'analyze' | 'system';

export const NAV_GROUPS: { id: NavGroup; label: string }[] = [
  { id: 'daily', label: 'Día a día' },
  { id: 'plan', label: 'Planificar' },
  { id: 'analyze', label: 'Analizar' },
];

export type NavItem = {
  key: string;
  name: string;
  href: string;
  icon: LucideIcon;
  /** Solo activo en la ruta exacta (Inicio), no en sus subrutas. */
  exact?: boolean;
  group: NavGroup;
  tablet: boolean;
  mobile: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { key: 'home', name: 'Inicio', href: '/dashboard', icon: Home, exact: true, group: 'daily', tablet: true, mobile: true },
  { key: 'tx', name: 'Movimientos', href: '/dashboard/transacciones', icon: List, group: 'daily', tablet: true, mobile: true },
  { key: 'accounts', name: 'Cuentas', href: '/dashboard/cuentas', icon: Wallet, group: 'daily', tablet: true, mobile: true },
  { key: 'budgets', name: 'Presupuestos', href: '/dashboard/presupuestos', icon: Target, group: 'plan', tablet: false, mobile: false },
  { key: 'subs', name: 'Pagos automáticos', href: '/dashboard/suscripciones', icon: RefreshCw, group: 'plan', tablet: true, mobile: false },
  { key: 'trips', name: 'Viajes', href: '/dashboard/viajes', icon: Plane, group: 'plan', tablet: false, mobile: false },
  { key: 'stats', name: 'Estadísticas', href: '/dashboard/estadisticas', icon: PieChart, group: 'analyze', tablet: true, mobile: false },
  { key: 'invest', name: 'Inversiones', href: '/dashboard/inversiones', icon: TrendingUp, group: 'analyze', tablet: false, mobile: false },
  { key: 'ai', name: 'Predicción IA', href: '/dashboard/analisis', icon: Sparkles, group: 'analyze', tablet: false, mobile: false },
  { key: 'settings', name: 'Configuración', href: '/dashboard/configuracion', icon: Settings, group: 'system', tablet: false, mobile: false },
];

export const NEW_TRANSACTION_HREF = '/dashboard/transacciones/nueva';

export function isNavActive(pathname: string, item: Pick<NavItem, 'href' | 'exact'>): boolean {
  if (pathname.startsWith(NEW_TRANSACTION_HREF)) return false;
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
