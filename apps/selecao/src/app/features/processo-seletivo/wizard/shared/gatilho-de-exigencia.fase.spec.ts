import {
  DADO_OPCAO,
  DADO_SIM_OU_NAO,
  ORIGEM_CALCULADA,
  VALORES_MODALIDADE,
} from './valores-do-catalogo.testing';
import { describe, expect, it } from 'vitest';

import {
  EscopoDadoCodigo,
  type DadoCandidatoComOperadores,
} from '@uniplus/shared-data/configuracao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';

import {
  dominiosDoGatilho,
  dadosDoGatilhoNaFase,
  recusasDeFaseDoGatilho,
  type DadoEscolhivel,
} from './gatilho-de-exigencia';
import { MODALIDADE, exigencia, view } from './gatilho-de-exigencia.testing';
import type { DadoComFase, ProducaoDosDados } from './producao-dos-dados';
import { fase, formulario, na } from './producao-dos-dados.testing';

describe('os dados que o gatilho oferece na fase da exigência', () => {
  const doProcesso = (
    parcial: Partial<DadoCandidatoComOperadores> & Pick<DadoCandidatoComOperadores, 'codigo'>,
  ): Omit<DadoCandidatoComOperadores, 'escopo'> & DadoComFase => {
    const dado = view({
      escopo: codigoComRotulo(EscopoDadoCodigo.CANDIDATO, 'Candidato'),
      ativo: true,
      fonteValores: null,
      binding: `CAMPO_FORMULARIO:${parcial.codigo}`,
      ...parcial,
    });
    return { ...dado, escopo: dado.escopo?.codigo ?? '' };
  };

  const DEFICIENCIA = doProcesso({
    codigo: 'PCD',
    nome: 'Pessoa com deficiência',
    dominio: DADO_SIM_OU_NAO,
  });
  const LAUDO = doProcesso({
    codigo: 'LAUDO_RECENTE',
    nome: 'Laudo recente',
    dominio: DADO_SIM_OU_NAO,
  });
  const CONVOCACAO = doProcesso({
    codigo: 'MODALIDADE_CONVOCACAO',
    nome: 'Modalidade da convocação',
    fonteValores: VALORES_MODALIDADE,
    origem: ORIGEM_CALCULADA,
    binding: 'CLASSIFICACAO:MODALIDADE_CONVOCACAO',
    pontoResolucao: 'RESULTADO_FINAL',
  });
  const CONCORRENCIA = doProcesso({ ...MODALIDADE, fonteValores: VALORES_MODALIDADE });
  const DADOS = [DEFICIENCIA, LAUDO, CONVOCACAO, CONCORRENCIA];

  const PRODUCAO: ProducaoDosDados = {
    fases: [
      fase('INSCRICAO', 1, { coletaInscricao: true }),
      fase('RESULTADO_FINAL', 2),
      fase('HABILITACAO', 3),
    ],
    formularios: [
      formulario('INSCRICAO', 'INSCRICAO', 'PCD'),
      formulario('HABILITACAO', 'HABILITACAO', 'LAUDO_RECENTE'),
    ],
    derivacoes: new Map(),
    catalogo: new Map(DADOS.map((dado) => [dado.codigo, dado])),
    grupos: new Map(),
  };
  const MODALIDADES = ['AC', 'LB_PPI'];
  const DOMINIOS = dominiosDoGatilho(
    DADOS.map((dado) => ({
      ...dado,
      escopo: codigoComRotulo(dado.escopo as EscopoDadoCodigo, dado.escopo),
    })),
    [],
    MODALIDADES,
  );
  const codigos = (dados: readonly DadoEscolhivel[]): readonly string[] =>
    dados.map((dado) => dado.codigo);

  it('na habilitação, os dados de todos os formulários e a modalidade da convocação, com as modalidades ofertadas', () => {
    const oferecidos = dadosDoGatilhoNaFase(DADOS, na('HABILITACAO'), {
      producao: PRODUCAO,
      dominiosDinamicos: DOMINIOS,
    });

    expect(codigos(oferecidos)).toEqual(['PCD', 'LAUDO_RECENTE', 'MODALIDADE_CONVOCACAO']);
    expect(oferecidos.find((dado) => dado.codigo === 'MODALIDADE_CONVOCACAO')?.valores).toEqual(
      MODALIDADES,
    );
  });

  it('na inscrição, só o que já é conhecido nela', () => {
    expect(
      codigos(
        dadosDoGatilhoNaFase(DADOS, na('INSCRICAO'), {
          producao: PRODUCAO,
          dominiosDinamicos: DOMINIOS,
        }),
      ),
    ).toEqual(['PCD']);
  });

  it('na fase que divide inscrição e isenção, o documento da inscrição não oferece o dado que só a isenção coleta', () => {
    const BOLSISTA = doProcesso({ codigo: 'BOLSISTA', nome: 'Bolsista', dominio: DADO_SIM_OU_NAO });
    const dividida: ProducaoDosDados = {
      ...PRODUCAO,
      fases: [
        fase('INSCRICAO', 1, { coletaInscricao: true, coletaSolicitacaoIsencao: true }),
        ...PRODUCAO.fases.slice(1),
      ],
      formularios: [...PRODUCAO.formularios, formulario('ISENCAO_TAXA', 'INSCRICAO', 'BOLSISTA')],
      catalogo: new Map([...PRODUCAO.catalogo, ['BOLSISTA', BOLSISTA]]),
    };
    const oferecidos = (formularioCodigo: string) =>
      codigos(
        dadosDoGatilhoNaFase([...DADOS, BOLSISTA], na('INSCRICAO', formularioCodigo), {
          producao: dividida,
          dominiosDinamicos: DOMINIOS,
        }),
      );

    expect(oferecidos('INSCRICAO')).toEqual(['PCD']);
    expect(oferecidos('ISENCAO_TAXA')).toEqual(['PCD', 'BOLSISTA']);
  });

  it('o dado que a exigência já cita e não pode citar vem por último, marcado', () => {
    const oferecidos = dadosDoGatilhoNaFase(DADOS, na('INSCRICAO'), {
      producao: PRODUCAO,
      dominiosDinamicos: DOMINIOS,
      citados: ['LAUDO_RECENTE'],
    });

    expect(codigos(oferecidos)).toEqual(['PCD', 'LAUDO_RECENTE']);
    expect(oferecidos[1]?.nome).toBe('Laudo recente (não citável nesta exigência)');
  });

  it('o dado que aguarda a aprovação da proteção de dados segue na lista, sinalizado para o editor tratá-lo como indisponível', () => {
    const pendente: DadoComFase = { ...DEFICIENCIA, protecaoAprovada: false };
    const catalogo = DADOS.map((dado) => (dado.codigo === 'PCD' ? pendente : dado));
    const producao: ProducaoDosDados = {
      ...PRODUCAO,
      catalogo: new Map(catalogo.map((dado) => [dado.codigo, dado])),
    };

    const oferecidos = dadosDoGatilhoNaFase(catalogo, na('INSCRICAO'), {
      producao,
      dominiosDinamicos: DOMINIOS,
    });

    expect(codigos(oferecidos)).toEqual(['PCD']);
    expect(oferecidos[0]?.aguardaProtecao).toBe(true);
  });

  it('as modalidades valem para todo dado cujos valores são modalidades, não só pelo código', () => {
    expect(DOMINIOS.get('MODALIDADE_CONVOCACAO')).toEqual(MODALIDADES);
    expect(DOMINIOS.get('MODALIDADE')).toEqual(MODALIDADES);
  });

  describe('o campo de membro de grupo repetível', () => {
    const PARENTESCO_MEMBRO_FAMILIA = doProcesso({
      codigo: 'PARENTESCO_MEMBRO_FAMILIA',
      nome: 'Parentesco',
      dominio: DADO_OPCAO,
      valoresDominio: ['FILHO', 'CONJUGE'],
      escopo: codigoComRotulo(EscopoDadoCodigo.MEMBRO_GRUPO, 'Membro do grupo'),
    });
    const comParentesco: ProducaoDosDados = {
      ...PRODUCAO,
      catalogo: new Map([
        ...PRODUCAO.catalogo,
        ['PARENTESCO_MEMBRO_FAMILIA', PARENTESCO_MEMBRO_FAMILIA],
      ]),
    };

    it('só é oferecido ao documento que se repete pelo grupo que o coleta', () => {
      const oferecidos = (repeticao: ReadonlySet<string>) =>
        codigos(
          dadosDoGatilhoNaFase([...DADOS, PARENTESCO_MEMBRO_FAMILIA], na('INSCRICAO'), {
            producao: comParentesco,
            dominiosDinamicos: DOMINIOS,
            camposDaRepeticao: repeticao,
          }),
        );

      expect(oferecidos(new Set())).toEqual(['PCD']);
      expect(oferecidos(new Set(['PARENTESCO_MEMBRO_FAMILIA']))).toEqual([
        'PCD',
        'PARENTESCO_MEMBRO_FAMILIA',
      ]);
    });

    it('citado fora da repetição, recusa a condição e leva ao grupo que o coleta', () => {
      const comFamilia: ProducaoDosDados = {
        ...comParentesco,
        grupos: new Map([
          [
            'FAMILIA',
            {
              codigo: 'FAMILIA',
              rotulo: 'Composição familiar',
              campos: ['PARENTESCO_MEMBRO_FAMILIA'],
            },
          ],
        ]),
      };
      const documento = exigencia({
        condicoes: [
          { clausula: 1, dado: 'PARENTESCO_MEMBRO_FAMILIA', operador: 'IGUAL', valor: 'FILHO' },
        ],
      });
      const nomes = { dado: (codigo: string) => codigo, fase: (codigo: string) => codigo };

      expect(recusasDeFaseDoGatilho(documento, comFamilia, nomes)).toEqual([
        {
          indice: 0,
          orientacao:
            '“PARENTESCO_MEMBRO_FAMILIA” é campo do grupo “Composição familiar” e só condiciona documento que se repete por ele. ' +
            'Como resolver: escolha “Composição familiar” em “Repetir por”; ou retire esta condição.',
        },
      ]);
      expect(
        recusasDeFaseDoGatilho(
          documento,
          comFamilia,
          nomes,
          new Set(['PARENTESCO_MEMBRO_FAMILIA']),
        ),
      ).toEqual([]);
    });
  });

  it('a recusa de fase vem na posição da condição que cita o dado', () => {
    const documento = exigencia({
      condicoes: [
        { clausula: 1, dado: 'PCD', operador: 'IGUAL', valor: 'true' },
        { clausula: 1, dado: 'LAUDO_RECENTE', operador: 'IGUAL', valor: 'true' },
      ],
    });

    const recusas = recusasDeFaseDoGatilho(documento, PRODUCAO, {
      dado: (codigo) => codigo,
      fase: (codigo) => codigo,
    });

    expect(recusas.map((recusa) => recusa.indice)).toEqual([1]);
    expect(recusas[0]?.orientacao).toContain(
      'Como resolver: exija o documento na fase HABILITACAO',
    );
  });
});
