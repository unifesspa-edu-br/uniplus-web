import axe from 'axe-core';
import { conferirIds, pararEdicao } from './motivo-da-indisponibilidade.testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it } from 'vitest';

import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { FormulaPassoComponent } from './formula.component';
import {
  botao,
  catalogos,
  encerrarMontagem,
  marcarEnemComMediaPonderada,
  montar,
  pedidosDoCadastro,
  responderPesos,
  ROTA_AREAS,
  seletor,
  texto,
  type Montagem,
} from './peso-por-area.testing';

async function montarFormula() {
  TestBed.configureTestingModule({
    providers: [
      { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: signal('um-id-da-pagina') },
    ],
  });
  const montagem = await montar(FormulaPassoComponent);
  marcarEnemComMediaPonderada(montagem);
  montagem.controller
    .match((pedido) => pedido.url.endsWith(ROTA_AREAS))
    .forEach((pedido) => pedido.flush([]));
  return montagem;
}

function host(montagem: Montagem): Element {
  const elemento = montagem.el.querySelector('sel-peso-por-area');
  if (!elemento) throw new Error('A seção de Peso por Área não apareceu.');
  return elemento;
}

function atualizar(montagem: Montagem): HTMLButtonElement {
  const elemento = botao(montagem, 'Atualizar lista');
  if (!elemento) throw new Error('O botão Atualizar lista não apareceu.');
  return elemento;
}

function conferirAtualizacaoPermitida(montagem: Montagem): void {
  expect.soft(atualizar(montagem).getAttribute('aria-disabled')).toBeNull();
  expect(pedidosDoCadastro(montagem)).toHaveLength(0);
  atualizar(montagem).click();
  montagem.fixture.detectChanges();
  expect(pedidosDoCadastro(montagem)).toHaveLength(1);
}

function conferirBotaoDuranteCarregamento(montagem: Montagem): void {
  expect.soft(atualizar(montagem).getAttribute('aria-disabled')).toBe('true');
  expect
    .soft(atualizar(montagem).getAttribute('aria-describedby'))
    .toBe('peso-area-lista-carregando');
  expect.soft(atualizar(montagem).disabled).toBe(false);
}

function conferirOrdemDaFrase(frase: Element | null, montagem: Montagem): void {
  expect
    .soft(
      (frase?.compareDocumentPosition(seletor(montagem)) ?? 0) & Node.DOCUMENT_POSITION_FOLLOWING,
    )
    .toBeTruthy();
}

function conferirCarregamento(montagem: Montagem): void {
  const frase = montagem.el.querySelector('#peso-area-lista-carregando');
  expect.soft(frase?.tagName).toBe('P');
  expect.soft(frase?.classList.contains('field__hint')).toBe(true);
  expect.soft(texto(frase)).toBe('Aguarde o carregamento da lista de resoluções de Peso por Área.');
  expect.soft(frase?.hasAttribute('role')).toBe(false);
  expect.soft(frase?.hasAttribute('hidden')).toBe(false);
  expect.soft(frase?.closest('[hidden]')).toBeNull();
  expect.soft(frase?.classList.contains('sr-only')).toBe(false);
  conferirOrdemDaFrase(frase, montagem);
  conferirBotaoDuranteCarregamento(montagem);
}

function conferirCliqueDuranteLeitura(montagem: Montagem): void {
  const pedidos = pedidosDoCadastro(montagem);
  expect(pedidos).toHaveLength(1);
  pedidos[0].flush([...catalogos().pesosAreaEnem()]);
  catalogos().pesosCarregando.set(true);
  montagem.fixture.detectChanges();
  expect(pedidosDoCadastro(montagem)).toHaveLength(0);
  atualizar(montagem).click();
  montagem.fixture.detectChanges();
  expect.soft(pedidosDoCadastro(montagem)).toHaveLength(0);
}

afterEach(encerrarMontagem);

it('desabilita o seletor e descreve a seção pelo motivo da edição parada', async () => {
  const montagem = await montarFormula();
  responderPesos(montagem);
  pararEdicao(montagem.store, montagem.fixture);
  expect(seletor(montagem).disabled).toBe(true);
  expect(host(montagem).getAttribute('aria-describedby')).toBe('um-id-da-pagina');
});

it('explica a lista vazia em carregamento e impede nova leitura', async () => {
  const montagem = await montarFormula();
  expect.soft(seletor(montagem).disabled).toBe(true);
  conferirCarregamento(montagem);
  expect.soft(host(montagem).getAttribute('aria-describedby')).toBe('peso-area-lista-carregando');
  conferirCliqueDuranteLeitura(montagem);
});

it('mantém o seletor habilitado e explica a releitura da lista preenchida', async () => {
  const montagem = await montarFormula();
  responderPesos(montagem);
  catalogos().recarregarPesosAreaEnem(montagem.store.classificacao.versaoLida());
  montagem.fixture.detectChanges();
  expect.soft(seletor(montagem).disabled).toBe(false);
  conferirCarregamento(montagem);
  expect.soft(host(montagem).getAttribute('aria-describedby')).toBe('peso-area-lista-carregando');
  conferirCliqueDuranteLeitura(montagem);
});

it('prioriza o motivo da edição parada na seção e o carregamento no botão', async () => {
  const montagem = await montarFormula();
  pararEdicao(montagem.store, montagem.fixture);
  pedidosDoCadastro(montagem);
  expect.soft(host(montagem).getAttribute('aria-describedby')).toBe('um-id-da-pagina');
  expect(atualizar(montagem).getAttribute('aria-describedby')).toBe('peso-area-lista-carregando');
});

it('permite atualizar a lista lida enquanto a edição está parada', async () => {
  const montagem = await montarFormula();
  responderPesos(montagem);
  pararEdicao(montagem.store, montagem.fixture);
  conferirAtualizacaoPermitida(montagem);
});

it('não apresenta motivo de indisponibilidade quando a lista está lida e a edição ativa', async () => {
  const montagem = await montarFormula();
  responderPesos(montagem);
  expect(montagem.el.querySelector('#peso-area-lista-carregando')).toBeNull();
  expect(host(montagem).getAttribute('aria-describedby')).toBeNull();
  expect(atualizar(montagem).getAttribute('aria-disabled')).toBeNull();
});

it('usa ids únicos e existentes nas descrições durante o carregamento', async () => {
  const montagem = await montarFormula();
  pedidosDoCadastro(montagem);
  expect.soft(host(montagem).getAttribute('aria-describedby')).toBe('peso-area-lista-carregando');
  conferirIds(montagem.el);
});

it('não apresenta violações de acessibilidade na indisponibilidade', async () => {
  const montagem = await montarFormula();
  pararEdicao(montagem.store, montagem.fixture);
  pedidosDoCadastro(montagem);
  const raiz = montagem.el;
  document.body.appendChild(raiz);
  try {
    const resultado = await axe.run(raiz, { rules: { region: { enabled: false } } });
    expect(resultado.violations).toEqual([]);
  } finally {
    raiz.remove();
  }
});
