import {
  ArrowUpRight,
  CircleAlert,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Command,
  LogIn,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { Link, Outlet, useNavigate } from '@tanstack/react-router';
import { GlassSurface } from '@iacoc/ui';
import { apiClient } from '@iacoc/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { accountNavigation, portalNavigation } from './navigation';
import { switchTheme } from './theme';
import { clearSessionScopedQueryState, useSession, useSettings } from './query';

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    if (!mobileOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [mobileOpen]);
  return (
    <div className="portal-shell">
      <PreferenceApplier />
      <Topbar
        mobileOpen={mobileOpen}
        onToggle={() => setMobileOpen((open) => !open)}
        onNavigate={() => setMobileOpen(false)}
      />
      <div className="portal-body">
        <nav
          className="portal-nav"
          id="app-navigation"
          data-open={mobileOpen}
          aria-label="Navegación principal"
        >
          {portalNavigation.map(({ label, to, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              title={label}
              aria-label={label}
              activeOptions={{ exact: true }}
              onClick={() => setMobileOpen(false)}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <main className="portal-main">
          <Outlet />
        </main>
      </div>
      <CommandPalette />
    </div>
  );
}

function PreferenceApplier() {
  const session = useSession();
  const settings = useSettings(Boolean(session.data?.authenticated));

  useEffect(() => {
    const theme = window.localStorage.getItem('iacoc-v2-theme');
    const fontScale = window.localStorage.getItem('iacoc-v2-font-scale');
    const density = window.localStorage.getItem('iacoc-v2-density');
    const reducedMotion = window.localStorage.getItem('iacoc-v2-reduced-motion');
    if (theme === 'graphite' || theme === 'light') document.documentElement.dataset.theme = theme;
    if (
      fontScale === 'compact' ||
      fontScale === 'normal' ||
      fontScale === 'large' ||
      fontScale === 'xlarge'
    ) {
      document.documentElement.dataset.fontScale = fontScale;
    }
    if (density === 'compact' || density === 'comfortable') {
      document.documentElement.dataset.density = density;
    }
    if (reducedMotion === 'true') document.documentElement.dataset.reducedMotion = 'true';
  }, []);

  useEffect(() => {
    if (!settings.data) return;
    document.documentElement.dataset.theme = settings.data.theme;
    document.documentElement.dataset.fontScale = settings.data.fontScale;
    document.documentElement.dataset.density = settings.data.density ?? 'comfortable';
    document.documentElement.dataset.reducedMotion = settings.data.reducedMotion ? 'true' : 'false';
    window.localStorage.setItem('iacoc-v2-theme', settings.data.theme);
    window.localStorage.setItem('iacoc-v2-font-scale', settings.data.fontScale);
    window.localStorage.setItem('iacoc-v2-density', settings.data.density ?? 'comfortable');
    window.localStorage.setItem(
      'iacoc-v2-reduced-motion',
      settings.data.reducedMotion ? 'true' : 'false',
    );
    window.localStorage.setItem(
      'iacoc-v2-refresh-interval',
      settings.data.refreshIntervalSeconds ?? '5',
    );
  }, [settings.data]);
  return null;
}

function Topbar({
  mobileOpen,
  onToggle,
  onNavigate,
}: {
  mobileOpen: boolean;
  onToggle: () => void;
  onNavigate: () => void;
}) {
  return (
    <header className="portal-header">
      <div className="portal-header-inner">
        <button
          type="button"
          className="portal-menu-toggle"
          aria-label={mobileOpen ? 'Cerrar navegación' : 'Abrir navegación'}
          aria-controls="app-navigation"
          aria-expanded={mobileOpen}
          onClick={onToggle}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <Link className="portal-brand" to="/app/overview" onClick={onNavigate}>
          <img src="/branding/iacp-mark.svg" alt="" />
          <strong>Cyberfuel Cloud</strong>
        </Link>
        <div className="portal-tools">
          <button
            className="portal-search"
            type="button"
            aria-label="Buscar en el portal"
            onClick={() => window.dispatchEvent(new Event('open-command-palette'))}
          >
            <Search size={19} />
          </button>
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}

function ProfileMenu() {
  const { data } = useSession();
  const settings = useSettings(Boolean(data?.authenticated));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [theme, setTheme] = useState<'light' | 'graphite'>(() => {
    if (typeof window === 'undefined') return 'light';
    return (window.localStorage.getItem('iacoc-v2-theme') as 'light' | 'graphite') ?? 'light';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('iacoc-v2-theme', theme);
  }, [theme]);

  async function chooseTheme(next: 'light' | 'graphite', origin: Element) {
    if (next === theme) return;
    switchTheme(next, origin, () => setTheme(next));
    if (data?.csrfToken) {
      try {
        await apiClient.updateSettings({ theme: next }, data.csrfToken);
        await settings.refetch();
      } catch {
        // The local preference remains usable when the settings write is unavailable.
      }
    }
  }

  async function logout() {
    if (data?.csrfToken) await apiClient.logout(data.csrfToken);
    clearSessionScopedQueryState(queryClient);
    await navigate({ to: '/login' });
  }

  return (
    <details className="profile-menu">
      <summary aria-label="Abrir menú de perfil">
        <span className="profile-avatar">
          {data?.user?.username.slice(0, 2).toUpperCase() ?? '—'}
        </span>
        <ChevronDown size={14} />
      </summary>
      <div className="profile-popover">
        <div className="profile-heading">
          <strong>{data?.user?.username ?? 'Sesión local'}</strong>
          <span>{data?.user?.role ?? 'Autenticación requerida'}</span>
        </div>
        {accountNavigation.map(({ label, to }) => (
          <Link key={to} className="portal-account-link" to={to}>
            {label}
          </Link>
        ))}
        <div className="hp-theme-row" role="group" aria-label="Tema">
          <span>Tema</span>
          <span className="hp-theme-switch">
            {(
              [
                ['light', 'Claro', Sun],
                ['graphite', 'Oscuro', Moon],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                aria-label={label}
                title={label}
                aria-pressed={theme === value}
                onClick={(event) => void chooseTheme(value, event.currentTarget)}
              >
                <Icon size={15} aria-hidden="true" />
              </button>
            ))}
          </span>
        </div>
        {data?.authenticated ? (
          <button className="popover-action" onClick={logout}>
            <LogOut size={15} />
            Cerrar sesión
          </button>
        ) : (
          <button className="popover-action" onClick={() => navigate({ to: '/login' })}>
            <LogIn size={15} />
            Iniciar sesión
          </button>
        )}
      </div>
    </details>
  );
}

function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const items = [...portalNavigation, ...accountNavigation].filter((item) =>
    item.label.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );

  useEffect(() => {
    const openPalette = () => setOpen(true);
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('open-command-palette', openPalette);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('open-command-palette', openPalette);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (!open) return null;
  return (
    <div className="command-overlay" role="presentation" onMouseDown={() => setOpen(false)}>
      <div
        className="command-dialog"
        role="dialog"
        aria-modal="true"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="command-search">
          <Command size={17} />
          <input
            autoFocus
            value={search}
            placeholder="Buscar en el portal..."
            onChange={(event) => setSearch(event.target.value)}
          />
          <kbd>ESC</kbd>
        </div>
        <div className="command-results">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.to}
                className="command-result"
                onClick={() => {
                  setOpen(false);
                  setSearch('');
                  navigate({ to: item.to as never });
                }}
              >
                <Icon size={16} />
                <span>{item.label}</span>
                <ArrowUpRight size={14} />
              </button>
            );
          })}
          {items.length === 0 ? <p className="empty-inline">Sin coincidencias.</p> : null}
        </div>
      </div>
    </div>
  );
}

export function PageFrame({
  eyebrow,
  title,
  description,
  onRefresh,
  children,
}: PropsWithChildren<{
  eyebrow: string;
  title: string;
  description: string;
  onRefresh?: () => void | Promise<unknown>;
}>) {
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  async function refreshPage() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      if (onRefresh) await onRefresh();
      else await queryClient.invalidateQueries({ type: 'active' });
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="page-frame">
      <header className="page-heading">
        <h1>{title}</h1>
        <span className="page-heading-context" title={description}>
          {eyebrow}
        </span>
        <button
          className="page-heading-mark page-refresh-button"
          type="button"
          aria-label={refreshing ? 'Actualizando datos' : 'Actualizar datos de esta vista'}
          title="Actualizar datos de esta vista"
          disabled={refreshing}
          onClick={() => void refreshPage()}
        >
          <RefreshCw size={16} className={refreshing ? 'refresh-spin' : undefined} />
          <span>{refreshing ? 'Actualizando' : 'Actualizar'}</span>
        </button>
      </header>
      {children}
    </div>
  );
}

