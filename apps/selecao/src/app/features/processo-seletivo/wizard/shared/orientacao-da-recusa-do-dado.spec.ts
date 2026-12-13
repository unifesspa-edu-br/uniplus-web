import { describe, expect, it } from 'vitest';

import {
  orientacaoDaRecusaDaRepeticao,
  orientacaoDaRecusaDeFase,
  recusaDaExigenciaDoServidor,
} from './orientacao-da-recusa-do-dado';
import {
  type LugarDaExigencia,
  type ProducaoDosDados,
  recusaDaRepeticao,
  recusaDeFaseDoGatilho,
} from './producao-dos-dados';
import {
  COM_HABILITACAO,
  FASE_DIVIDIDA,
  fase,
  familiaNa,
  FASES,
  formulario,
  na,
  NOMES,
  producao,
} from './producao-dos-dados.testing';

function producaoComDuasFasesDeIsencao(): ProducaoDosDados {
  return producao({
    fases: [
      fase('INSCRICAO', 1, { coletaInscricao: true }),
      fase('ISENCAO', 2, { coletaSolicitacaoIsencao: true }),
      fase('OUTRA_ISENCAO', 3, { coletaSolicitacaoIsencao: true }),
      fase('RESULTADO_FINAL', 4),
    ],
    formularios: [
      formulario('ISENCAO_TAXA', 'ISENCAO', 'BAIXA_RENDA'),
      formulario('OUTRA_ISENCAO_TAXA', 'OUTRA_ISENCAO', 'BAIXA_RENDA'),
    ],
  });
}

describe('a recusa do servidor sobre onde o documento é cobrado', () => {
  const recusa = (
    code: string,
    errors: readonly { field: string; code: string; message: string }[] = [],
  ) => recusaDaExigenciaDoServidor({ code, errors });

  it('diz o que fazer quando a repetição nomeia grupo que não existe ou contém outra repetição', () => {
    expect(
      recusa('uniplus.selecao.regra_de_comprovacao.grupo_para_repeticao_nao_declarado'),
    ).toContain('campo “Repetir por”');
    expect(recusa('uniplus.selecao.regra_de_comprovacao.repeticao_dentro_de_repeticao')).toContain(
      'Escolha “Não repete”',
    );
    expect(recusa('uniplus.predicado_dnf.dado_nao_coletado_pelo_processo')).toContain(
      'Escolha o grupo no campo “Repetir por”',
    );
  });

  it('diz o que fazer para cada recusa de fase, e nada para uma recusa sem orientação própria', () => {
    expect(recusa('uniplus.selecao.documento_exigido.dado_resolvido_em_fase_posterior')).toContain(
      'Exija o documento numa fase em que o dado já seja conhecido',
    );
    expect(recusa('uniplus.selecao.documento_exigido.dado_de_formulario_nao_alcancado')).toContain(
      'dado que ainda não é conhecido no formulário',
    );
    expect(
      recusa('uniplus.selecao.documento_exigido.ponto_resolucao_fora_do_cronograma'),
    ).toContain('Acrescente essa fase ao cronograma');
    expect(recusa('uniplus.selecao.documento_exigido.aplicabilidade_obrigatoria')).toBeNull();
  });

  it('diz que o tipo de documento que aguarda a proteção de dados não aceita vínculo', () => {
    expect(
      recusa('uniplus.selecao.documento_exigido.tipo_documento_com_protecao_pendente'),
    ).toContain('aguarda a aprovação da proteção de dados');
  });

  it.each([
    'uniplus.selecao.formulario_processo.codigo_obrigatorio',
    'uniplus.selecao.formulario_processo.exigencia_em_formulario_de_outra_fase',
  ])('orienta a recusa %s', (code) => {
    expect(recusa(code)).toContain('no campo “Formulário” do documento');
  });

  it('as recusas do formulário do documento apontam o campo “Formulário”, venham no problema ou num erro dele', () => {
    const CAMPO = 'no campo “Formulário” do documento';
    expect(
      recusa('uniplus.selecao.regra_de_comprovacao.grupo_com_formularios_diferentes'),
    ).toContain(CAMPO);
    expect(
      recusa('uniplus.validacao', [
        {
          field: 'regrasDeComprovacao[0].documento.formularioCodigo',
          code: 'uniplus.selecao.formulario_processo.exigencia_em_formulario_inexistente',
          message: '',
        },
      ]),
    ).toContain(CAMPO);
  });
});

