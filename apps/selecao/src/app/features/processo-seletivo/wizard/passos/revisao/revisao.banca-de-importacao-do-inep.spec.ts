import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { umaEtapaDoCronograma } from '../../shared/etapa-do-cronograma.testing';
import { RecusasDaPublicacao } from '../../shared/recusas/recusas-da-publicacao.service';
import { lugarDaRecusaDaPublicacao } from '../../shared/recusas/lugar-da-recusa-da-publicacao';
import { passoPeloRotulo } from './destino-das-pendencias';
import { usarRevisao } from './revisao-publicacao.testing';
import {
  CenarioDaRevisao,
  criarProcesso,
  flushProntidaoVerde,
  prepararCamposLocais,
  responderLeituraDosAnexos,
  ROTA_PUBLICACAO,
} from './revisao.testing';

const ID_DA_ETAPA = '11111111-1111-4111-8111-111111111111';
const PAGINAS = 'https://erros.exemplo/erros/';
let cenario: CenarioDaRevisao;
usarRevisao((montado) => {
  cenario = montado;
});

async function preparar(): Promise<void> {
  prepararCamposLocais(cenario);
  await criarProcesso(cenario);
  cenario.store.patchObjectSection('cronograma', {
    etapas: [umaEtapaDoCronograma({ id: ID_DA_ETAPA })],
  });
  await flushProntidaoVerde(cenario);
}

const STATUS_DA_RECUSA = {
  status: 422,
  statusText: 'Unprocessable Entity',
  headers: { 'Content-Type': 'application/problem+json' },
};

const PROBLEMA = {
  type: `${PAGINAS}uniplus.validacao`,
  title: 'Recusada',
  status: 422,
  code: 'uniplus.validacao',
};

function respostaDaRecusa(codigo: string, mensagem: string): void {
  const causa = {
    field: 'etapas[0].bancas',
    code: codigo,
    message: mensagem,
    identificadores: [{ lista: 'etapas', identificador: ID_DA_ETAPA }],
  };
  const problema = { ...PROBLEMA, errors: [causa] };
  cenario.controller.expectOne(ROTA_PUBLICACAO).flush(problema, STATUS_DA_RECUSA);
}

async function recusar(codigo: string, mensagem: string): Promise<void> {
  const gravacao = cenario.componente.persistir();
  await responderLeituraDosAnexos(cenario);
  respostaDaRecusa(codigo, mensagem);
  await gravacao;
  await responderLeituraDosAnexos(cenario);
  await flushProntidaoVerde(cenario);
  cenario.fixture.detectChanges();
}

function conferir(codigo: string, mensagem: string): void {
  const painel = (cenario.fixture.nativeElement as HTMLElement).querySelector(
    'sel-recusas-da-publicacao',
  );
  expect(painel?.textContent).toContain(mensagem);
  expect(painel?.textContent).toContain(codigo);
  expect(painel?.querySelector('a')?.getAttribute('href')).toBe(`${PAGINAS}${codigo}`);
  conferirDestino();
  const botao = painel?.querySelector<HTMLButtonElement>('button');
  expect(botao?.textContent).toContain('Ir ao campo');
  botao?.click();
  expect(cenario.store.passoAtual()).toBe(passoPeloRotulo('Cronograma').indice);
}

function conferirDestino(): void {
  const recusa = TestBed.inject(RecusasDaPublicacao).recusas()[0];
  expect(lugarDaRecusaDaPublicacao(recusa, cenario.store.draft().cronograma)).toMatchObject({
    tipo: 'etapa',
    etapaId: ID_DA_ETAPA,
    campo: 'bancas',
  });
}

describe('Recusas da banca de importação das notas do ENEM', () => {
  it.each([
    [
      'nota_do_enem_sem_banca_de_importacao',
      'A etapa da nota do ENEM não tem a banca de importação das notas do ENEM na etapa nem na fase dela. Acrescente essa banca.',
    ],
    [
      'banca_da_consulta_do_inep_ambigua',
      'Duas ou mais bancas de importação das notas do ENEM servem à mesma etapa. Deixe uma.',
    ],
  ])('mostra e encaminha a recusa %s', async (sufixo, mensagem) => {
    const codigo = `uniplus.selecao.processo_seletivo.${sufixo}`;
    await preparar();
    await recusar(codigo, mensagem);
    conferir(codigo, mensagem);
  });
});
