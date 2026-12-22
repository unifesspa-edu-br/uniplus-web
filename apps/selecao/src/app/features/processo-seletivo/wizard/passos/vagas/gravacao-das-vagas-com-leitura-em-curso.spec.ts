import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { GravacaoDasVagas } from './servicos/gravacao-das-vagas.service';
import {
  montarPassoDeOpcoes,
  proximoTick,
  recusa422,
  ROTA_OPCOES,
  ROTA_PROCESSO_RELIDO,
  SEM_CORPO,
  type PassoDeOpcoesDeCurso,
} from './vagas.opcoes.testing';
import { OFERTA, OUTRA_OFERTA, PROCESSO_ID, ROTA_DISTRIBUICAO } from './vagas.testing';

const ROTA_PREENCHIMENTO = `${ROTA_PROCESSO_RELIDO}/preenchimento-das-vagas`;
const FALHA = { status: 500, statusText: 'Server Error' };

const preenchimento = (marca: string) => ({
  regraDeOcupacao: { codigo: `ocupacao-${marca}`, versao: '1' },
  ordemDeOcupacao: [marca],
  regraDoQuadroDeRemanejamento: { codigo: `quadro-${marca}`, versao: '1' },
  quadroDeRemanejamento: [],
  regraDoMomentoDoRemanejamento: { codigo: `momento-${marca}`, versao: '1' },
});

const processo = (numero: number, marca: string) => ({
  distribuicaoVagas: [{ modalidades: [] }],
  regrasDerivacao: [],
  opcoesDeCurso: { numero },
  preenchimentoDasVagas: preenchimento(marca),
});

const PARTES = [ROTA_DISTRIBUICAO, ROTA_OPCOES, ROTA_PREENCHIMENTO];

let passo: PassoDeOpcoesDeCurso;
let releitura: ReleituraDoSnapshot;

beforeEach(async () => {
  passo = await montarPassoDeOpcoes();
  releitura = TestBed.inject(ReleituraDoSnapshot);
  passo.gravado(1);
  passo.ofertas(OFERTA, OUTRA_OFERTA);
  passo.escolherNumero('2');
  passo.store.oferta.registrarLida(processo(1, 'ANTERIOR') as never);
});
afterEach(() => passo.encerrar());

/** A leitura pedida pelo botão dos passos Fórmula e Desempate, ainda sem resposta. */
function pedirLeitura() {
  const resultado = releitura.reler();
  return { resultado, pedido: passo.controller.expectOne(ROTA_PROCESSO_RELIDO) };
}

async function atender(rota: string) {
  await proximoTick();
  return passo.controller.expectOne(rota);
}

function gravar() {
  return passo.fixture.debugElement.injector
    .get(GravacaoDasVagas)
    .gravar(PROCESSO_ID, preenchimento('NOVA'));
}

/** Grava as três partes e responde a releitura que acompanha a gravação das modalidades. */
async function gravarComSucesso() {
  const gravacao = gravar();
  for (const rota of PARTES) (await atender(rota)).flush(null, SEM_CORPO);
  (await atender(ROTA_PROCESSO_RELIDO)).flush(processo(2, 'NOVA'));
  return { gravacao };
}

const marcaGravada = () => passo.store.oferta.preenchimento()?.ordemDeOcupacao[0];

describe('gravação das vagas com uma leitura do processo em curso', () => {
  it.each([
    ['responde', () => processo(2, 'NOVA'), {}],
    ['falha', () => null, FALHA],
  ])('a resposta atrasada não vale, mesmo quando a nova leitura %s', async (_d, corpo, opcoes) => {
    const antiga = pedirLeitura();
    const { gravacao } = await gravarComSucesso();
    (await atender(ROTA_PROCESSO_RELIDO)).flush(corpo(), opcoes);
    await gravacao;

    antiga.pedido.flush(processo(1, 'ANTERIOR'));

    await expect(antiga.resultado).resolves.toBe('superada');
    expect(passo.store.opcoesDeCursoGravadas()).toBe(2);
    expect(marcaGravada()).toBe('NOVA');
    expect(passo.store.oferta.momentoDoRemanejamento()?.regra?.codigo).toBe('momento-NOVA');
  });

  it.each([
    ['da distribuição', 0, 1],
    ['do número de opções', 1, 1],
    ['do preenchimento', 2, 2],
  ])('com a recusa %s, relê e mostra o que ficou no servidor', async (_p, recusada, numero) => {
    pedirLeitura();
    const gravacao = gravar();
    for (const rota of PARTES.slice(0, recusada)) (await atender(rota)).flush(null, SEM_CORPO);
    const recusa = recusa422('recusado');
    (await atender(PARTES[recusada])).flush(recusa.body, recusa.opts);

    (await atender(ROTA_PROCESSO_RELIDO)).flush(processo(numero, 'NO_SERVIDOR'));

    await expect(gravacao).resolves.toMatchObject({ valid: false });
    expect(passo.store.opcoesDeCursoGravadas()).toBe(numero);
    expect(marcaGravada()).toBe('NO_SERVIDOR');
  });

  it('com a gravação recusada e a nova leitura em falha, conserva o que já se sabia', async () => {
    pedirLeitura();
    const gravacao = gravar();
    for (const rota of PARTES.slice(0, 2)) (await atender(rota)).flush(null, SEM_CORPO);
    const recusa = recusa422('recusado');
    (await atender(ROTA_PREENCHIMENTO)).flush(recusa.body, recusa.opts);

    (await atender(ROTA_PROCESSO_RELIDO)).flush(null, FALHA);
    await gravacao;

    expect(passo.store.opcoesDeCursoGravadas()).toBe(2);
    expect(marcaGravada()).toBe('ANTERIOR');
  });

  it('sem resposta conclusiva, relê e a gravação continua pendente', async () => {
    pedirLeitura();
    const gravacao = gravar();
    for (const rota of PARTES.slice(0, 2)) (await atender(rota)).flush(null, SEM_CORPO);
    (await atender(ROTA_PREENCHIMENTO)).error(new ProgressEvent('error'));

    (await atender(ROTA_PROCESSO_RELIDO)).flush(processo(2, 'ANTERIOR'));
    await gravacao;

    expect(TestBed.inject(GravacaoDoProcesso).gravacaoSemResposta()).toBe('preenchimentoDasVagas');
  });

  it.each([true, false])(
    'a nova leitura não altera o que está em edição, com oferta própria = %s',
    async (propria) => {
      const ofertas = passo.store.draft().vagas.ofertas.map((oferta) => ({ ...oferta, propria }));
      passo.store.patchObjectSection('vagas', { ofertas });
      const { vagas, opcoesDeCurso } = passo.store.draft();
      pedirLeitura();

      const { gravacao } = await gravarComSucesso();
      (await atender(ROTA_PROCESSO_RELIDO)).flush(processo(2, 'NOVA'));
      await gravacao;

      expect(passo.store.draft().vagas).toEqual(vagas);
      expect(passo.store.draft().opcoesDeCurso).toEqual(opcoesDeCurso);
    },
  );
});
