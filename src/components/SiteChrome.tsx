import { useEffect, useId, useRef, useState, type ComponentType, type KeyboardEvent } from 'react';
import { Menu, X } from 'lucide-react';
import { api, ApiFailure, errorMessage } from '../account/client';
import { useAccount } from '../account/useAccount';
import { UserIcon } from './Icons';

export type NavItem = { id: string; label: string; href: string; icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }> };

function LogoMark() {
  return <svg viewBox="0 0 32 32" className="h-9 w-9" aria-hidden="true">
    <rect width="32" height="32" rx="10" fill="var(--color-brand-600)" />
    <path d="M8 9 H16 A7 7 0 0 1 16 23 H8 Z" fill="none" stroke="white" strokeWidth="2.2" strokeLinejoin="round" />
    <path d="M3 13 H8 M3 19 H8 M23 16 H29" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
  </svg>;
}

export function SiteHeader({ items, current, onNavigate }: { items: NavItem[]; current: string; onNavigate: (id: string) => void }) {
  const { user, setAccount } = useAccount();
  const [mobile, setMobile] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [notice, setNotice] = useState('');
  const menuId = useId();
  const titleId = useId();
  const openButton = useRef<HTMLButtonElement>(null);
  const mobileDialog = useRef<HTMLDialogElement>(null);
  const firstButton = useRef<HTMLButtonElement>(null);
  const desktopAccount = useRef<HTMLDetailsElement>(null);
  const close = () => {
    setMobile(false);
    mobileDialog.current?.close();
    if (desktopAccount.current) desktopAccount.current.open = false;
  };

  useEffect(() => {
    if (!mobile) return;
    const dialog = mobileDialog.current;
    if (!dialog?.open) dialog?.showModal();
    firstButton.current?.focus();
    const media = window.matchMedia('(min-width: 768px)');
    const resize = () => { if (media.matches) close(); };
    media.addEventListener('change', resize);
    return () => {
      media.removeEventListener('change', resize);
      dialog?.close();
    };
  }, [mobile]);

  useEffect(() => {
    const navigate = () => close();
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  const navigate = (id: string) => { close(); onNavigate(id); };
  const trapFocus = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      openButton.current?.focus();
      return;
    }
    if (event.key !== 'Tab') return;
    const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)')].filter(el => el.getClientRects().length);
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  };
  const logout = async () => {
    setSigningOut(true);
    setNotice('');
    try { await api('/auth/logout', { method: 'POST' }); }
    catch (error) {
      if (!(error instanceof ApiFailure) || error.status !== 401) {
        setNotice(errorMessage(error));
        setSigningOut(false);
        close();
        return;
      }
    }
    setAccount(null);
    setSigningOut(false);
    close();
    location.hash = '#/acceso';
  };

  const links = (small: boolean) => items.map(({ id, label, icon: Icon }) => (
    <button key={id} type="button" onClick={() => navigate(id)} aria-current={current === id ? 'page' : undefined}
      className={small ? 'flex min-h-12 w-full items-center gap-3 rounded-control px-3 text-left ' + (current === id ? 'bg-brand-50 font-semibold text-brand-700' : 'text-ink hover:bg-layer') :
        'nav-pill inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full px-3 text-sm font-semibold transition-all lg:px-4 ' +
        (current === id ? 'bg-surface text-brand-700 shadow-card' : 'text-muted hover:bg-surface/70 hover:text-ink')}>
      <Icon className={small ? 'h-6 w-6' : 'nav-icon hidden h-5 w-5 lg:block'} aria-hidden="true" />{label}
    </button>
  ));
  const accountLinks = <>
    <a href="#/cuenta" className="flex min-h-11 items-center rounded-control px-3 hover:bg-brand-50" onClick={close}>Mi cuenta</a>
    {user?.rol === 'docente' && <a href="#/mis-ejercicios" className="flex min-h-11 items-center rounded-control px-3 hover:bg-brand-50" onClick={close}>Mis ejercicios</a>}
    <button type="button" className="min-h-11 w-full rounded-control px-3 text-left hover:bg-brand-50" disabled={signingOut} onClick={() => void logout()}>
      {signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
    </button>
  </>;

  return <header className="site-header sticky top-0 z-40 border-b border-line bg-surface/85 text-ink backdrop-blur-md">
    <div className="mx-auto grid h-16 max-w-[90rem] grid-cols-[1fr_auto] items-center gap-2 px-4 md:grid-cols-[1fr_auto_1fr]">
      <a href="#/" aria-label="LogicLab, ir al inicio" className="flex min-h-11 w-fit items-center gap-2 whitespace-nowrap text-lg font-extrabold tracking-tight" onClick={close}>
        <LogoMark /><span>Logic<span className="text-brand-600">Lab</span></span>
      </a>
      <nav aria-label="Secciones de LogicLab" className="hidden items-center gap-1 rounded-full border border-line bg-layer p-1 md:flex">{links(false)}</nav>
      <div className="hidden justify-self-end md:block">
        {user ? <details ref={desktopAccount} className="relative" onKeyDown={e => {
          if (e.key !== 'Escape') return;
          e.currentTarget.open = false;
          e.currentTarget.querySelector('summary')?.focus();
        }}>
          <summary className="flex min-h-11 max-w-44 cursor-pointer list-none items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-sm font-semibold hover:border-brand-300">
            <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-600 text-white">{user.nombre.slice(0, 1).toUpperCase()}</span>
            <span className="truncate">{user.nombre}</span><span className="sr-only">, menú de usuario</span><span aria-hidden="true">⌄</span>
          </summary>
          <div className="absolute right-0 mt-2 min-w-44 rounded-card border border-line bg-surface p-1 text-sm text-ink shadow-raised">{accountLinks}</div>
        </details> : <a href="#/acceso" className="flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full bg-brand-600 px-4 text-sm font-semibold text-white shadow-card transition hover:-translate-y-0.5 hover:bg-brand-700 hover:shadow-raised">
          <UserIcon className="h-5 w-5" aria-hidden="true" /><span className="md:max-lg:sr-only">Iniciar sesión</span>
        </a>}
      </div>
      <button ref={openButton} type="button" aria-label="Abrir menú" aria-expanded={mobile} aria-controls={menuId}
        className="grid min-h-11 min-w-11 place-items-center justify-self-end rounded-control border border-line md:hidden" onClick={() => setMobile(true)}><Menu aria-hidden="true" /></button>
    </div>

    <dialog ref={mobileDialog} id={menuId} aria-labelledby={titleId} onCancel={event => {
      event.preventDefault(); close(); openButton.current?.focus();
    }} onKeyDown={trapFocus}
      className="m-0 ml-auto h-full max-h-none w-[min(100%,22rem)] max-w-none border-l border-line bg-surface p-4 text-ink backdrop:bg-chrome/40 md:hidden">
      <div className="flex items-center justify-between">
        <h2 id={titleId} className="font-semibold">Menú</h2>
        <button ref={firstButton} type="button" aria-label="Cerrar menú" className="grid min-h-11 min-w-11 place-items-center rounded-control"
          onClick={() => { close(); openButton.current?.focus(); }}><X aria-hidden="true" /></button>
      </div>
      <nav aria-label="Secciones de LogicLab" className="space-y-1">{links(true)}</nav>
      <div className="mt-3 border-t border-line pt-3">
        {user ? accountLinks : <a href="#/acceso" className="flex min-h-11 items-center rounded-control px-3 hover:bg-brand-50" onClick={close}>Iniciar sesión</a>}
      </div>
    </dialog>
    {notice && <p role="alert" className="mx-auto max-w-[90rem] px-4 pb-2 text-sm">{notice}</p>}
  </header>;
}

export function SiteFooter({ items }: { items: NavItem[] }) {
  return <footer className="mt-10 border-t border-line bg-surface">
    <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-x-3 px-4 py-5 text-sm text-muted">
      <p>LogicLab · Proyecto académico del Equipo 3</p>
      <ul aria-label="Enlaces del pie" className="m-0 flex list-none flex-wrap gap-x-4 p-0">
        {items.map(item => <li key={item.id}><a href={item.href} className="flex min-h-11 items-center underline underline-offset-2 hover:text-ink">{item.label}</a></li>)}
        <li><a href="#/privacidad" className="flex min-h-11 items-center underline underline-offset-2 hover:text-ink">Privacidad</a></li>
      </ul>
    </div>
  </footer>;
}
