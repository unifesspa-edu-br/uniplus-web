import { describe, expect, it } from 'vitest';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { recusasPorGrupoDoPreenchimento } from './recusas-por-grupo-do-preenchimento';

function recusa(campo: string, codigo = 'erro'): RecusaOrdenada {
  return {
    campo,
    codigo,
    mensagem: codigo,
    pagina: 'vagas',
    ordem: 0,
    resposta: 1,
    origem: 'publicacao',
    aConferir: false,
  };
}

describe('recusas do preenchimento', () => {
  it.each([
    ['regraDeOcupacao', 'ocupacao'],
    ['regraDoQuadroDeRemanejamento', 'quadro'],
    ['regraDoMomentoDoRemanejamento', 'momento'],
    ['ordemDeOcupacao', 'ordem'],
    ['quadroDeRemanejamento', 'blocoQuadro'],
    ['desconhecido', 'semCampo'],
  ] as const)('associa %s ao grupo %s', (campo, grupo) => {
    const item = recusa(`/preenchimentoDasVagas/${campo}`);
    expect(recusasPorGrupoDoPreenchimento([item])[grupo]).toEqual([item]);
  });

  it.each([
    ['ordemDeOcupacao', 'linhasDaOrdem'],
    ['quadroDeRemanejamento', 'linhasDoQuadro'],
  ] as const)('associa %s à linha indicada', (campo, grupo) => {
    const item = recusa(`/preenchimentoDasVagas/${campo}/2`);
    expect(recusasPorGrupoDoPreenchimento([item, item])[grupo].get(2)).toEqual([item, item]);
  });

  it.each([
    'preenchimento_das_vagas_com_resultado_da_classificacao_nao_muda',
    'preenchimento_das_vagas.nao_declarado',
  ])('mostra %s sem campo', (codigo) => {
    const item = recusa('/preenchimentoDasVagas', codigo);
    expect(recusasPorGrupoDoPreenchimento([item]).semCampo).toEqual([item]);
  });

  it('ignora ponteiros de outras seções e prefixos semelhantes', () => {
    const grupos = recusasPorGrupoDoPreenchimento([
      recusa('/datas/inicio'),
      recusa('/preenchimentoDasVagasExtra'),
    ]);
    expect(grupos.semCampo).toEqual([]);
  });
});
