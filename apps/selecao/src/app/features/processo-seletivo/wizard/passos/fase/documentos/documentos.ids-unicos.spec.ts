import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { ID_RG, usarFase, type ContextoDaFase } from '../fase-passo.testing';
import { fase, ID_CPF } from '../fase.testing';

describe('Identificadores dos documentos da fase', () => {
  let tela: ContextoDaFase;
  const motivo = signal<string | null>(null);
  beforeEach(() => {
    motivo.set(null);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
  });
  usarFase((montada) => {
    tela = montada;
  });

  function montar(): void {
    tela.comCronograma(fase({}));
    for (const id of [ID_CPF, ID_RG]) {
      tela.documentos().escolherDocumento(id);
      tela.documentos().acrescentarDocumento();
    }
    tela.detectar();
    const escolhas = tela.nativo.querySelectorAll<HTMLSelectElement>(
      'select[id*="doc-exigido-de-"]',
    );
    expect(escolhas).toHaveLength(2);
    escolhas.forEach((escolha) => {
      escolha.value = 'quem';
      escolha.dispatchEvent(new Event('change'));
    });
    tela.detectar();
    for (const seletor of [
      'sel-prazo-de-emissao',
      'sel-validade-do-documento',
      'sel-arquivo-aceito',
    ]) {
      expect(tela.nativo.querySelectorAll(seletor)).toHaveLength(2);
    }
    const formatos = tela.nativo.querySelectorAll('sel-arquivo-aceito');
    formatos.forEach((editor) => {
      const lista = editor.querySelectorAll<HTMLInputElement>('input[type=radio]')[1];
      expect(lista).toBeTruthy();
      lista?.click();
    });
    tela.detectar();
    const combinar = [...tela.nativo.querySelectorAll('button')].find((botao) =>
      botao.textContent?.includes('Combinar documentos'),
    );
    expect(combinar).toBeTruthy();
    combinar?.click();
    tela.detectar();
    const campos = tela.nativo.querySelectorAll<HTMLInputElement>(
      'sel-edicao-de-grupos fieldset input[type=checkbox]',
    );
    expect(campos).toHaveLength(2);
    campos.forEach((campo) => campo.click());
    tela.detectar();
    const criar = [...tela.nativo.querySelectorAll('button')].find((botao) =>
      botao.textContent?.includes('Criar grupo'),
    );
    expect(criar).toBeTruthy();
    criar?.click();
    tela.detectar();
    expect(tela.nativo.querySelector('sel-grupo-de-documentos')).toBeTruthy();
  }

  function pararEdicao(): void {
    const aviso = document.createElement('p');
    aviso.id = 'motivo-da-acao-em-andamento';
    aviso.textContent = 'Ação em andamento.';
    tela.nativo.appendChild(aviso);
    motivo.set(aviso.id);
    tela.store.salvando.set(true);
    tela.detectar();
  }

  function idsDuplicados(): string[] {
    const ids = [...tela.nativo.querySelectorAll('[id]')].map((elemento) => elemento.id);
    return ids.filter((id, indice) => ids.indexOf(id) !== indice);
  }

  function descricoesQuebradas(): string[] {
    const ids = new Set([...tela.nativo.querySelectorAll('[id]')].map((elemento) => elemento.id));
    return [...tela.nativo.querySelectorAll('[aria-describedby], [aria-labelledby]')].flatMap(
      (elemento) =>
        ['aria-describedby', 'aria-labelledby'].flatMap((atributo) =>
          (elemento.getAttribute(atributo) ?? '').split(/\s+/).filter((id) => id && !ids.has(id)),
        ),
    );
  }

  it('mantém ids únicos e referências existentes com edição liberada', () => {
    montar();
    expect(idsDuplicados()).toEqual([]);
    expect(descricoesQuebradas()).toEqual([]);
  });

  it('mantém ids únicos e referências existentes com edição parada', () => {
    montar();
    pararEdicao();
    expect(idsDuplicados()).toEqual([]);
    expect(descricoesQuebradas()).toEqual([]);
    expect(
      tela.nativo.querySelectorAll('[aria-describedby~="motivo-da-acao-em-andamento"]').length,
    ).toBeGreaterThan(0);
    expect(tela.nativo.querySelectorAll('#motivo-da-acao-em-andamento')).toHaveLength(1);
  });
});
