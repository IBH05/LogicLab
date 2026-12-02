import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Aparece con un desplazamiento suave al entrar en pantalla. */
export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (shown || !ref.current) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setShown(true); }, { threshold: 0.12 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [shown]);
  return <div ref={ref} data-shown={shown} className={'reveal ' + className} style={{ transitionDelay: `${delay}ms` }}>{children}</div>;
}
