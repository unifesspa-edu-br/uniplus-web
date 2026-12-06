import type { ComponentFixture } from '@angular/core/testing';
import { passarOTempo } from '@uniplus/shared-testing';
import type { InscricaoDoCandidatoPage } from './inscricao-do-candidato.page';

export function digitarNoCampo(
  fixture: ComponentFixture<InscricaoDoCandidatoPage>,
  campo: HTMLInputElement,
  texto: string,
): void {
  campo.focus();
  campo.value = texto;
  campo.dispatchEvent(new Event('input'));
  fixture.detectChanges();
}

export async function escolherNoCampo(
  fixture: ComponentFixture<InscricaoDoCandidatoPage>,
  tela: HTMLElement,
  seletor: string,
  id: string,
): Promise<void> {
  const campo = tela.querySelector(seletor) as HTMLInputElement;
  campo.focus();
  fixture.detectChanges();
  const opcao = tela.querySelector(`[role="option"][id="${campo.id}-op-${id}"]`) as HTMLElement;
  opcao.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  fixture.detectChanges();
  await passarOTempo(0);
}

export const escolherCurso = (
  fixture: ComponentFixture<InscricaoDoCandidatoPage>,
  tela: HTMLElement,
  id: string,
): Promise<void> => escolherNoCampo(fixture, tela, '#inscricao-oferta input', id);

export const escolherSegunda = (
  fixture: ComponentFixture<InscricaoDoCandidatoPage>,
  tela: HTMLElement,
  id: string,
): Promise<void> => escolherNoCampo(fixture, tela, '#inscricao-segunda-oferta input', id);