describe('a orientação da recusa de fase', () => {
  const orientar = (
    codigo: string,
    lugar: LugarDaExigencia,
    contexto: ProducaoDosDados,
  ): string => {
    const recusa = recusaDeFaseDoGatilho(codigo, lugar, contexto);
    if (recusa === null) throw new Error('esperava recusa');
    return orientacaoDaRecusaDeFase(recusa, lugar, contexto, NOMES);
  };

  it('propõe levar a exigência para a fase do dado ou levar o campo para a inscrição', () => {
    expect(orientar('LAUDO_RECENTE', na('INSCRICAO'), COM_HABILITACAO)).toBe(
      '“laudo_recente” só é conhecido na fase habilitacao, depois da fase em que o documento é exigido. ' +
        'Como resolver: exija o documento na fase habilitacao; ou colete “laudo_recente” no formulário de inscrição.',
    );
  });

  it('não propõe mudar de formulário o dado que o catálogo situa depois da exigência', () => {
    expect(orientar('MODALIDADE_CONVOCACAO', na('INSCRICAO'), producao())).toBe(
      '“modalidade_convocacao” só é conhecido na fase resultado_final, depois da fase em que o documento é exigido. ' +
        'Como resolver: exija o documento na fase resultado_final ou em fase posterior.',
    );
  });

  it('do dado só da isenção, propõe a fase da isenção e a coleta pela inscrição quando ela vem antes', () => {
    const comIsencao = producao({
      formularios: [
        formulario('INSCRICAO', 'INSCRICAO', 'PCD'),
        formulario('ISENCAO_TAXA', 'SOLICITACAO_ISENCAO', 'BAIXA_RENDA'),
      ],
    });

    expect(orientar('BAIXA_RENDA', na('HABILITACAO'), comIsencao)).toBe(
      '“baixa_renda” vem do formulário de isenção e só condiciona documento apresentado nele, que se responde na fase solicitacao_isencao. ' +
        'Como resolver: exija o documento na fase solicitacao_isencao; ou colete “baixa_renda” no formulário de inscrição.',
    );
  });

  it('na fase dividida, propõe o formulário de isenção da mesma fase, e não a fase inteira', () => {
    expect(orientar('BAIXA_RENDA', na('INSCRICAO', 'INSCRICAO'), FASE_DIVIDIDA)).toBe(
      '“baixa_renda” vem do formulário de isenção e só condiciona documento apresentado nele, que se responde na fase inscricao. ' +
        'Como resolver: exija o documento no formulário de isenção, na fase inscricao; ou colete “baixa_renda” no formulário de inscrição.',
    );
  });

  it('não propõe levar o campo para formulário em que ele também seria recusado', () => {
    const tresFormularios = producao({
      formularios: [
        formulario('INSCRICAO', 'INSCRICAO', 'PCD'),
        formulario('ISENCAO_TAXA', 'SOLICITACAO_ISENCAO'),
        formulario('HABILITACAO', 'HABILITACAO', 'LAUDO_RECENTE'),
      ],
    });

    const orientacao = orientar('LAUDO_RECENTE', na('RESULTADO_FINAL'), tresFormularios);

    expect(orientacao).toContain('colete “laudo_recente” no formulário de inscrição');
    expect(orientacao).not.toContain('formulário de isenção');
  });

  it('lista as fases aceitas quando outras fases posteriores recusam o dado', () => {
    const contexto = producaoComDuasFasesDeIsencao();
    expect(orientar('BAIXA_RENDA', na('INSCRICAO'), contexto)).toContain(
      'exija o documento numa destas fases: isencao, outra_isencao',
    );
  });

  it('sem fase que o aceite, propõe acrescentar ao cronograma a fase em que o dado é conhecido', () => {
    const semResultado = producao({
      fases: FASES.filter((fase) => fase.codigo !== 'RESULTADO_FINAL'),
    });

    expect(orientar('MODALIDADE_CONVOCACAO', na('HABILITACAO'), semResultado)).toBe(
      '“modalidade_convocacao” só é conhecido na fase resultado_final, que o cronograma não tem. ' +
        'Como resolver: acrescente ao cronograma a fase resultado_final e exija o documento nela ou em fase posterior.',
    );
  });
});

describe('a orientação da recusa da repetição do documento por grupo', () => {
  it('nomeia o grupo e leva o documento para onde ele é respondido', () => {
    const naHabilitacao = familiaNa('HABILITACAO', 'HABILITACAO');
    const recusa = recusaDaRepeticao('FAMILIA', na('INSCRICAO'), naHabilitacao);

    expect(recusa === null ? '' : orientacaoDaRecusaDaRepeticao(recusa, naHabilitacao, NOMES)).toBe(
      'O grupo “Composição familiar” é respondido na fase habilitacao, depois da fase em que o documento é exigido. ' +
        'Como resolver: exija o documento na fase habilitacao; ou escolha outro grupo em “Repetir por”, ou “Não repete”.',
    );
  });
});
