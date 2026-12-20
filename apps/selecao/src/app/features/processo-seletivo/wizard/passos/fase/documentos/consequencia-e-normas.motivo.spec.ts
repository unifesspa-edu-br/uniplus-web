import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { ID_RG, usarFase, type ContextoDaFase } from '../fase-passo.testing';
import { fase, ID_CPF } from '../fase.testing';

describe('motivo nas normas de documento e grupo', () => {
  let tela: ContextoDaFase;
  const motivo = signal<string | null>(null);
  beforeEach(() => {
    motivo.set(null);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
  });
  usarFase((montada) => {
    tela = montada;
  });

  it('repassa o motivo aos botões das normas', () => {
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
    const campos = tela.nativo.querySelectorAll<HTMLInputElement>(
      'sel-edicao-de-grupos fieldset input[type=checkbox]',
    );
    campos[0].click();
    campos[1].click();
    tela.detectar();
    [...tela.nativo.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Criar grupo'))
      ?.click();
    tela.detectar();
    motivo.set('motivo-da-edicao');
    tela.store.salvando.set(true);
    tela.detectar();
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-edicao';
    tela.nativo.append(aviso);
    for (const seletor of ['sel-editor-da-exigencia', 'sel-grupo-de-documentos']) {
      const normas = tela.nativo.querySelector(`${seletor} sel-consequencia-e-normas`);
      if (!normas) throw new Error('Normas ausentes');
      const botao = normas.querySelector<HTMLButtonElement>('insc-normas-do-documento button');
      const grupo = normas.querySelector('[role="group"]');
      const campo = normas.querySelector<HTMLSelectElement>('select');
      if (!botao || !grupo || !campo) throw new Error('Controles ausentes');
      expect(botao.getAttribute('aria-describedby')).toBe(aviso.id);
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.disabled).toBe(false);
      expect(grupo.getAttribute('aria-describedby')).toBe(aviso.id);
      expect(campo.disabled).toBe(true);
    }
  });
});
