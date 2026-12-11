import {
  apresentacaoDoCampo,
  conteudoInicial,
  REGRAS_INICIAIS,
  type ItemDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import { describe, expect, it } from 'vitest';

import {
  formularioCom,
  formularioDoRascunho,
} from '../passos/formulario/formulario-de-inscricao.testing';
import { oProcessoResolve, recusaDaRepeticao, recusaDeFaseDoGatilho } from './producao-dos-dados';
import { producaoDoRascunho } from './producao-do-rascunho';
import {
  ALGUM_SEM_RENDA,
  DO_SIGAA,
  COM_HABILITACAO,
  FASE_DIVIDIDA,
  FASES,
  formulario,
  LAUDO_RECENTE,
  na,
  PCD,
  PERFIL,
  producao,
  SEM_RENDA_MEMBRO_FAMILIA,
} from './producao-dos-dados.testing';

describe('a fase em que o gatilho pode citar o dado', () => {
  it('o dado coletado pela habilitação só vale na fase dela ou depois', () => {
    expect(recusaDeFaseDoGatilho('LAUDO_RECENTE', na('INSCRICAO'), COM_HABILITACAO)).toEqual({
      tipo: 'FASE_POSTERIOR',
      dado: 'LAUDO_RECENTE',
      faseCodigo: 'HABILITACAO',
    });
    expect(recusaDeFaseDoGatilho('LAUDO_RECENTE', na('HABILITACAO'), COM_HABILITACAO)).toBeNull();
  });

  it('a modalidade da convocação só vale a partir do resultado final, onde o catálogo a situa', () => {
    expect(recusaDeFaseDoGatilho('MODALIDADE_CONVOCACAO', na('INSCRICAO'), producao())).toEqual({
      tipo: 'FASE_POSTERIOR',
      dado: 'MODALIDADE_CONVOCACAO',
      faseCodigo: 'RESULTADO_FINAL',
    });
    expect(
      recusaDeFaseDoGatilho('MODALIDADE_CONVOCACAO', na('HABILITACAO'), producao()),
    ).toBeNull();
  });

  it('o dado situado numa fase que o cronograma não tem não vale em fase nenhuma', () => {
    const semResultado = producao({
      fases: FASES.filter((fase) => fase.codigo !== 'RESULTADO_FINAL'),
    });

    expect(recusaDeFaseDoGatilho('MODALIDADE_CONVOCACAO', na('HABILITACAO'), semResultado)).toEqual(
      {
        tipo: 'FASE_FORA_DO_CRONOGRAMA',
        dado: 'MODALIDADE_CONVOCACAO',
        origem: 'MODALIDADE_CONVOCACAO',
        faseCodigo: 'RESULTADO_FINAL',
      },
    );
  });

  it('o derivado por regra fica conhecido só quando o que ele cita é', () => {
    const derivado = producao({
      ...COM_HABILITACAO,
      derivacoes: new Map([['PERFIL', ['PCD', 'LAUDO_RECENTE']]]),
    });

    expect(recusaDeFaseDoGatilho('PERFIL', na('INSCRICAO'), derivado)).toEqual({
      tipo: 'FASE_POSTERIOR',
      dado: 'PERFIL',
      faseCodigo: 'HABILITACAO',
    });
  });

  it('propaga a fase de uma dependência através de duas regras de cálculo', () => {
    const encadeada = producao({
      ...COM_HABILITACAO,
      derivacoes: new Map([
        ['PERFIL', ['OUTRA_REGRA']],
        ['OUTRA_REGRA', ['LAUDO_RECENTE']],
      ]),
    });
    expect(recusaDeFaseDoGatilho('PERFIL', na('INSCRICAO'), encadeada)).toEqual({
      tipo: 'FASE_POSTERIOR',
      dado: 'PERFIL',
      faseCodigo: 'HABILITACAO',
    });
    expect(recusaDeFaseDoGatilho('PERFIL', na('HABILITACAO'), encadeada)).toBeNull();
  });

  it('propaga a fase do membro através de um resumo citado por regra', () => {
    const encadeada = producao({
      formularios: [formulario('HABILITACAO', 'HABILITACAO', 'SEM_RENDA_MEMBRO_FAMILIA')],
      derivacoes: new Map([['PERFIL', ['ALGUM_SEM_RENDA']]]),
    });
    expect(recusaDeFaseDoGatilho('PERFIL', na('INSCRICAO'), encadeada)).toEqual({
      tipo: 'FASE_POSTERIOR',
      dado: 'PERFIL',
      faseCodigo: 'HABILITACAO',
    });
    expect(recusaDeFaseDoGatilho('PERFIL', na('HABILITACAO'), encadeada)).toBeNull();
  });

  it('o agregado fica conhecido só quando o dado de membro é', () => {
    const agregado = producao({
      formularios: [
        formulario('INSCRICAO', 'INSCRICAO', 'PCD'),
        formulario('HABILITACAO', 'HABILITACAO', 'SEM_RENDA_MEMBRO_FAMILIA'),
      ],
    });

    expect(recusaDeFaseDoGatilho('ALGUM_SEM_RENDA', na('INSCRICAO'), agregado)?.tipo).toBe(
      'FASE_POSTERIOR',
    );
    expect(recusaDeFaseDoGatilho('ALGUM_SEM_RENDA', na('HABILITACAO'), agregado)).toBeNull();
  });

  it('o dado só da isenção vale apenas no documento do formulário de isenção, mesmo na fase que a inscrição divide com ela', () => {
    expect(
      recusaDeFaseDoGatilho('BAIXA_RENDA', na('INSCRICAO', 'ISENCAO_TAXA'), FASE_DIVIDIDA),
    ).toBeNull();
    expect(
      recusaDeFaseDoGatilho('BAIXA_RENDA', na('INSCRICAO', 'INSCRICAO'), FASE_DIVIDIDA),
    ).toEqual({
      tipo: 'SO_DA_ISENCAO',
      dado: 'BAIXA_RENDA',
      faseCodigo: 'INSCRICAO',
    });
  });

  it('na fase dividida, o documento sem formulário fica com a recusa da escolha dele, e não com a do gatilho', () => {
    expect(recusaDeFaseDoGatilho('BAIXA_RENDA', na('INSCRICAO'), FASE_DIVIDIDA)).toBeNull();
  });

  it('o coletável que nenhum formulário coleta conta como da inscrição, que passa a coletá-lo', () => {
    const inscricaoDepois = producao({
      formularios: [formulario('INSCRICAO', 'SOLICITACAO_ISENCAO', 'PCD')],
    });

    expect(recusaDeFaseDoGatilho('LAUDO_RECENTE', na('INSCRICAO'), inscricaoDepois)).toEqual({
      tipo: 'FASE_POSTERIOR',
      dado: 'LAUDO_RECENTE',
      faseCodigo: 'SOLICITACAO_ISENCAO',
    });
  });

  it('a exigência de fase fora do cronograma fica com a conferência dela', () => {
    expect(recusaDeFaseDoGatilho('LAUDO_RECENTE', na('MATRICULA'), COM_HABILITACAO)).toBeNull();
  });
});

describe('dados calculados pelo processo', () => {
  it('exige a derivação da regra e a coleta do membro do resumo', () => {
    expect(oProcessoResolve(PERFIL, producao())).toBe(false);
    expect(oProcessoResolve(PERFIL, producao({ derivacoes: new Map([['PERFIL', []]]) }))).toBe(
      true,
    );
    expect(oProcessoResolve(ALGUM_SEM_RENDA, producao())).toBe(false);
    expect(
      oProcessoResolve(
        ALGUM_SEM_RENDA,
        producao({
          formularios: [formulario('HABILITACAO', 'HABILITACAO', 'SEM_RENDA_MEMBRO_FAMILIA')],
        }),
      ),
    ).toBe(true);
    expect(oProcessoResolve(DO_SIGAA, producao())).toBe(false);
  });
});

describe('a produção dos dados no rascunho', () => {
  const item = (dadoCodigo: string): ItemDoFormulario => ({
    dadoCodigo,
    ordem: 0,
    paginaCodigo: null,
    apresentacao: apresentacaoDoCampo(dadoCodigo, 'SIM_OU_NAO'),
    regras: REGRAS_INICIAIS,
  });

  it('a regra da oferta torna o dado calculado', () => {
    const lida = producaoDoRascunho(
      formularioCom(conteudoInicial()),
      FASES,
      [PERFIL],
      [{ codigoDado: 'PERFIL', regras: [] }],
    );
    expect(oProcessoResolve(PERFIL, lida)).toBe(true);
  });

  it('a regra do rascunho prevalece sobre a regra da oferta para o mesmo dado', () => {
    const rascunho = formularioCom(conteudoInicial(), {
      derivacao: [
        {
          codigoDado: 'PERFIL',
          regras: [{ quando: [[{ dado: 'PCD', operador: 'IGUAL', valor: true }]] }],
        },
      ],
    });
    const lida = producaoDoRascunho(
      rascunho,
      FASES,
      [PERFIL, PCD],
      [{ codigoDado: 'PERFIL', regras: [] }],
    );
    expect(lida.derivacoes.get('PERFIL')).toEqual(['PCD']);
  });

  it('lê a fase de cada formulário e os dados que a regra de derivação cita', () => {
    const rascunho = formularioCom(
      conteudoInicial(),
      {
        derivacao: [
          {
            codigoDado: 'PERFIL',
            regras: [{ quando: [[{ dado: 'LAUDO_RECENTE', operador: 'IGUAL', valor: true }]] }],
          },
        ],
      },
      [
        formularioDoRascunho(
          { ...conteudoInicial(), itens: [item('LAUDO_RECENTE')] },
          { codigo: 'HABILITACAO', faseCodigo: 'HABILITACAO' },
        ),
      ],
    );

    const lida = producaoDoRascunho(rascunho, FASES, [PCD, LAUDO_RECENTE, PERFIL], []);

    expect(recusaDeFaseDoGatilho('PERFIL', na('INSCRICAO'), lida)?.faseCodigo).toBe('HABILITACAO');
    expect(recusaDeFaseDoGatilho('PERFIL', na('HABILITACAO'), lida)).toBeNull();
  });

  it('lê os grupos repetíveis de cada formulário, com os campos que eles coletam', () => {
    const familia = {
      codigo: 'FAMILIA',
      ordem: 0,
      rotulo: 'Composição familiar',
      paginaCodigo: null,
      ocorrencias: { minimo: 1, maximo: null, incluiCandidato: true },
      regras: REGRAS_INICIAIS,
      subitens: [item('SEM_RENDA_MEMBRO_FAMILIA')],
    };
    const rascunho = formularioCom(conteudoInicial(), {}, [
      formularioDoRascunho(
        { ...conteudoInicial(), grupos: [familia] },
        { codigo: 'HABILITACAO', faseCodigo: 'HABILITACAO' },
      ),
    ]);

    const lida = producaoDoRascunho(rascunho, FASES, [PCD, SEM_RENDA_MEMBRO_FAMILIA], []);

    expect(lida.grupos.get('FAMILIA')).toEqual({
      codigo: 'FAMILIA',
      rotulo: 'Composição familiar',
      campos: ['SEM_RENDA_MEMBRO_FAMILIA'],
    });
    expect(recusaDaRepeticao('FAMILIA', na('INSCRICAO'), lida)?.tipo).toBe('GRUPO_FORA_DO_LUGAR');
  });
});
