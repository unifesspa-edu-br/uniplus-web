import { afterNextRender, effect, type ElementRef, type Injector } from '@angular/core';
import type { PassoDoFormulario } from './passos-do-formulario';

export function acompanharFocoDoCampo(
  injector: Injector,
  elemento: ElementRef<HTMLElement>,
  passoAtual: () => PassoDoFormulario | null,
  titulo: () => HTMLElement | null,
): void {
  effect(() => verificarCampo(injector, elemento.nativeElement, passoAtual(), titulo));
}

function verificarCampo(
  injector: Injector,
  raiz: HTMLElement,
  passo: PassoDoFormulario | null,
  titulo: () => HTMLElement | null,
): void {
  const campo = raiz.ownerDocument.activeElement?.closest<HTMLElement>(
    'insc-campo-do-candidato[data-campo]',
  );
  if (!campo || !raiz.contains(campo) || !passo) return;
  if (passo.campos.some((c) => c.campo.dadoCodigo === campo.dataset['campo'])) return;
  const secao = campo.closest('section');
  const indice = [...(secao?.querySelectorAll('insc-campo-do-candidato') ?? [])].indexOf(campo);
  afterNextRender(() => restaurarFoco(raiz, secao, indice, titulo()), { injector });
}

function restaurarFoco(
  raiz: HTMLElement,
  secao: HTMLElement | null,
  indice: number,
  titulo: HTMLElement | null,
): void {
  if (!secao?.isConnected || raiz.ownerDocument.activeElement !== raiz.ownerDocument.body) return;
  const campos = [...secao.querySelectorAll<HTMLElement>('insc-campo-do-candidato')];
  const anterior = campos[Math.min(indice, campos.length) - 1];
  const controle = anterior?.querySelector<HTMLElement>(
    'input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)',
  );
  (controle ?? titulo)?.focus();
}
