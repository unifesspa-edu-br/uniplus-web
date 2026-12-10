import { describe, expect, it } from 'vitest';

import { dadosDoGatilhoNaFase, recusasDeFaseDoGatilho } from './gatilho-de-exigencia';
import { conteudoInicial } from '@uniplus/shared-inscricao/formulario';
import { formularioCom } from '../passos/formulario/formulario-de-inscricao.testing';
import { producaoDoRascunho } from './producao-do-rascunho';
import { FASES } from './producao-dos-dados.testing';
import { exigencia } from './gatilho-de-exigencia.testing';
import type { DadoComFase, ProducaoDosDados } from './producao-dos-dados';
import {
  ALGUM_SEM_RENDA,
  formulario,
  na,
  NOMES,
  PERFIL,
  producao,
} from './producao-dos-dados.testing';

function verificarRecusa(dado: DadoComFase, producaoDosDados: ProducaoDosDados): void {
  const oferta = { producao: producaoDosDados, dominiosDinamicos: new Map() };
  const documento = exigencia({
    condicoes: [{ clausula: 1, dado: dado.codigo, operador: 'IGUAL', valor: 'true' }],
  });
  expect(dadosDoGatilhoNaFase([dado], na('INSCRICAO'), oferta)).toEqual([]);
  const recusas = recusasDeFaseDoGatilho(documento, producaoDosDados, NOMES);
  expect(recusas).toHaveLength(1);
  expect(recusas[0]?.orientacao).toContain('habilitacao');
}

describe('a resolução dos dados citados na exigência do cronograma', () => {
  it('permite citar na fase a opção pelas cotas calculada pela oferta', () => {
    const dado = { ...PERFIL, codigo: 'OPTOU_PELAS_COTAS_DA_LEI' };
    const processo = producaoDoRascunho(
      formularioCom(conteudoInicial()),
      FASES,
      [dado],
      [{ codigoDado: dado.codigo, regras: [] }],
    );
    const oferta = { producao: processo, dominiosDinamicos: new Map() };
    expect(
      dadosDoGatilhoNaFase([dado], na('INSCRICAO'), oferta).map((item) => item.codigo),
    ).toEqual([dado.codigo]);
    expect(
      recusasDeFaseDoGatilho(
        exigencia({
          condicoes: [{ clausula: 1, dado: dado.codigo, operador: 'IGUAL', valor: 'true' }],
        }),
        processo,
        NOMES,
      ),
    ).toEqual([]);
  });

  it('não oferece o dado calculado cuja regra o processo não declara', () => {
    const dados = dadosDoGatilhoNaFase([PERFIL], na('INSCRICAO'), {
      producao: producao(),
      dominiosDinamicos: new Map(),
    });

    expect(dados.map((dado) => dado.nome)).toEqual([]);
  });

  it('não oferece o resumo cujo dado de membro nenhum formulário coleta', () => {
    const dados = dadosDoGatilhoNaFase([ALGUM_SEM_RENDA], na('INSCRICAO'), {
      producao: producao(),
      dominiosDinamicos: new Map(),
    });

    expect(dados.map((dado) => dado.nome)).toEqual([]);
  });

  it('recusa e orienta quando a regra depende de dado coletado em fase posterior', () => {
    const processo = producao({
      formularios: [
        formulario('INSCRICAO', 'INSCRICAO'),
        formulario('HABILITACAO', 'HABILITACAO', 'LAUDO_RECENTE'),
      ],
      derivacoes: new Map([[PERFIL.codigo, ['LAUDO_RECENTE']]]),
    });
    verificarRecusa(PERFIL, processo);
  });

  it('recusa e orienta quando o resumo depende indiretamente de dado de fase posterior', () => {
    const processo = producao({
      formularios: [
        formulario('INSCRICAO', 'INSCRICAO', 'SEM_RENDA_MEMBRO_FAMILIA'),
        formulario('HABILITACAO', 'HABILITACAO', 'LAUDO_RECENTE'),
      ],
      derivacoes: new Map([['SEM_RENDA_MEMBRO_FAMILIA', ['LAUDO_RECENTE']]]),
    });
    verificarRecusa(ALGUM_SEM_RENDA, processo);
  });

  it('oferece a regra cuja dependência é conhecida na inscrição', () => {
    const processo = producao({ derivacoes: new Map([[PERFIL.codigo, ['PCD']]]) });
    const oferta = { producao: processo, dominiosDinamicos: new Map() };
    expect(
      dadosDoGatilhoNaFase([PERFIL], na('INSCRICAO'), oferta).map((dado) => dado.codigo),
    ).toEqual([PERFIL.codigo]);
    const documento = exigencia({
      condicoes: [{ clausula: 1, dado: PERFIL.codigo, operador: 'IGUAL', valor: 'true' }],
    });
    expect(recusasDeFaseDoGatilho(documento, processo, NOMES)).toEqual([]);
  });
});
