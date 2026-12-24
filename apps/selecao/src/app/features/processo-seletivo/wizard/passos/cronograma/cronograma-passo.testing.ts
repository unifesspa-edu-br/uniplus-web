import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { ORGANIZACAO_BASE_PATH } from '@uniplus/shared-data/organizacao';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import {
  CaraterEtapaCodigo,
  SELECAO_BASE_PATH,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach } from 'vitest';

import type {
  BancaRequeridaDaFase,
  EtapaPontuada,
  FaseDoCronograma,
  ProdutoDaFase,
} from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { NumeracaoDasRespostasRecusadas } from '../../shared/recusas/numeracao-das-respostas-recusadas';
import { RecusasDaPublicacao } from '../../shared/recusas/recusas-da-publicacao.service';
import { umaFaseDoCronograma } from '../../shared/fase-do-cronograma.testing';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { fornecerVocabulariosDaRegra } from '../../shared/deliberacao/vocabularios-da-regra.testing';
import { opcoesDoRecursoDaUrl } from '../../shared/configuracao-do-recurso/parametros-do-recurso.testing';
import { GravacaoDosCamposPressupostos } from '../../shared/campos-pressupostos.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { CatalogoDeRegras } from './catalogos/catalogo-de-regras.service';
import { CATALOGOS_DO_CRONOGRAMA } from './catalogos/catalogos-do-cronograma';
import { ConvencaoDeContagemComponent } from './convencao-de-contagem.component';
import { CronogramaPassoComponent } from './cronograma.component';
import {
  TIPOS_DE_FASE,
  ID_RESULTADO,
  PROCESSO_COM_ETAPA_GRAVADA,
  REGRAS_CONSOLIDACAO,
  REGRAS_CONTAGEM,
  ROTA_DOCUMENTOS,
  ROTA_ETAPAS,
  ROTA_PROCESSO,
  BASE,
  TIPO_ETAPA,
  TIPOS_ETAPA,
} from './cronograma.testing';
import { RecusasDaPublicacaoNoCronograma } from './servicos/recusas-da-publicacao-no-cronograma.service';
import { ConferenciaDoCronograma } from './servicos/conferencia-do-cronograma.service';
import { EdicaoDaEtapa } from './servicos/edicao-da-etapa.service';
import { ExpansaoDoCronograma } from './servicos/expansao-do-cronograma.service';
import {
  responderALeituraDosMotivos,
  SEM_PERMISSAO_PARA_OS_MOTIVOS,
} from '../fase/motivos/motivos-nos-passos.testing';
import { responderModelos } from '../fase/documentos/modelos-documento.testing';
import { FasesNoServidor } from './servicos/fases-no-servidor.service';
import { FormularioDoCronograma } from './servicos/formulario-do-cronograma.service';
import { GravacaoDasExigenciasDocumentais } from '../../shared/exigencias/gravacao-das-exigencias-documentais.service';
import { LeituraDaLinhaDoTempo } from './servicos/leitura-da-linha-do-tempo.service';
import { RecusasDoServidorNasEtapas } from './servicos/recusas-do-servidor-nas-etapas.service';
import { ReleituraDosIdentificadores } from './servicos/releitura-dos-identificadores.service';
import { UnidadesResponsaveisDasFases } from './servicos/unidades-responsaveis-das-fases.service';
import { provideTiposDeDecisaoDaApi } from '../../shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { proverVocabulariosDaDeliberacao } from '../../shared/deliberacao/regra-de-deliberacao.testing';
import { provideSubclassificacoesDosMotivos } from '../../shared/motivos/subclassificacoes-dos-motivos-da-api.testing';

export const REGRA_DE_RECURSO: RegraCatalogoDto = {
  codigo: 'PRAZO',
  versao: 'v1',
  tipo: { codigo: 'REGRA_PRAZO_RECURSO' as RegraCatalogoDto['tipo']['codigo'], rotulo: 'Prazo' },
  declaracaoDaRegra: {},
  invariantes: {},
  baseLegal: '',
  modalidadesAdmitidas: null,
  ramoDaDistribuicao: null,
  hash: 'h'.repeat(64),
};

