import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import { fase, ID_CPF } from '../fase.testing';

function textoDaEtiquetaDoCombobox(grupo: Element, tela: HTMLElement): string | undefined {
  const campo = grupo.querySelector<HTMLInputElement>('input[role="combobox"]');
  if (!campo) throw new Error('Combobox ausente');
  expect(campo.id).toBeTruthy();
  const etiqueta = Array.from(tela.querySelectorAll<HTMLLabelElement>('label')).find(
    (label) => label.htmlFor === campo.id,
  );
  expect(etiqueta).toBeDefined();
  return etiqueta?.textContent?.trim();
}

describe('motivo para acrescentar documento', () => {
  let tela: ContextoDaFase;
  const motivo = signal<string | null>(null);
  beforeEach(() => {
    motivo.set(null);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
  });
  usarFase((montada) => (tela = montada));

  it('explica a escolha necessária e impede o acréscimo', () => {
    tela.comCronograma(fase({}));
    tela.detectar();
    const botao = tela.nativo.querySelector<HTMLButtonElement>('.campo-com-acao button');
    const id = botao?.getAttribute('aria-describedby');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.disabled).toBe(false);
    expect(id).toBeTruthy();
    expect(tela.nativo.querySelector(`[id="${id}"]`)?.textContent?.trim()).toBe(
      'Escolha um documento do catálogo antes de acrescentá-lo.',
    );
    botao?.click();
    expect(tela.documentos().resumos()).toHaveLength(0);
  });

  it('acrescenta quando há escolha e edição liberada', () => {
    tela.comCronograma(fase({}));
    tela.documentos().escolherDocumento(ID_CPF);
    tela.detectar();
    const botao = tela.nativo.querySelector<HTMLButtonElement>('.campo-com-acao button');
    expect(botao?.getAttribute('aria-disabled')).toBeNull();
    expect(botao?.getAttribute('aria-describedby')).toBeNull();
    botao?.click();
    tela.detectar();
    expect(tela.documentos().resumos()).toHaveLength(1);
  });

  it.each([true, false])('prioriza edição parada com escolha=%s', (escolhido) => {
    tela.comCronograma(fase({}));
    if (escolhido) tela.documentos().escolherDocumento(ID_CPF);
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-edicao';
    tela.nativo.append(aviso);
    const grupo = tela.nativo.querySelector('.campo-com-acao');
    const botao = grupo?.querySelector('button');
    if (!grupo || !botao) throw new Error('Controles ausentes');
    expect(tela.nativo.querySelector('#motivo-da-edicao')).not.toBeNull();
    expect(grupo.getAttribute('role')).toBe('group');
    const nome = tela.nativo
      .querySelector(`[id="${grupo.getAttribute('aria-labelledby')}"]`)
      ?.textContent?.trim();
    expect(nome).toBe('Documentos exigidos nesta fase');
    const textoDaEtiqueta = textoDaEtiquetaDoCombobox(grupo, tela.nativo);
    expect(textoDaEtiqueta).toBe('Documento a exigir');
    expect(nome).not.toBe(textoDaEtiqueta);
    expect(grupo.getAttribute('aria-describedby')).toBe('motivo-da-edicao');
    expect(grupo.querySelector('input')?.disabled).toBe(true);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-describedby')).toBe('motivo-da-edicao');
    botao.click();
    expect(tela.documentos().resumos()).toHaveLength(0);
  });
});