export function DetailModal({
  open,
  title,
  subtitle,
  onClose,
  children,
  className = '',
  titleId = 'detail-modal-title',
}: PropsWithChildren<{
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  className?: string;
  titleId?: string;
}>) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
      if (event.key !== 'Tab') return;
      const nodes = Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], summary, input:not([disabled]), select:not([disabled]), [tabindex="0"]',
        ) ?? [],
      ).filter((node) => node.getClientRects().length);
      const first = nodes[0];
      const last = nodes.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    };
  }, [open]);

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          className="detail-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.15, ease: 'easeOut' }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={panelRef}
            className={['detail-modal', className].filter(Boolean).join(' ')}
            initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduceMotion ? 0 : 4 }}
            transition={{ duration: reduceMotion ? 0 : 0.16, ease: 'easeOut' }}
          >
            <div className="detail-modal-header">
              <div>
                <h2 id={titleId}>{title}</h2>
                {subtitle ? <p>{subtitle}</p> : null}
              </div>
              <button
                ref={closeButtonRef}
                className="icon-button"
                type="button"
                aria-label="Cerrar detalle"
                onClick={onClose}
              >
                <X size={17} />
              </button>
            </div>
            <div
              className="detail-modal-body"
              role="region"
              aria-label="Contenido del detalle"
              tabIndex={0}
            >
              {children}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