export function comRegraDeRecurso(tela: ContextoDoCronograma): void {
  tela.elementoDaTela.injector.get(CatalogoDeRegras).regrasRecurso.set([REGRA_DE_RECURSO]);
}

const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };
const INICIO_DA_FASE = '2026-03-01T08:00:00-03:00';
const FIM_DA_FASE = '2026-03-10T18:00:00-03:00';

const PROVEDORES = [
  { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useFactory: () => signal<string | null>(null) },
  fornecerVocabulariosDaRegra(),
  ProcessoSeletivoStore,
  NumeracaoDasRespostasRecusadas,
  RecusasDaPublicacao,
  RecusasDaPublicacaoNoCronograma,
  CadastroInicial,
  GravacaoDoProcesso,
  GravacaoDosCamposPressupostos,
  SEM_PERMISSAO_PARA_OS_MOTIVOS,
  ...CATALOGOS_DO_CRONOGRAMA,
  provideHttpClient(withInterceptors([apiResultInterceptor])),
  provideHttpClientTesting(),
  { provide: SELECAO_BASE_PATH, useValue: BASE },
  { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
  provideTiposDeDecisaoDaApi(),
  provideSubclassificacoesDosMotivos(),
  proverVocabulariosDaDeliberacao(),
  { provide: ORGANIZACAO_BASE_PATH, useValue: BASE },
  { provide: PUBLICACOES_BASE_PATH, useValue: BASE },
];

type CamposDaFase = Pick<FaseDoCronograma, 'tipoFaseId' | 'codigo' | 'ordem'> &
  Partial<FaseDoCronograma>;
type CamposDaEtapa = Pick<EtapaPontuada, 'nome' | 'ordem' | 'faseCodigo'>;

/** Uma fase do rascunho sem nada declarado além do período e do que o cenário informa. */
function faseDoRascunho(campos: CamposDaFase): FaseDoCronograma {
  return umaFaseDoCronograma({ inicio: INICIO_DA_FASE, fim: FIM_DA_FASE, ...campos });
}

/** Os atributos que o processo congelou da fase; só a agregação de etapas varia nos cenários. */
function congeladosDaFase(agrupaEtapas: boolean): FaseDoCronograma['congelados'] {
  return {
    origemData: 'NO_EDITAL',
    agrupaEtapas,
    coletaInscricao: false,
    coletaSolicitacaoIsencao: false,
  };
}

const ETAPA_SEM_DECLARACAO = {
  id: null,
  chave: null,
  carater: CaraterEtapaCodigo.CLASSIFICATORIA,
  tipoEtapaOrigemId: TIPO_ETAPA,
  peso: '1',
  notaMinima: '',
  inicio: '',
  fim: '',
};

/** Uma etapa classificatória do rascunho, ainda sem identificador, sem produto nem período. */
function etapaDoRascunho(campos: CamposDaEtapa): EtapaPontuada {
  return {
    ...ETAPA_SEM_DECLARACAO,
    produtos: [],
    bancas: [],
    recursos: [],
    tiposDeDecisao: [],
    ...campos,
  };
}

/** A fase de resultado final que declara o que publica e as bancas que requer. */
function faseQuePublica(
  produtos: readonly ProdutoDaFase[],
  bancasRequeridas: readonly BancaRequeridaDaFase[],
): FaseDoCronograma {
  return faseDoRascunho({
    tipoFaseId: ID_RESULTADO,
    codigo: 'RESULTADO_FINAL',
    ordem: 1,
    produtos,
    bancasRequeridas,
  });
}

function respostaDaLeitura(requisicao: TestRequest): object {
  const { url } = requisicao.request;
  const tipo = requisicao.request.params.get('tipo');
  const opcoes = opcoesDoRecursoDaUrl(url);
  if (opcoes !== null) return [...opcoes];
  if (url.includes('tipos-de-fase')) return TIPOS_DE_FASE;
  if (url.includes('tipos-etapa')) return TIPOS_ETAPA;
  if (tipo === 'CONVENCAO_CONTAGEM_PRAZO') return REGRAS_CONTAGEM;
  if (tipo === 'REGRA_APURACAO_AVALIACAO') return REGRAS_CONSOLIDACAO;
  return [];
}

function responderOsCatalogos(controller: HttpTestingController): void {
  for (const requisicao of controller.match(() => true)) {
    requisicao.flush(respostaDaLeitura(requisicao));
  }
}

/**
 * A tela do passo Cronograma montada, e o que os cenários consultam e conduzem nela. Os campos são
 * funções de seta ou valores prontos para serem desestruturados no `beforeEach` do cenário.
 */
export class ContextoDoCronograma {
  readonly motivoAtual = TestBed.inject(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO) as WritableSignal<
    string | null
  >;
  readonly controller = TestBed.inject(HttpTestingController);
  readonly store = TestBed.inject(ProcessoSeletivoStore);
  private readonly fixture = TestBed.createComponent(CronogramaPassoComponent);
  private readonly injetor = this.fixture.debugElement.injector;
  readonly componente = this.fixture.componentInstance;
  readonly elementoDaTela = this.fixture.debugElement;
  readonly nativo = this.fixture.nativeElement as HTMLElement;
  readonly expansao = this.injetor.get(ExpansaoDoCronograma);
  readonly leitura = this.injetor.get(LeituraDaLinhaDoTempo);
  readonly edicao = this.injetor.get(EdicaoDaEtapa);
  readonly exigencias = this.injetor.get(GravacaoDasExigenciasDocumentais);
  readonly conferencia = this.injetor.get(ConferenciaDoCronograma);
  readonly recusas = this.injetor.get(RecusasDoServidorNasEtapas);
  readonly cronograma = this.injetor.get(FormularioDoCronograma);
  readonly fasesNoServidor = this.injetor.get(FasesNoServidor);
  readonly releituraDosIdentificadores = this.injetor.get(ReleituraDosIdentificadores);
  readonly unidades = this.injetor.get(UnidadesResponsaveisDasFases);
  readonly detectar = (): void => {
    this.fixture.detectChanges();
    for (const requisicao of this.controller.match((pedido) =>
      pedido.url.includes('/vocabularios/'),
    )) {
      requisicao.flush(respostaDaLeitura(requisicao));
    }
    this.fixture.detectChanges();
  };

  /** A pessoa deixou o Cronograma: a tela é desmontada, e o que é da página continua. */
  readonly sair = (): void => this.fixture.destroy();

  readonly convencao = (): ConvencaoDeContagemComponent =>
    this.elementoDaTela.query(By.directive(ConvencaoDeContagemComponent)).componentInstance;

  /** Deixa a cadeia de `await` do comando avançar antes da próxima expectativa. */
  readonly proximoPasso = (): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, 0));

  /**
   * A última gravação do passo: relê as fases para traduzir o código do tipo de fase que o
   * rascunho guarda no id que a exigência referencia, e substitui as regras documentais.
   */
  readonly gravouExigencias = async (): Promise<void> => {
    this.controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_ETAPA_GRAVADA);
    await this.proximoPasso();
    this.controller.expectOne(ROTA_DOCUMENTOS).flush(null, SEM_CONTEUDO);
    await this.proximoPasso();
  };

  /**
   * As etapas e a releitura que recolhe os identificadores que o servidor atribuiu. Vem DEPOIS
   * do cronograma: a etapa declara a fase em que acontece, e o servidor recusa etapa cuja fase
   * ainda não esteja lá.
   */
  readonly gravouEtapas = async (): Promise<void> => {
    this.controller.expectOne(ROTA_ETAPAS).flush(null, SEM_CONTEUDO);
    await this.proximoPasso();
    const etapas =
      this.store.draft().cronograma.etapas.length === 0 ? [] : PROCESSO_COM_ETAPA_GRAVADA.etapas;
    this.controller.expectOne(ROTA_PROCESSO).flush({ ...PROCESSO_COM_ETAPA_GRAVADA, etapas });
    await this.proximoPasso();
  };

  /** As ordens que o corpo do comando de cronograma declara. */
  readonly ordensDe = (corpo: unknown): number[] =>
    (corpo as { ordem: number }[]).map((fase) => fase.ordem);

  readonly comFases = (...ids: readonly string[]): void => {
    const fases = ids.map((tipoFaseId, indice) =>
      faseDoRascunho({
        tipoFaseId,
        codigo: TIPOS_DE_FASE.find((f) => f.id === tipoFaseId)?.codigo ?? '',
        ordem: indice + 1,
      }),
    );
    this.store.patchObjectSection('cronograma', { fases });
    this.detectar();
  };

  /** Uma fase da linha do tempo com o que o cenário declara dela, além do período. */
  readonly comFaseAjustada = (tipoFaseId: string, ajuste: Partial<FaseDoCronograma>): void => {
    const fase = faseDoRascunho({
      tipoFaseId,
      codigo: TIPOS_DE_FASE.find((f) => f.id === tipoFaseId)?.codigo ?? '',
      ordem: 1,
      ...ajuste,
    });
    this.store.patchObjectSection('cronograma', { fases: [fase] });
    this.detectar();
  };

  /** Uma fase única que declara o que publica, sem que este passo o edite. */
  readonly comFaseQuePublica = (
    produtos: readonly ProdutoDaFase[],
    bancasRequeridas: readonly BancaRequeridaDaFase[] = [],
  ): void => {
    const resultado = faseQuePublica(produtos, bancasRequeridas);
    this.store.patchObjectSection('cronograma', { fases: [resultado] });
    this.detectar();
  };

  /** Fases cujo processo congelou atributos diferentes dos do catálogo. */
  readonly comFasesCongeladas = (
    ...declaradas: readonly { id: string; agrupaEtapas: boolean }[]
  ): void => {
    const fases = declaradas.map((fase, indice) =>
      faseDoRascunho({
        tipoFaseId: fase.id,
        codigo: 'FASE_CONGELADA',
        ordem: indice + 1,
        congelados: congeladosDaFase(fase.agrupaEtapas),
      }),
    );
    this.store.patchObjectSection('cronograma', { fases });
    this.detectar();
  };

  /** Uma etapa por código de fase informado, na ordem em que chegam. */
  readonly comEtapasEmFases = (codigos: readonly string[]): void => {
    const etapas = codigos.map((faseCodigo, posicao) =>
      etapaDoRascunho({ nome: `Etapa ${posicao + 1}`, ordem: posicao + 1, faseCodigo }),
    );
    this.store.patchObjectSection('cronograma', { etapas });
    this.detectar();
  };

  readonly comUmaEtapa = (): void => {
    const etapa = etapaDoRascunho({ nome: 'Prova objetiva', ordem: 1, faseCodigo: '' });
    this.store.patchObjectSection('cronograma', { etapas: [etapa] });
    this.detectar();
  };

  /** Valores das `<option>` do seletor de convenção, na ordem em que aparecem. */
  readonly opcoesDaConvencao = (): string[] =>
    Array.from(
      this.nativo.querySelectorAll<HTMLOptionElement>('#cr-algoritmo-contagem option'),
    ).map((opcao) => opcao.value);
}

export async function montarCronograma(): Promise<ContextoDoCronograma> {
  await TestBed.configureTestingModule({
    imports: [CronogramaPassoComponent],
    providers: PROVEDORES,
  }).compileComponents();
  return abrirOCronograma();
}

/** Monta a tela do Cronograma de novo, no mesmo contexto de página: a pessoa voltou ao passo. */
export function abrirOCronograma(): ContextoDoCronograma {
  const contexto = new ContextoDoCronograma();
  contexto.detectar();
  responderOsCatalogos(contexto.controller);
  contexto.detectar();
  return contexto;
}

/**
 * Registra, no `describe` que a chama, a montagem da tela antes de cada caso e a conferência de
 * que nenhuma requisição ficou sem resposta depois dele. `aoMontar` recebe a tela montada.
 */
export function usarCronograma(aoMontar: (contexto: ContextoDoCronograma) => void): void {
  let atual: ContextoDoCronograma;
  beforeEach(async () => {
    atual = await montarCronograma();
    aoMontar(atual);
  });
  afterEach(() => {
    responderALeituraDosMotivos(atual.controller);
    responderModelos(atual.controller);
    atual.controller.verify();
  });
}
