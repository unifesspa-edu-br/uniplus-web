import { describe, expect, it } from 'vitest';

import { versoesDiferentes } from '../../shared/comparacao-de-versoes-do-processo';
import { alterarRegra } from '../../shared/deliberacao/regra-de-deliberacao';
import {
  ABERTURA,
  CONDICAO,
  DIVISAO,
  etapaCompletaDoServidor,
  faseCompletaDoServidor,
} from '../../shared/cronograma-com-declaracoes.testing';
import { hidratarDraft } from '../../shared/hidratacao';
import { etapaDoServidor } from '../../shared/cronograma-do-servidor.testing';
import { DRAFT, dtoComCronograma } from '../../shared/hidratacao.testing';
import { faseDaConfiguracao, grupoDaConfiguracaoDaFase } from '../fase/fase-form';
import { etapaDoFormulario, faseDoFormulario, grupoDaEtapa, grupoDaFase } from './cronograma-form';
import { comoComandoDeEtapa, comoComandoDeFase } from './cronograma-para-comando';

const cronograma = hidratarDraft(
  DRAFT,
  dtoComCronograma({
    cronogramaFases: [faseCompletaDoServidor()],
    etapas: [etapaCompletaDoServidor()],
  }),
).cronograma;

const bancaEsperada = {
  id: 'snapshot-banca',
  tipoBancaId: 'tipo-banca-1',
  consequenciaDaAusencia: null,
  modalidadesDaConvocacao: ['AC', 'LB_PPI'],
  limiteDeCadastrosPorAvaliador: 12,
  formaDaSessao: { forma: 'PRESENCIAL', local: 'Sala A' },
  formaDeAtribuicaoAosAvaliadores: 'MANUAL',
  declaracaoDeParticipacao: { liberacao: { data: '2026-05-01T12:00:00Z' } },
  impedeQuemAvaliouDeJulgarORecurso: true,
  criterioDeAtribuicaoDoRecurso: 'SOMENTE_OUTRO_AVALIADOR',
  presidenciaPodeRedesignarAnalise: true,
  presidenciaPodeRedesignarRecurso: false,
  bancaQueJulgaORecurso: 'OUTRA_BANCA_DA_ANALISE',
  itensDeConferencia: [
    {
      chave: 'primeiro',
      texto: 'Conferir documento',
      condicoes: [
        [{ dado: 'MODALIDADE_CONVOCACAO', operador: 'ALGUM_DE', valor: ['AC', 'LB_PPI'] }],
      ],
    },
    { chave: 'segundo', texto: 'Conferir inscrição' },
  ],
  regraDeDeliberacao: {
    modo: 'ATO_INDIVIDUAL',
    integrantes: null,
    faixaDeIntegrantes: { minimo: 3, maximo: 7 },
    temVicePresidente: true,
    suplentes: 2,
    quorum: null,
    criterio: null,
    desempate: null,
    encerramento: null,
    semUnanimidade: null,
  },
};

function comNumeroDeIntegrantes(
  regra: (typeof cronograma.fases)[number]['bancasRequeridas'][number]['regraDeDeliberacao'],
) {
  if (!regra) throw new Error('Regra ausente');
  return alterarRegra(regra, 'integrantes', '5');
}

