import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../processo-seletivo.store';
import { comoComandoDeClassificacao } from '../passos/classificacao/classificacao-para-comando';
import { hidratarDraft } from './hidratacao';
import { DRAFT, dtoComCronograma } from './hidratacao.testing';

const CLASSIFICACAO = {
  regraCalculo: { codigo: 'FORMULA_MEDIA_PONDERADA', versao: '1.0' },
  regraArredondamento: { codigo: 'PRECISAO_TRUNCAR', versao: 'v1' },
  casasArredondamento: 2,
  regraOrdemAlocacao: { codigo: 'ALOCACAO_PRIMEIRA_OPCAO_PRIORITARIA', versao: 'v1' },
  baseadoEmEnem: false,
  concorrenciaDuplaAplicavel: false,
  escalaNotaFinal: 1000,
  resolucaoPesoAreaEnem: null,
  quadroPesoAreaEnem: [],
  regrasEliminacao: [
    {
      id: 'snapshot-elim-1',
      regra: { codigo: 'ELIMINACAO_NOTA_MINIMA_ETAPA', versao: '1.0' },
      etapaRef: 'etapa-persistida-1',
      notaMinima: 5,
      minimo: null,
      areaCodigo: null,
    },
    {
      id: 'snapshot-elim-2',
      regra: { codigo: 'ELIMINACAO_CORTE_EM_AREA', versao: 'v1' },
      etapaRef: null,
      notaMinima: null,
      minimo: 450,
      areaCodigo: 'REDACAO',
    },
  ],
};

const BASE_LEGAL_ID_SNAPSHOT = 'ba5e0000-0000-7000-8000-000000000001';

