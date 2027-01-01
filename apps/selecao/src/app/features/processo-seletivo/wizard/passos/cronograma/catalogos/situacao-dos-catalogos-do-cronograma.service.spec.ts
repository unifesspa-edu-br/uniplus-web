import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CategoriasDocumentoApi,
  TiposDeFaseApi,
  DadosCandidatoApi,
  PrecedenciasFaseApi,
  TiposBancaApi,
  TiposDeDecisaoApi,
  TiposDocumentoApi,
  TiposEtapaApi,
  TermosConsentimentoApi,
  VocabulariosDeConfiguracaoApi,
} from '@uniplus/shared-data/configuracao';
import { UnidadesApi } from '@uniplus/shared-data/organizacao';
import { TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import {
  MotivosDeDecisaoApi,
  OpcoesDoRecursoApi,
  ProcessosSeletivosApi,
  RegrasCatalogoApi,
  SubclassificacaoDaAnaliseDocumentalCodigo,
  VocabulariosDaComprovacaoApi,
} from '@uniplus/shared-data/selecao';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { RESPOSTA_DO_VOCABULARIO } from '../../../shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { DadosDoDesempate } from '../../desempate/dados-do-desempate.service';
import { CatalogosDoFormulario } from '../../formulario/servicos/catalogos-do-formulario.service';

import { CatalogoDosFormatosPermitidos } from './catalogo-dos-formatos-permitidos.service';
import { CATALOGOS_DO_CRONOGRAMA } from './catalogos-do-cronograma';
import { falhaDoServidor, pagina } from './catalogos.testing';
import { SituacaoDosCatalogosDoCronograma } from './situacao-dos-catalogos-do-cronograma.service';

const FUNDAMENTO = {
  codigo: 'CARENCIA_SOCIOECONOMICA',
  nome: 'Baixa renda',
  descricao: 'Baixa renda',
};
const ANALISE = SubclassificacaoDaAnaliseDocumentalCodigo.SEM_ENVIO;

interface Falhas {
  readonly opcoesDoRecurso?: boolean;
  readonly emConsulta?: boolean;
  readonly dados?: boolean;
  readonly bancas?: boolean;
  readonly subclassificacoes?: boolean;
  readonly unidades?: boolean;
  readonly motivos?: boolean;
  readonly tiposDeDecisao?: 'falha' | 'pendente';
  readonly consequencias?: boolean;
}

interface Buscas {
  readonly fases: () => void;
  readonly unidades: () => void;
  readonly motivos: () => void;
  readonly dados?: () => void;
  readonly bancas?: () => void;
  readonly fundamentos?: () => void;
  readonly analise?: () => void;
  readonly opcoesDoRecurso?: () => void;
  readonly tiposDeDecisao?: () => void;
  readonly consequencias?: () => void;
}

function buscasBase() {
  return {
    fases: vi.fn(),
    unidades: vi.fn(),
    motivos: vi.fn(),
    dados: vi.fn(),
    fundamentos: vi.fn(),
    analise: vi.fn(),
  };
}

function catalogosComConsequencias(falhas: Falhas, buscas?: Buscas) {
  return [
    ...CATALOGOS_DO_CRONOGRAMA,
    {
      provide: VocabulariosDaComprovacaoApi,
      useValue: {
        listarConsequenciasDeIndeferimento: () => {
          buscas?.consequencias?.();
          return falhas.consequencias ? falhaDoServidor() : pagina([]);
        },
      },
    },
  ];
}

function listaCom(busca?: () => void, falha = false) {
  return {
    listar: () => {
      busca?.();
      return falha ? falhaDoServidor() : pagina([]);
    },
  };
}

function montar(falhas: Falhas = {}, buscas?: Buscas) {
  const listarVazio = { listar: () => pagina([]) };
  const tiposDeDecisao = () => {
    buscas?.tiposDeDecisao?.();
    if (falhas.tiposDeDecisao === 'pendente') return NEVER;
    return falhas.tiposDeDecisao === 'falha' ? falhaDoServidor() : RESPOSTA_DO_VOCABULARIO;
  };
  const opcoes = () => {
    buscas?.opcoesDoRecurso?.();
    return falhas.opcoesDoRecurso ? falhaDoServidor() : pagina([]);
  };
  TestBed.configureTestingModule({
    providers: [
      ...catalogosComConsequencias(falhas, buscas),
      DadosDoDesempate,
      CatalogosDoFormulario,
      { provide: TermosConsentimentoApi, useValue: {} },
      { provide: VocabulariosDeConfiguracaoApi, useValue: {} },
      { provide: CatalogoDosFormatosPermitidos, useValue: { carregar: vi.fn() } },
      {
        provide: ProcessoSeletivoStore,
        useValue: { emConsulta: signal(falhas.emConsulta === true) },
      },
      {
        provide: OpcoesDoRecursoApi,
        useValue: {
          listarUnidadesDePrazo: opcoes,
          listarEfeitosSuspensivos: opcoes,
          listarQuemPodeRecorrer: opcoes,
          listarGuardasDaVaga: opcoes,
        },
      },
      { provide: TiposDeFaseApi, useValue: listaCom(buscas?.fases) },
      { provide: TiposDeDecisaoApi, useValue: { listar: tiposDeDecisao } },
      { provide: PrecedenciasFaseApi, useValue: listarVazio },
      { provide: TiposBancaApi, useValue: listaCom(buscas?.bancas, falhas.bancas) },
      { provide: CategoriasDocumentoApi, useValue: listarVazio },
      { provide: TiposEtapaApi, useValue: listarVazio },
      { provide: TiposDocumentoApi, useValue: listarVazio },
      { provide: TiposAtoApi, useValue: listarVazio },
      { provide: RegrasCatalogoApi, useValue: listarVazio },
      {
        provide: DadosCandidatoApi,
        useValue: {
          listar: () => {
            buscas?.dados?.();
            return falhas.dados ? falhaDoServidor() : of({ ok: true, data: [] });
          },
        },
      },
      {
        provide: MotivosDeDecisaoApi,
        useValue: {
          ...listaCom(buscas?.motivos, falhas.motivos),
          listarSubclassificacoesDaAnaliseDocumental: () => {
            buscas?.analise?.();
            return falhas.subclassificacoes
              ? falhaDoServidor()
              : pagina([{ codigo: ANALISE, rotulo: 'Falta de envio' }]);
          },
        },
      },
      {
        provide: ProcessosSeletivosApi,
        useValue: {
          listarFundamentosIsencao: () => {
            buscas?.fundamentos?.();
            return falhas.subclassificacoes ? falhaDoServidor() : pagina([FUNDAMENTO]);
          },
        },
      },
      { provide: UnidadesApi, useValue: listaCom(buscas?.unidades, falhas.unidades) },
    ],
  });
  const situacao = TestBed.inject(SituacaoDosCatalogosDoCronograma);
  situacao.carregar();
  return situacao;
}

describe('SituacaoDosCatalogosDoCronograma', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('termina de carregar sem erro quando todos os catálogos respondem', () => {
    const situacao = montar();

    expect(situacao.carregando()).toBe(false);
    expect(situacao.erro()).toBeNull();
  });

  /** Um catálogo faltando deixaria a tela oferecendo menos do que existe: ou vêm todos, ou o erro. */
  it('anuncia uma única falha quando um dos catálogos exigidos não responde', () => {
    const situacao = montar({ dados: true });

    expect(situacao.carregando()).toBe(false);
    expect(situacao.erro()).toContain('x');
  });

  /** Sem o vocabulário a tela mostraria o código no lugar do nome: ela espera, ou mostra a falha. */
  it('conta a falha dos tipos de decisão como falha dos catálogos exigidos', () => {
    const situacao = montar({ tiposDeDecisao: 'falha' });

    expect(situacao.carregando()).toBe(false);
    expect(situacao.erro()).toBe('x');
  });

  it('segue carregando enquanto os tipos de decisão não respondem', () => {
    const situacao = montar({ tiposDeDecisao: 'pendente' });

    expect(situacao.carregando()).toBe(true);
    expect(situacao.erro()).toBeNull();
  });

  /** A falta das unidades não derruba o editor: só a escolha da unidade de cada fase fica sem opções. */
  it('não conta a falha das unidades como falha dos catálogos exigidos', () => {
    const situacao = montar({ unidades: true });

    expect(situacao.erro()).toBeNull();
  });

  /** A falta dos motivos não derruba o editor: só a escolha dos motivos fica sem opções. */
  it('não conta a falha dos motivos de decisão como falha dos catálogos exigidos', () => {
    const situacao = montar({ motivos: true });

    expect(situacao.erro()).toBeNull();
    expect(situacao.leituraDosMotivos.visivel()).toBe(true);
  });

  /** Só o catálogo exigido que falhou é pedido de novo; os outros e os de aviso próprio ficam como estão. */
  it('repete só o catálogo exigido que falhou, sem repetir os que carregaram, as unidades nem os motivos', () => {
    const buscas = { ...buscasBase(), tiposDeDecisao: vi.fn() };
    const situacao = montar({ dados: true, unidades: true }, buscas);

    situacao.tentarNovamente();

    expect(buscas.dados).toHaveBeenCalledTimes(2);
    expect(buscas.fases).toHaveBeenCalledTimes(1);
    expect(buscas.tiposDeDecisao).toHaveBeenCalledTimes(1);
    expect(buscas.unidades).toHaveBeenCalledTimes(1);
    expect(buscas.motivos).toHaveBeenCalledTimes(1);
  });

  it('um catálogo exigido e as subclassificações falham: a nova tentativa pede os dois, e só os dois', () => {
    const buscas = buscasBase();
    const situacao = montar({ dados: true, subclassificacoes: true }, buscas);
    TestBed.tick();

    situacao.tentarNovamente();
    TestBed.tick();

    expect(
      [buscas.dados, buscas.fundamentos, buscas.analise].map((b) => b.mock.calls.length),
    ).toEqual([2, 2, 2]);
    expect([buscas.fases, buscas.unidades, buscas.motivos].map((b) => b.mock.calls.length)).toEqual(
      [1, 1, 1],
    );
  });

  it('as subclassificações já lidas não são pedidas de novo', () => {
    const buscas = buscasBase();
    const situacao = montar({ dados: true }, buscas);
    TestBed.tick();
    const antes = [buscas.fundamentos.mock.calls.length, buscas.analise.mock.calls.length];

    situacao.tentarNovamente();
    TestBed.tick();

    expect([buscas.fundamentos, buscas.analise].map((b) => b.mock.calls.length)).toEqual(antes);
    expect(buscas.dados).toHaveBeenCalledTimes(2);
  });

  it('falha só de bancas: a nova tentativa pede só bancas', () => {
    const buscas = {
      fases: vi.fn(),
      unidades: vi.fn(),
      motivos: vi.fn(),
      dados: vi.fn(),
      bancas: vi.fn(),
      opcoesDoRecurso: vi.fn(),
      tiposDeDecisao: vi.fn(),
      consequencias: vi.fn(),
    };
    const situacao = montar({ bancas: true }, buscas);
    const outros = [
      buscas.fases,
      buscas.unidades,
      buscas.motivos,
      buscas.dados,
      buscas.opcoesDoRecurso,
      buscas.tiposDeDecisao,
      buscas.consequencias,
    ];
    const antes = outros.map((busca) => busca.mock.calls.length);

    situacao.tentarNovamente();

    expect(buscas.bancas).toHaveBeenCalledTimes(2);
    expect(outros.map((busca) => busca.mock.calls.length)).toEqual(antes);
  });

  it('falha só de bancas: Formulário e Desempate não mudam de estado e os dados seguem lidos', () => {
    const buscas = {
      fases: vi.fn(),
      unidades: vi.fn(),
      motivos: vi.fn(),
      dados: vi.fn(),
      bancas: vi.fn(),
    };
    const situacao = montar({ bancas: true }, buscas);
    const desempate = TestBed.inject(DadosDoDesempate);
    const formulario = TestBed.inject(CatalogosDoFormulario);
    const estado = () => ({
      lido: desempate.lido(),
      falha: desempate.falha(),
      pendente: desempate.pendente(),
      escolhiveis: desempate.escolhiveis(),
      carregando: formulario.catalogoCarregando(),
      erro: formulario.catalogoErro(),
      catalogo: formulario.catalogo(),
    });
    expect(desempate.lido()).toBe(true);
    const antes = estado();

    situacao.tentarNovamente();

    expect(estado()).toEqual(antes);
    expect(desempate.lido()).toBe(true);
    expect(buscas.dados).toHaveBeenCalledTimes(1);
  });

  /** Em edição a tela oferece as opções do recurso, e sem elas ofereceria menos do que a API aceita. */
  it('conta a falha das opções do recurso como falha dos catálogos exigidos na edição', () => {
    const situacao = montar({ opcoesDoRecurso: true });

    expect(situacao.erro()).toContain('x');
  });

  /** A consulta mostra o nome que a leitura devolveu: não precisa do vocabulário nem o busca. */
  it('na consulta, não busca as opções do recurso nem conta a falha delas', () => {
    const opcoesDoRecurso = vi.fn();
    const buscas = { fases: vi.fn(), unidades: vi.fn(), motivos: vi.fn(), opcoesDoRecurso };
    const situacao = montar({ opcoesDoRecurso: true, emConsulta: true }, buscas);

    situacao.tentarNovamente();

    expect(opcoesDoRecurso).not.toHaveBeenCalled();
    expect(situacao.erro()).toBeNull();
  });

  /** A consulta mostra os nomes que a leitura devolveu: nenhum pedido ao vocabulário nem espera por ele. */
  it('na consulta, não pede os tipos de decisão nem conta a falha deles', () => {
    const tiposDeDecisao = vi.fn();
    const buscas = { fases: vi.fn(), unidades: vi.fn(), motivos: vi.fn(), tiposDeDecisao };
    const situacao = montar({ tiposDeDecisao: 'falha', emConsulta: true }, buscas);

    situacao.tentarNovamente();

    expect(tiposDeDecisao).not.toHaveBeenCalled();
    expect(situacao.erro()).toBeNull();
  });

  it('na edição, a nova tentativa pede de novo só as opções do recurso que falharam', () => {
    const opcoesDoRecurso = vi.fn();
    const buscas = { fases: vi.fn(), unidades: vi.fn(), motivos: vi.fn(), opcoesDoRecurso };
    const situacao = montar({ opcoesDoRecurso: true }, buscas);
    const antes = opcoesDoRecurso.mock.calls.length;

    situacao.tentarNovamente();

    expect(opcoesDoRecurso.mock.calls.length).toBe(antes * 2);
    expect(buscas.fases).toHaveBeenCalledTimes(1);
  });

  it('exige as consequências na edição e repete a busca', () => {
    const consequencias = vi.fn();
    const situacao = montar(
      { consequencias: true },
      { fases: vi.fn(), unidades: vi.fn(), motivos: vi.fn(), consequencias },
    );
    expect(situacao.erro()).toContain('x');
    situacao.tentarNovamente();
    expect(consequencias).toHaveBeenCalledTimes(2);
  });

  it('na consulta não busca nem exige as consequências', () => {
    const consequencias = vi.fn();
    const situacao = montar(
      { consequencias: true, emConsulta: true },
      { fases: vi.fn(), unidades: vi.fn(), motivos: vi.fn(), consequencias },
    );
    situacao.tentarNovamente();
    expect(consequencias).not.toHaveBeenCalled();
    expect(situacao.erro()).toBeNull();
  });
});
