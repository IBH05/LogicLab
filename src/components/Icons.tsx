/* Iconos propios de la navegación: trazo de 1.8 y un acento de color suave. */
import type { ReactNode } from 'react';

type IconProps = { className?: string; 'aria-hidden'?: boolean | 'true' };

const icon = (content: ReactNode) => function Icon(props: IconProps) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>{content}</svg>;
};

export const HomeIcon = icon(<>
  <path d="M5 10v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9" fill="currentColor" fillOpacity="0.14" />
  <path d="M3 11.5 12 4l9 7.5" /><path d="M10 20v-5h4v5" />
</>);

export const CalculatorIcon = icon(<>
  <rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="currentColor" fillOpacity="0.14" />
  <path d="M7 9h4M9 7v4M14 9h3M7.5 14.5l3 3M10.5 14.5l-3 3M14 14.5h3M14 17.5h3" />
</>);

export const GateIcon = icon(<>
  <path d="M7 5h5a7 7 0 0 1 0 14H7Z" fill="currentColor" fillOpacity="0.14" />
  <path d="M2.5 9H7M2.5 15H7M19 12h2.5" />
</>);

export const TargetIcon = icon(<>
  <circle cx="11" cy="13" r="8" fill="currentColor" fillOpacity="0.14" />
  <circle cx="11" cy="13" r="3.5" /><path d="m11 13 6-6M17 3.5V7h3.5" />
</>);

export const UserIcon = icon(<><circle cx="12" cy="8" r="4" fill="currentColor" fillOpacity="0.14" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></>);
export const MailIcon = icon(<><rect x="3" y="5" width="18" height="14" rx="3" fill="currentColor" fillOpacity="0.14" /><path d="m4 7 8 6 8-6" /></>);
export const LockIcon = icon(<><rect x="5" y="10" width="14" height="10" rx="3" fill="currentColor" fillOpacity="0.14" /><path d="M8 10V7.5a4 4 0 0 1 8 0V10M12 14v2" /></>);
export const EyeIcon = icon(<><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>);
export const EyeOffIcon = icon(<><path d="M9.5 6c.8-.3 1.6-.5 2.5-.5 6 0 9.500 6.5 9.5 6.5a17 17 0 0 1-2.6 3.3M6 7.8A16 16 0 0 0 2.5 12S6 18.500 12 18.500c1.500 0 2.8-.4 4-1M4 4l16 16" /></>);
