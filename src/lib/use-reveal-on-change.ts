"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Comportamiento común del dashboard: cuando cambia un filtro o una selección,
 * la pantalla baja hasta la parte que se actualizó y la marca un instante.
 *
 * - No hace nada en la primera carga (solo ante cambios del usuario).
 * - Si la parte ya está a la vista, no mueve la página: solo la resalta.
 * - Respeta «reducir movimiento» y descuenta la barra fija del celular.
 * - Deja el foco en la parte actualizada para teclado y lectores de pantalla.
 *
 * Uso: `const resultsRef = useRevealOnChange([focusFilter, scopeFilter]);`
 * y `<section ref={resultsRef}>…</section>`.
 */
export function useRevealOnChange<T extends HTMLElement = HTMLElement>(deps: readonly unknown[], enabled = true) {
  const elementRef = useRef<T | null>(null);
  // Guardamos la última combinación vista y solo reaccionamos cuando cambia de verdad.
  // (Un indicador de "primera vez" no sirve: en desarrollo React monta dos veces y
  // la pantalla bajaba sola al abrirse.)
  const lastKey = useRef<string | null>(null);
  const key = JSON.stringify(deps);
  useEffect(() => {
    const previous = lastKey.current;
    lastKey.current = key;
    if (previous === null || previous === key || !enabled) return;
    revealElement(elementRef.current);
  }, [key, enabled]);

  return useCallback((node: T | null) => {
    elementRef.current = node;
  }, []);
}

export function revealElement(target: HTMLElement | null) {
  if (typeof window === "undefined" || !target) return;
  // Dos cuadros: primero React pinta los datos filtrados, después medimos.
  window.requestAnimationFrame(() =>
    window.requestAnimationFrame(() => {
      if (!target.isConnected) return;
      const offset = stickyOffset() + 16;
      const rect = target.getBoundingClientRect();
      const alreadyVisible = rect.top >= offset - 4 && rect.top <= window.innerHeight * 0.45;
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      if (!alreadyVisible && typeof window.scrollTo === "function") {
        const scrollToTarget = () =>
          window.scrollTo({ top: Math.max(0, window.scrollY + target.getBoundingClientRect().top - offset), behavior: reduceMotion ? "auto" : "smooth" });
        scrollToTarget();
        // Si la lista se estaba recargando, la página pudo quedar más corta y el
        // desplazamiento se cortó antes de llegar: lo completamos cuando ya creció.
        window.setTimeout(() => {
          if (!target.isConnected) return;
          const top = target.getBoundingClientRect().top;
          if (top < offset - 4 || top > window.innerHeight * 0.45) scrollToTarget();
        }, 600);
      }
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus?.({ preventScroll: true });
      target.classList.remove("mb-updated");
      // Reinicia la animación aunque se repita el mismo filtro.
      void target.offsetWidth;
      target.classList.add("mb-updated");
      window.setTimeout(() => target.classList.remove("mb-updated"), 1400);
    }),
  );
}

function stickyOffset() {
  const header = document.querySelector<HTMLElement>("[data-mb-sticky-header]");
  if (!header) return 0;
  const style = window.getComputedStyle(header);
  if (style.display === "none" || style.position !== "sticky") return 0;
  return header.getBoundingClientRect().height;
}