const FADA = {
  id: 'snapshot-fada-1',
  regra: { codigo: 'BONUS-MULTIPLICATIVO', versao: '1.0' },
  fator: 1.2,
  teto: null,
  dadoElegibilidadeCodigo: 'SOLICITA_ACRESCIMO',
  baseLegal: {
    id: BASE_LEGAL_ID_SNAPSHOT,
    tipoInstrumento: 'PORTARIA',
    identificacao: 'Portaria Unifesspa nº 2514/2023',
    descricao: 'Institui inclusão regional.',
    municipios: [{ codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' }],
  },
};

const CRITERIOS_DESEMPATE = [
  {
    id: 'snapshot-desemp-2',
    ordem: 2,
    regra: { codigo: 'DESEMPATE_IDOSO', versao: '1.0' },
    parametros: {
      etapaRef: null,
      idadeMinima: 60,
      dado: null,
      operador: null,
      valor: null,
      areas: null,
    },
  },
  {
    id: 'snapshot-desemp-1',
    ordem: 1,
    regra: { codigo: 'DESEMPATE_MAIOR_NOTA_ETAPA', versao: '1.0' },
    parametros: {
      etapaRef: 'etapa-persistida-1',
      idadeMinima: null,
      dado: null,
      operador: null,
      valor: null,
      areas: null,
    },
  },
  {
    id: 'snapshot-desemp-3',
    ordem: 3,
    regra: { codigo: 'DESEMPATE_MAIOR_NOTA_AREA_ENEM', versao: '1' },
    parametros: {
      etapaRef: null,
      idadeMinima: null,
      dado: null,
      operador: null,
      valor: null,
      areas: ['MATEMATICA', 'REDACAO'],
    },
  },
];

describe('hidratarDraft — classificação, Fator de Atenuação e desempate (UNI-REQ-0482)', () => {
  it('projeta o número de opções de curso, e o deixa vazio quando o processo não o declarou', () => {
    const declarado = dtoComCronograma({
      opcoesDeCurso: { numero: 2, indicaCursoDaListaDeEspera: true },
    });
    const semDeclarar = dtoComCronograma({ opcoesDeCurso: null });

    expect(hidratarDraft(DRAFT, declarado).opcoesDeCurso).toEqual({
      numero: '2',
      indicaCursoDaListaDeEspera: true,
    });
    expect(hidratarDraft(DRAFT, semDeclarar).opcoesDeCurso).toEqual({
      numero: '',
      indicaCursoDaListaDeEspera: false,
    });
  });

  it('projeta a classificação inteira, inclusive as regras de eliminação', () => {
    const dto = dtoComCronograma({ classificacao: CLASSIFICACAO });

    expect(hidratarDraft(DRAFT, dto).classificacao).toEqual({
      regraCalculoCodigo: 'FORMULA_MEDIA_PONDERADA',
      regraCalculoVersao: '1.0',
      regraArredondamentoCodigo: 'PRECISAO_TRUNCAR',
      regraArredondamentoVersao: 'v1',
      casasArredondamento: '2',
      regraOrdemAlocacaoCodigo: 'ALOCACAO_PRIMEIRA_OPCAO_PRIORITARIA',
      regraOrdemAlocacaoVersao: 'v1',
      baseadoEmEnem: false,
      escalaNotaFinal: '1000',
      resolucaoPesoAreaEnem: '',
      regrasEliminacao: [
        {
          regraCodigo: 'ELIMINACAO_NOTA_MINIMA_ETAPA',
          regraVersao: '1.0',
          etapaRef: 'etapa-persistida-1',
          notaMinima: '5',
          minimo: '',
          areaCodigo: '',
        },
        {
          regraCodigo: 'ELIMINACAO_CORTE_EM_AREA',
          regraVersao: 'v1',
          etapaRef: '',
          notaMinima: '',
          minimo: '450',
          areaCodigo: 'REDACAO',
        },
      ],
      edicoesEnem: [],
      quantidadeMaximaDeEdicoesEnem: null,
    });
  });

  it('projeta a resolução de Peso por Área que o processo congelou', () => {
    const enem = {
      ...CLASSIFICACAO,
      baseadoEmEnem: true,
      resolucaoPesoAreaEnem: 'Resolução nº 966/2026/Consepe',
      quadroPesoAreaEnem: [
        {
          grupoAreaEnem: { codigo: 'SAUDE_E_BIOLOGICAS', rotulo: 'Saúde e Biológicas' },
          baseLegal: 'Resolução nº 966/2026/Consepe – Anexo I',
          areas: [{ codigo: 'REDACAO', rotulo: 'Redação', peso: 2, corte: 400 }],
        },
      ],
    };
    const { classificacao } = hidratarDraft(DRAFT, dtoComCronograma({ classificacao: enem }));

    expect(classificacao.resolucaoPesoAreaEnem).toBe('Resolução nº 966/2026/Consepe');
  });

  it('projeta a escala da nota final como o campo a lê, e vazia quando o processo não a declarou', () => {
    const fracionada = { ...CLASSIFICACAO, escalaNotaFinal: 7.5 };
    const semEscala = { ...CLASSIFICACAO, escalaNotaFinal: null };

    expect(
      hidratarDraft(DRAFT, dtoComCronograma({ classificacao: fracionada })).classificacao
        .escalaNotaFinal,
    ).toBe('7,5');
    expect(
      hidratarDraft(DRAFT, dtoComCronograma({ classificacao: semEscala })).classificacao
        .escalaNotaFinal,
    ).toBe('');
  });

  it.each([
    [1000, 1000],
    [7.5, 7.5],
  ])('devolve ao comando a escala %j que o processo gravou', (escala, esperada) => {
    const gravada = { ...CLASSIFICACAO, escalaNotaFinal: escala };
    const { classificacao } = hidratarDraft(DRAFT, dtoComCronograma({ classificacao: gravada }));

    expect(comoComandoDeClassificacao(classificacao).escalaNotaFinal).toBe(esperada);
  });

  /** Sob classificação importada, o arredondamento é ausente — `null`, não zero. */
  it('projeta classificação importada sem arredondamento como campo vazio', () => {
    const importada = {
      ...CLASSIFICACAO,
      regraCalculo: { codigo: 'CLASSIFICACAO_IMPORTADA', versao: '1.0' },
      regraArredondamento: null,
      casasArredondamento: null,
      regrasEliminacao: [],
    };
    const { classificacao } = hidratarDraft(DRAFT, dtoComCronograma({ classificacao: importada }));

    expect(classificacao.regraArredondamentoCodigo).toBe('');
    expect(classificacao.casasArredondamento).toBe('');
    expect(classificacao.regrasEliminacao).toEqual([]);
  });

  it('trata processo sem classificação gravada como rascunho vazio', () => {
    const { classificacao } = hidratarDraft(DRAFT, dtoComCronograma({ classificacao: null }));

    expect(classificacao.regraCalculoCodigo).toBe('');
    expect(classificacao.resolucaoPesoAreaEnem).toBe('');
    expect(classificacao.regrasEliminacao).toEqual([]);
  });

  it('projeta o Fator de Atenuação gravado, com a declaração de que aplica', () => {
    const { fada } = hidratarDraft(DRAFT, dtoComCronograma({ fada: FADA, aplicaFada: true }));

    expect(fada).toEqual({
      aplica: true,
      regraCodigo: 'BONUS-MULTIPLICATIVO',
      regraVersao: '1.0',
      fator: '1.2',
      teto: '',
      baseLegalDoFadaId: BASE_LEGAL_ID_SNAPSHOT,
      dadoElegibilidadeCodigo: 'SOLICITA_ACRESCIMO',
    });
  });

  /** A declaração vem do servidor; sem configuração, os campos voltam vazios. */
  it('projeta a declaração de que não aplica o Fator de Atenuação, sem resíduo de configuração', () => {
    const { fada } = hidratarDraft(DRAFT, dtoComCronograma({ fada: null, aplicaFada: false }));

    expect(fada).toEqual({
      aplica: false,
      regraCodigo: '',
      regraVersao: '',
      fator: '',
      teto: '',
      baseLegalDoFadaId: '',
      dadoElegibilidadeCodigo: '',
    });
  });

  /** Ausência da configuração não é mais "sem Fator de Atenuação": sem declaração, o passo pergunta. */
  it('mantém o Fator de Atenuação por declarar quando o servidor ainda não tem a declaração', () => {
    const { fada } = hidratarDraft(DRAFT, dtoComCronograma({ fada: null, aplicaFada: null }));

    expect(fada.aplica).toBeNull();
  });

  it('projeta os critérios de desempate na ordem em que o servidor os avalia', () => {
    const { desempate } = hidratarDraft(
      DRAFT,
      dtoComCronograma({ criteriosDesempate: CRITERIOS_DESEMPATE }),
    );

    expect(desempate.map((criterio) => criterio.regraCodigo)).toEqual([
      'DESEMPATE_MAIOR_NOTA_ETAPA',
      'DESEMPATE_IDOSO',
      'DESEMPATE_MAIOR_NOTA_AREA_ENEM',
    ]);
    expect(desempate[1]).toEqual({
      regraCodigo: 'DESEMPATE_IDOSO',
      regraVersao: '1.0',
      etapaRef: '',
      idadeMinima: '60',
      dado: '',
      operador: '',
      valor: '',
      areas: [],
    });
  });

  it('projeta as áreas do critério por área do ENEM na ordem gravada', () => {
    const { desempate } = hidratarDraft(
      DRAFT,
      dtoComCronograma({ criteriosDesempate: CRITERIOS_DESEMPATE }),
    );

    expect(desempate[2].areas).toEqual(['MATEMATICA', 'REDACAO']);
  });

  it('guarda no store os critérios lidos como os gravados, contra os quais a classificação é conferida', () => {
    const store = TestBed.runInInjectionContext(() => new ProcessoSeletivoStore());

    store.hidratar(dtoComCronograma({ criteriosDesempate: CRITERIOS_DESEMPATE }));

    expect(store.classificacao.criteriosDesempateGravados()).toEqual(store.draft().desempate);
    expect(store.classificacao.criteriosDesempateGravados()?.[2].areas).toEqual([
      'MATEMATICA',
      'REDACAO',
    ]);
  });

  it('a hidratação de outro processo muda a versão da classificação lida, mesmo com a mesma classificação', () => {
    const store = TestBed.runInInjectionContext(() => new ProcessoSeletivoStore());
    store.hidratar(dtoComCronograma({ id: 'processo-1' }));
    const antes = store.classificacao.versaoLida();

    store.hidratar(dtoComCronograma({ id: 'processo-2' }));

    expect(store.classificacao.versaoLida()).toBe(antes + 1);
  });

  it('a releitura do processo repõe os critérios gravados que uma gravação inconclusiva deixou desconhecidos', () => {
    const store = TestBed.runInInjectionContext(() => new ProcessoSeletivoStore());
    store.classificacao.criteriosDesempateGravados.set(null);

    store.registrarGravadoLido(dtoComCronograma({ criteriosDesempate: CRITERIOS_DESEMPATE }));

    // Na ordem em que o servidor os avalia, como a hidratação os projeta.
    expect(
      store.classificacao.criteriosDesempateGravados()?.map((criterio) => criterio.regraCodigo),
    ).toEqual(
      [...CRITERIOS_DESEMPATE]
        .sort((a, b) => a.ordem - b.ordem)
        .map((criterio) => criterio.regra.codigo),
    );
  });

  it('trata processo sem critério de desempate declarado', () => {
    const { desempate } = hidratarDraft(DRAFT, dtoComCronograma({ criteriosDesempate: [] }));

    expect(desempate).toEqual([]);
  });
});
