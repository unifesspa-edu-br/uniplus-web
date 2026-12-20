import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import {
  comRegrasDeEliminacao,
  fixture,
  montarEliminacao,
  prepararClassificacaoLocal,
  store,
} from './eliminacao.testing';

const motivo = signal<string | null>('motivo-da-edicao');
let aviso: HTMLParagraphElement;

function elemento(seletor: string): HTMLElement {
  const resultado = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(seletor);
  if (!resultado) throw new Error(`Elemento ausente: ${seletor}`);
  return resultado;
}

function preparar(): void {
  prepararClassificacaoLocal();
  comRegrasDeEliminacao('ELIMINACAO_AUSENCIA_NA_ETAPA');
  fixture.detectChanges();
}

function pararPorGravacaoSemResposta(): void {
  const gravacao = TestBed.inject(GravacaoDoProcesso);
  void gravacao.gravarPasso('classificacao', {}, () => NEVER, 'Eliminação');
  gravacao.enviando.set(false);
}

function conferirBotao(seletor: string): void {
  const botao = elemento(seletor);
  expect(botao.hasAttribute('disabled')).toBe(false);
  expect(botao.getAttribute('aria-disabled')).toBe('true');
  expect(botao.getAttribute('aria-describedby')).toBe('motivo-da-edicao');
}

function clicar(seletor: string): void {
  elemento(seletor).click();
  fixture.detectChanges();
}

describe('Eliminação com a edição parada', () => {
  montarEliminacao([{ provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: motivo }]);

  beforeEach(() => {
    motivo.set('motivo-da-edicao');
    aviso = document.createElement('p');
    aviso.id = 'motivo-da-edicao';
    document.body.appendChild(aviso);
    preparar();
  });
  afterEach(() => aviso.remove());

  it.each([
    ['gravação em andamento', () => store.salvando.set(true)],
    ['gravação sem resposta', pararPorGravacaoSemResposta],
    ['releitura pendente', () => store.releituraPendente.set(true)],
  ])('mantém os botões no teclado e informa o motivo durante %s', (_descricao, parar) => {
    parar();
    fixture.detectChanges();
    expect(store.aceitaEdicao()).toBe(false);
    conferirBotao('#eliminacao-acrescentar');
    conferirBotao('#elim-remover-0');
  });

  it('recusa os cliques sem alterar as regras enquanto a edição está parada', () => {
    store.releituraPendente.set(true);
    fixture.detectChanges();
    const regras = structuredClone(store.draft().classificacao.regrasEliminacao);
    const anuncio = elemento('[aria-live="polite"]').textContent;
    clicar('#eliminacao-acrescentar');
    clicar('#elim-remover-0');
    expect(store.draft().classificacao.regrasEliminacao).toEqual(regras);
    expect(elemento('[aria-live="polite"]').textContent).toBe(anuncio);
    conferirBotao('#elim-remover-0');
  });

  it('permite acrescentar e remover regras quando a edição está liberada', () => {
    for (const seletor of ['#eliminacao-acrescentar', '#elim-remover-0']) {
      expect(elemento(seletor).hasAttribute('aria-disabled')).toBe(false);
      expect(elemento(seletor).hasAttribute('aria-describedby')).toBe(false);
    }
    clicar('#eliminacao-acrescentar');
    expect(store.draft().classificacao.regrasEliminacao).toHaveLength(2);
    clicar('#elim-remover-0');
    expect(store.draft().classificacao.regrasEliminacao).toHaveLength(1);
  });

  it('descreve o grupo da regra somente enquanto a edição está parada', () => {
    const grupo = () => elemento('sel-regra-de-eliminacao[role="group"]');
    expect(grupo().hasAttribute('aria-describedby')).toBe(false);
    store.releituraPendente.set(true);
    fixture.detectChanges();
    expect(grupo().getAttribute('aria-describedby')).toBe('motivo-da-edicao');
    store.publicacaoNaoConfirmada.set(true);
    fixture.detectChanges();
    expect(store.emConsulta()).toBe(true);
    for (const item of (fixture.nativeElement as HTMLElement).querySelectorAll('[role="group"]')) {
      expect(item.getAttribute('aria-describedby') ?? '').not.toContain('motivo-da-edicao');
    }
  });

  it('mantém os campos desabilitados sem citar o motivo e preserva as recusas', () => {
    comRegrasDeEliminacao('ELIMINACAO_NOTA_MINIMA_ETAPA', 'ELIMINACAO_CORTE_EM_AREA');
    store.classificacao.recusasPorCampoDaEliminacao.set(
      new Map([
        ['0.etapa', 'Recusado.'],
        ['1.area', 'Recusado.'],
        ['1.minimo', 'Recusado.'],
      ]),
    );
    fixture.detectChanges();
    const seletores = [
      '#elim-regra-0',
      '#elim-etapa-0',
      '#elim-nota-0',
      '#elim-area-1',
      '#elim-minimo-1',
    ];
    const descricoes = seletores.map((seletor) =>
      elemento(seletor).getAttribute('aria-describedby'),
    );
    store.releituraPendente.set(true);
    fixture.detectChanges();
    seletores.forEach((seletor, indice) => {
      expect(elemento(seletor).hasAttribute('disabled')).toBe(true);
      expect(elemento(seletor).getAttribute('aria-describedby')).toBe(descricoes[indice]);
      expect(descricoes[indice] ?? '').not.toContain('motivo-da-edicao');
    });
    conferirBotao('#eliminacao-acrescentar');
  });

  it('não cria descrição vazia nos botões quando o motivo é nulo', () => {
    motivo.set(null);
    store.releituraPendente.set(true);
    fixture.detectChanges();
    for (const seletor of ['#eliminacao-acrescentar', '#elim-remover-0']) {
      expect(elemento(seletor).getAttribute('aria-disabled')).toBe('true');
      expect(elemento(seletor).hasAttribute('aria-describedby')).toBe(false);
    }
  });

  it('aponta somente para identificadores existentes e não repete identificadores no passo', () => {
    store.releituraPendente.set(true);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const identificadores = Array.from(raiz.querySelectorAll('[id]'), (item) => item.id);
    expect(new Set(identificadores).size).toBe(identificadores.length);
    for (const item of raiz.querySelectorAll('[aria-describedby]')) {
      for (const id of (item.getAttribute('aria-describedby') ?? '').split(/\s+/)) {
        expect(document.getElementById(id)).not.toBeNull();
      }
    }
    expect(elemento('sel-regra-de-eliminacao').getAttribute('aria-describedby')).toBe(aviso.id);
  });
});
