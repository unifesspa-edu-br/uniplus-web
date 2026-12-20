import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { ID_RG, usarFase, type ContextoDaFase } from '../fase-passo.testing';
import { fase, ID_CPF } from '../fase.testing';

describe('motivo para combinar documentos', () => {
  let tela: ContextoDaFase;
  const motivo = signal<string | null>(null);
  beforeEach(() => {
    motivo.set(null);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
  });
  usarFase((montada) => {
    tela = montada;
  });

  it('mantém combinar no teclado e impede a abertura quando a edição para', () => {
    tela.comCronograma(fase({}));
    tela.detectar();
    const botao = [...tela.nativo.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Combinar documentos'),
    );
    expect(botao?.getAttribute('aria-describedby')).toBeNull();
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-edicao';
    tela.nativo.append(aviso);
    expect(tela.nativo.querySelector('#motivo-da-edicao')).not.toBeNull();
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.disabled).toBe(false);
    expect(botao?.getAttribute('aria-describedby')).toBe('motivo-da-edicao');
    botao?.click();
    tela.detectar();
    expect(botao?.getAttribute('aria-expanded')).toBe('false');
  });

  it('descreve a quantidade necessária na legenda', () => {
    tela.comCronograma(fase({}));
    tela.detectar();
    [...tela.nativo.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Combinar documentos'))
      ?.click();
    tela.detectar();
    const legenda = tela.nativo.querySelector('sel-edicao-de-grupos legend');
    const criar = [...tela.nativo.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Criar grupo'),
    );
    expect(legenda?.id).toBeTruthy();
    expect(criar?.getAttribute('aria-describedby')).toBe(legenda?.id);
    expect(criar?.getAttribute('aria-disabled')).toBe('true');
    expect(criar?.disabled).toBe(false);
  });

  it('preserva os campos e prioriza o motivo da edição ao criar', () => {
    tela.comCronograma(fase({}));
    for (const id of [ID_CPF, ID_RG]) {
      tela.documentos().escolherDocumento(id);
      tela.documentos().acrescentarDocumento();
    }
    tela.detectar();
    [...tela.nativo.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Combinar documentos'))
      ?.click();
    tela.detectar();
    const grupo = tela.nativo.querySelector('sel-edicao-de-grupos') as HTMLElement;
    const campos = grupo.querySelectorAll<HTMLInputElement>('fieldset input[type=checkbox]');
    expect(campos.length).toBeGreaterThanOrEqual(2);
    campos[0].click();
    tela.detectar();
    const criar = [...tela.nativo.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Criar grupo'),
    ) as HTMLButtonElement;
    expect(criar.getAttribute('aria-describedby')).toBe(grupo.querySelector('legend')?.id);
    criar.click();
    tela.detectar();
    expect(grupo.querySelector('sel-grupo-de-documentos')).toBeNull();
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    expect(criar.getAttribute('aria-describedby')).toBe('motivo-da-edicao');
    tela.store.salvando.set(false);
    motivo.set(null);
    tela.detectar();
    campos[1].click();
    tela.detectar();
    expect(criar.getAttribute('aria-disabled')).toBeNull();
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    expect(campos[0].disabled).toBe(true);
    expect(grupo.querySelector('fieldset')?.getAttribute('aria-describedby')).toBe(
      'motivo-da-edicao',
    );
    expect(criar.getAttribute('aria-disabled')).toBe('true');
    expect(criar.getAttribute('aria-describedby')).toBe('motivo-da-edicao');
    criar.click();
    tela.detectar();
    expect(grupo.querySelector('sel-grupo-de-documentos')).toBeNull();
    motivo.set(null);
    tela.store.salvando.set(false);
    tela.detectar();
    criar.click();
    tela.detectar();
    expect(grupo.querySelector('sel-grupo-de-documentos')).not.toBeNull();
  });
});