describe('declarações nos caminhos do cronograma', () => {
  it('número digitado na banca da fase substitui a faixa no comando', () => {
    const original = cronograma.fases[0];
    const banca = original.bancasRequeridas[0];
    const editada = {
      ...original,
      bancasRequeridas: [
        { ...banca, regraDeDeliberacao: comNumeroDeIntegrantes(banca.regraDeDeliberacao) },
      ],
    };
    const regra = comoComandoDeFase(editada).bancasRequeridas?.[0].regraDeDeliberacao;
    expect(versoesDiferentes(original, editada)).toBe(true);
    expect(regra).toMatchObject({ integrantes: 5, temVicePresidente: true });
    expect(regra).not.toHaveProperty('faixaDeIntegrantes');
  });

  it('número digitado na banca da etapa substitui a faixa no comando', () => {
    const original = cronograma.etapas[0];
    const banca = original.bancas[0];
    const editada = {
      ...original,
      bancas: [{ ...banca, regraDeDeliberacao: comNumeroDeIntegrantes(banca.regraDeDeliberacao) }],
    };
    const regra = comoComandoDeEtapa(editada).bancas?.[0].regraDeDeliberacao;
    expect(versoesDiferentes(original, editada)).toBe(true);
    expect(regra).toMatchObject({ integrantes: 5, temVicePresidente: true });
    expect(regra).not.toHaveProperty('faixaDeIntegrantes');
  });

  it('sem edição conserva a faixa e a vice-presidência nas duas bancas', () => {
    const fase = cronograma.fases[0];
    const etapa = cronograma.etapas[0];
    expect(versoesDiferentes(fase, { ...fase })).toBe(false);
    expect(versoesDiferentes(etapa, { ...etapa })).toBe(false);
    const esperado = {
      integrantes: null,
      faixaDeIntegrantes: { minimo: 3, maximo: 7 },
      temVicePresidente: true,
    };
    expect(comoComandoDeFase(fase).bancasRequeridas?.[0].regraDeDeliberacao).toMatchObject(
      esperado,
    );
    expect(comoComandoDeEtapa(etapa).bancas?.[0].regraDeDeliberacao).toMatchObject(esperado);
  });

  it('compara os comandos completos da fase nos três caminhos', () => {
    const fase = cronograma.fases[0];
    const direto = comoComandoDeFase(fase);
    expect(comoComandoDeFase(faseDoFormulario(grupoDaFase(fase)))).toEqual(direto);
    expect(comoComandoDeFase(faseDaConfiguracao(grupoDaConfiguracaoDaFase(fase)))).toEqual(direto);
    expect(direto.bancasRequeridas?.[0]).toEqual({
      ...bancaEsperada,
      categoriasDocumentoIds: ['categoria-renda'],
    });
    expect(direto).toMatchObject({
      etapaDePreAnaliseChave: 'conferencia',
      regraRecurso: { formaDeAberturaDoRecurso: 'RESULTADO_POR_BANCA' },
    });
  });

  it('compara os comandos completos da etapa nos dois caminhos', () => {
    const etapa = cronograma.etapas[0];
    const direto = comoComandoDeEtapa(etapa);
    expect(comoComandoDeEtapa(etapaDoFormulario(grupoDaEtapa(etapa)))).toEqual(direto);
    expect(direto.bancas?.[0]).toEqual(bancaEsperada);
    expect(direto).toMatchObject({
      condicaoDoPublico: [
        [{ dado: 'MODALIDADE_CONVOCACAO', operador: 'ALGUM_DE', valor: ['AC', 'LB_PPI'] }],
      ],
      regraDeDivisaoDeVotos: 'RESULTADO_FAVORAVEL_A_PESSOA_CANDIDATA',
      faseProdutoraChave: 'fase-produtora',
      etapaDePreAnaliseChave: 'conferencia',
      recursos: [{ formaDeAberturaDoRecurso: 'RESULTADO_POR_BANCA' }],
    });
  });

  it.each<
    [
      string,
      { faseProdutoraChave?: string; etapaProdutoraChave?: string },
      'faseProdutoraChave' | 'etapaProdutoraChave',
      string,
    ]
  >([
    [
      'fase produtora',
      { faseProdutoraChave: 'fase-produtora' },
      'faseProdutoraChave',
      'etapaProdutoraChave',
    ],
    [
      'etapa produtora',
      { etapaProdutoraChave: 'etapa-produtora' },
      'etapaProdutoraChave',
      'faseProdutoraChave',
    ],
  ])('preserva somente a %s nos dois caminhos', (_nome, identificacao, presente, ausente) => {
    const etapa = hidratarDraft(
      DRAFT,
      dtoComCronograma({ etapas: [etapaDoServidor({ identificacao })] }),
    ).cronograma.etapas[0];
    const direto = comoComandoDeEtapa(etapa);
    expect(direto).toHaveProperty(presente, identificacao[presente]);
    expect(direto).not.toHaveProperty(ausente);
    expect(comoComandoDeEtapa(etapaDoFormulario(grupoDaEtapa(etapa)))).toEqual(direto);
  });
  it.each([
    ['direto', () => cronograma.fases[0]],
    ['formulário do cronograma', () => faseDoFormulario(grupoDaFase(cronograma.fases[0]))],
    [
      'configuração da fase',
      () => faseDaConfiguracao(grupoDaConfiguracaoDaFase(cronograma.fases[0])),
    ],
  ])('envia as declarações da fase pelo caminho %s', (_nome, obterFase) => {
    expect(comoComandoDeFase(obterFase())).toMatchObject({
      etapaDePreAnaliseChave: 'conferencia',
      regraRecurso: { formaDeAberturaDoRecurso: ABERTURA },
      bancasRequeridas: [{ modalidadesDaConvocacao: ['AC', 'LB_PPI'] }],
    });
  });

  it.each([
    ['direto', () => cronograma.etapas[0]],
    ['formulário do cronograma', () => etapaDoFormulario(grupoDaEtapa(cronograma.etapas[0]))],
  ])('envia as declarações da etapa pelo caminho %s', (_nome, obterEtapa) => {
    expect(comoComandoDeEtapa(obterEtapa())).toMatchObject({
      condicaoDoPublico: CONDICAO,
      regraDeDivisaoDeVotos: DIVISAO,
      faseProdutoraChave: 'fase-produtora',
      etapaDePreAnaliseChave: 'conferencia',
      recursos: [{ formaDeAberturaDoRecurso: ABERTURA }],
      bancas: [{ modalidadesDaConvocacao: ['AC', 'LB_PPI'] }],
    });
  });

  it('preserva as declarações da etapa ao mudar seu nome', () => {
    const grupo = grupoDaEtapa(cronograma.etapas[0]);
    grupo.controls.nome.setValue('Nome alterado');

    expect(comoComandoDeEtapa(etapaDoFormulario(grupo))).toMatchObject({
      nome: 'Nome alterado',
      condicaoDoPublico: CONDICAO,
      regraDeDivisaoDeVotos: DIVISAO,
      faseProdutoraChave: 'fase-produtora',
      etapaDePreAnaliseChave: 'conferencia',
    });
  });
});
