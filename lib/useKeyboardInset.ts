'use client';

import { useEffect } from 'react';

const VARS = ['--kb', '--vvh', '--vvt'];
/** Varias pantallas pueden usarlo a la vez (formulario + selector): solo limpia la última. */
let users = 0;

const isTyping = () => {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (el.isContentEditable || el.matches('input, textarea, select'));
};

/**
 * iOS Safari no reduce el layout viewport cuando sale el teclado (ignora interactive-widget): los
 * elementos `fixed` quedan tapados. visualViewport sí lo refleja, así que mientras se escribe
 * publicamos en <html>:
 *  --kb   alto que ocupa el teclado (para `bottom: var(--kb)` en sheets)
 *  --vvh  alto visible real (para limitar la altura de pantallas y sheets)
 *  --vvt  cuánto ha desplazado iOS la vista (para el `top` de una pantalla `fixed`)
 * Sin ningún campo enfocado se quitan y manda el CSS normal: iOS 26 a veces deja los valores del
 * teclado puestos después de cerrarlo.
 */
export function useKeyboardInset(active = true) {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    const root = document.documentElement;
    const clear = () => VARS.forEach(v => root.style.removeProperty(v));
    let timer: number | undefined;

    const update = () => {
      if (!isTyping()) return clear();
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      root.style.setProperty('--kb', `${Math.round(kb)}px`);
      root.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
      root.style.setProperty('--vvt', `${Math.round(vv.offsetTop)}px`);
    };
    // Al saltar de un campo a otro hay un instante sin foco.
    const later = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(update, 50);
    };

    users++;
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    document.addEventListener('focusin', later);
    document.addEventListener('focusout', later);
    return () => {
      window.clearTimeout(timer);
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      document.removeEventListener('focusin', later);
      document.removeEventListener('focusout', later);
      if (--users === 0) clear();
    };
  }, [active]);
}