export function Pagination({
  page,
  count,
  label,
  busy,
  onPage,
}: {
  page?: { total: number | null; limit: number; offset: number; nextOffset: number | null };
  count: number;
  label: string;
  busy: boolean;
  onPage: (offset: number) => void;
}) {
  if (!page || (page.offset === 0 && page.nextOffset === null)) return null;
  return (
    <nav className="pagination" aria-label={label}>
      <span>
        {count ? `${page.offset + 1}–${page.offset + count}` : 'Sin registros'}
        {page.total !== null ? ` de ${page.total}` : ''}
      </span>
      <div>
        <button
          className="icon-button"
          type="button"
          aria-label="Página anterior"
          disabled={busy || page.offset === 0}
          onClick={() => onPage(Math.max(0, page.offset - page.limit))}
        >
          <ChevronLeft size={16} />
        </button>
        <button
          className="icon-button"
          type="button"
          aria-label="Página siguiente"
          disabled={busy || page.nextOffset === null}
          onClick={() => {
            if (page.nextOffset !== null) onPage(page.nextOffset);
          }}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}

export function FreshnessIndicator({
  updatedAt,
  fetching = false,
  label = 'evidencia',
}: {
  updatedAt?: number;
  fetching?: boolean;
  label?: string;
}) {
  const age = updatedAt ? Math.max(0, Math.round((Date.now() - updatedAt) / 1000)) : null;
  const text = fetching
    ? `Actualizando ${label}…`
    : age === null
      ? `Sin ${label}`
      : age < 5
        ? `${label} actualizada ahora`
        : `${label} hace ${age}s`;
  return (
    <span className={['freshness-indicator', fetching ? 'freshness-fetching' : ''].join(' ')}>
      <span aria-hidden="true" />
      {text}
    </span>
  );
}

export function LoginRequired() {
  const navigate = useNavigate();
  return (
    <GlassSurface className="empty-state">
      <ShieldCheck size={30} />
      <h2>Sesión requerida</h2>
      <p>Las rutas operativas requieren una sesión local autenticada.</p>
      <button className="button button-primary" onClick={() => navigate({ to: '/login' })}>
        Iniciar sesión
      </button>
    </GlassSurface>
  );
}

export function LoadingState({ label = 'Cargando estructura...' }: { label?: string }) {
  return (
    <GlassSurface className="loading-state">
      <div className="loading-orb" />
      <span>{label}</span>
    </GlassSurface>
  );
}

export function UnavailableState({ reason }: { reason: string }) {
  return (
    <GlassSurface className="empty-state">
      <Clock3 size={28} />
      <h2>Capacidad no disponible</h2>
      <p>{reason}</p>
      <span className="state-note">No mostramos datos sintéticos ni inferimos salud remota.</span>
    </GlassSurface>
  );
}

export function EvidenceState({
  title = 'Sin datos',
  reason,
  tone = 'neutral',
}: {
  title?: string;
  reason: string;
  tone?: 'neutral' | 'warning' | 'error';
}) {
  return (
    <div className={['evidence-state', `evidence-state-${tone}`].join(' ')} role="status">
      {tone === 'error' ? <CircleAlert size={18} /> : <Clock3 size={18} />}
      <div>
        <strong>{title}</strong>
        <span>{reason}</span>
      </div>
    </div>
  );
}

export function DetailFact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="detail-fact">
      <span>{label}</span>
      <strong className="detail-fact-value">{value}</strong>
    </div>
  );
}

export function WorkspaceLayout() {
  return <AppShell />;
}
