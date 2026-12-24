import { HttpHeaders } from '@angular/common/http';
import type { Provider } from '@angular/core';
import { apiOk } from '@uniplus/shared-core/http';
import { TIPOS_DE_CAMPO_SIMULADOS } from '@uniplus/shared-testing';
import {
  BaseLegalDoFadaApi,
  CondicoesAtendimentoApi,
  TiposInstrumentoNormativoApi,
  PesosEnemApi,
  CursosApi,
  ModalidadesApi,
  OfertasCursoApi,
  RecursoAcessibilidadeApi,
  ReservaDemograficaApi,
  DadosCandidatoApi,
  VocabulariosDeConfiguracaoApi,
  ModelosFormularioApi,
  TermosConsentimentoApi,
  TipoDeficienciaApi,
  TiposDeFaseApi,
  PrecedenciasFaseApi,
  TiposBancaApi,
  TiposDocumentoApi,
  TiposEtapaApi,
  CategoriasDocumentoApi,
} from '@uniplus/shared-data/configuracao';
import { AtosApi, TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import {
  MotivosDeDecisaoApi,
  MotivosDoProcessoApi,
  OpcoesDoRecursoApi,
  RegrasCatalogoApi,
  VocabulariosDaComprovacaoApi,
  VocabulariosDoPrazoEDaValidadeApi,
} from '@uniplus/shared-data/selecao';
import { NEVER, of } from 'rxjs';
import { provideApiDosTiposDeDecisao } from './wizard/shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { provideApiDosVocabulariosDeConfiguracao } from './wizard/passos/formulario/vocabularios-de-configuracao-da-api.testing';

/** Catálogos do passo de vagas: vazios, porque esta suíte cobre a página. */
const catalogoVazioStub = {
  listar: () => of(apiOk<readonly never[]>([], 200, new HttpHeaders())),
};

/** O editor do passo do formulário pede os tipos de restrição de cada tipo de campo ao montar. */
export const tiposDeRestricaoStub: Provider = {
  provide: VocabulariosDeConfiguracaoApi,
  useValue: {
    listar: () => of(apiOk(TIPOS_DE_CAMPO_SIMULADOS, 200, new HttpHeaders())),
    listarTiposDeRestricaoValor: catalogoVazioStub.listar,
  },
};

const vocabulariosDoPrazoEDaValidadeStub = {
  listarEscolhasDoPrazoDeEmissao: catalogoVazioStub.listar,
  listarEscolhasDaValidade: catalogoVazioStub.listar,
  listarUnidadesDoPrazoDeEmissao: catalogoVazioStub.listar,
  listarTiposDaDataDeReferencia: catalogoVazioStub.listar,
  listarEfeitosNaAnaliseDoDocumento: catalogoVazioStub.listar,
};

const vocabulariosDaComprovacaoStub = {
  listarFormasDeComprovacao: catalogoVazioStub.listar,
  listarFormatosPermitidos: catalogoVazioStub.listar,
  listarCriteriosDeDistincaoDeApresentacoes: catalogoVazioStub.listar,
  listarConsequenciasDeIndeferimento: catalogoVazioStub.listar,
};

export const opcoesDoRecursoApiStub = {
  listarQuemPodeRecorrer: catalogoVazioStub.listar,
  listarUnidadesDePrazo: catalogoVazioStub.listar,
  listarEfeitosSuspensivos: catalogoVazioStub.listar,
  listarGuardasDaVaga: catalogoVazioStub.listar,
};

/** Os catálogos que cada passo do assistente carrega ao montar; vazios, o grafo de injeção fecha sem HTTP. */
export const PROVEDORES_DE_CATALOGO_VAZIO: readonly Provider[] = [
  provideApiDosTiposDeDecisao(),
  provideApiDosVocabulariosDeConfiguracao(),
  { provide: ModalidadesApi, useValue: catalogoVazioStub },
  { provide: CursosApi, useValue: catalogoVazioStub },
  { provide: OfertasCursoApi, useValue: catalogoVazioStub },
  { provide: ReservaDemograficaApi, useValue: catalogoVazioStub },
  { provide: RegrasCatalogoApi, useValue: catalogoVazioStub },
  // O passo do Fator de Atenuação carrega o catálogo de base legal ao montar, e o vocabulário que traduz o
  // tipo de instrumento da norma.
  { provide: BaseLegalDoFadaApi, useValue: catalogoVazioStub },
  { provide: TiposInstrumentoNormativoApi, useValue: catalogoVazioStub },
  // O passo da fórmula carrega o cadastro de Peso por Área, de onde sai a resolução do ENEM.
  {
    provide: PesosEnemApi,
    useValue: { ...catalogoVazioStub, listarAreas: catalogoVazioStub.listar },
  },
  // O passo do cronograma carrega os sete catálogos ao montar; estas suítes não
  // exercitam a linha do tempo.
  { provide: TiposDeFaseApi, useValue: catalogoVazioStub },
  { provide: PrecedenciasFaseApi, useValue: catalogoVazioStub },
  { provide: TiposBancaApi, useValue: catalogoVazioStub },
  { provide: CategoriasDocumentoApi, useValue: catalogoVazioStub },
  { provide: TiposEtapaApi, useValue: catalogoVazioStub },
  { provide: TiposDocumentoApi, useValue: catalogoVazioStub },
  { provide: VocabulariosDaComprovacaoApi, useValue: vocabulariosDaComprovacaoStub },
  { provide: VocabulariosDoPrazoEDaValidadeApi, useValue: vocabulariosDoPrazoEDaValidadeStub },
  { provide: TiposAtoApi, useValue: catalogoVazioStub },
  {
    provide: MotivosDeDecisaoApi,
    useValue: {
      ...catalogoVazioStub,
      listarSubclassificacoesDaAnaliseDocumental: catalogoVazioStub.listar,
    },
  },
  { provide: MotivosDoProcessoApi, useValue: catalogoVazioStub },
  { provide: OpcoesDoRecursoApi, useValue: opcoesDoRecursoApiStub },
  { provide: AtosApi, useValue: { obter: () => NEVER } },
  // O passo de atendimento carrega os três cadastros de Configuração ao
  // montar; estas suítes cobrem a retomada do processo, não as escolhas.
  { provide: CondicoesAtendimentoApi, useValue: catalogoVazioStub },
  { provide: RecursoAcessibilidadeApi, useValue: catalogoVazioStub },
  { provide: TipoDeficienciaApi, useValue: catalogoVazioStub },
  // O passo do formulário carrega o catálogo de dados do candidato ao montar.
  { provide: DadosCandidatoApi, useValue: catalogoVazioStub },
  tiposDeRestricaoStub,
  // E os termos de consentimento que ele pode exigir.
  { provide: TermosConsentimentoApi, useValue: { listarComVersoes: () => NEVER } },
  // E os modelos de que cada formulário pode partir.
  {
    provide: ModelosFormularioApi,
    useValue: { listar: catalogoVazioStub.listar, listarTodos: catalogoVazioStub.listar },
  },
];
