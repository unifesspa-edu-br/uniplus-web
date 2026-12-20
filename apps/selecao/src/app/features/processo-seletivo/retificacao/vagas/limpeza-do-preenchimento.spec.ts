import { expect, it } from 'vitest';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { iniciarPagina, montarPagina } from '../retificacao.testing';

const campos = [
  '/preenchimentoDasVagas/regraDeOcupacao',
  '/preenchimentoDasVagas/ordemDeOcupacao',
  '/preenchimentoDasVagas/ordemDeOcupacao/0',
  '/preenchimentoDasVagas/regraDoQuadroDeRemanejamento',
  '/preenchimentoDasVagas/quadroDeRemanejamento',
  '/preenchimentoDasVagas/quadroDeRemanejamento/0',
  '/preenchimentoDasVagas/regraDoMomentoDoRemanejamento',
  '/preenchimentoDasVagas',
  '/datas/inicio',
];

it.each([
  ['ocupacao', [3, 4, 5, 6, 7, 8]],
  ['quadro', [0, 1, 2, 6, 7, 8]],
  ['momento', [0, 1, 2, 3, 4, 5, 7, 8]],
] as const)('retira somente as recusas dependentes de %s', (grupo, mantidas) => {
  montarPagina();
  const publicacao = iniciarPagina().debugElement.injector.get(PublicacaoDaRetificacao);
  publicacao.recusas.set(
    campos.map((campo, ordem) => ({
      campo,
      ordem,
      codigo: 'erro',
      mensagem: 'Recusa',
      pagina: null,
      identificadores: [],
    })),
  );
  publicacao.retirarRecusasDoPreenchimento(grupo);
  expect(publicacao.recusas().map((recusa) => recusa.campo)).toEqual(
    mantidas.map((indice) => campos[indice]),
  );
});
