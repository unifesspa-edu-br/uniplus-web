import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, type HttpTestingController } from '@angular/common/http/testing';
import { Component, input, type EnvironmentProviders, type Provider } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { signal } from '@angular/core';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { envioAoInep } from './envios-ao-inep.testing';
import type { CapacidadesNaBanca } from '../../../acesso/capacidades-na-banca';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { FimDaImportacaoComponent } from './fim-da-importacao/fim-da-importacao.component';
import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  SELECAO_BASE_PATH,
  SituacaoDoProcessoSeletivoCodigo,
  SituacaoDaConsultaAoInepDto,
  type EdicaoDoEnemDto,
  type LeiauteDoInepDto,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';

/** Apoio dos testes da tela de notas do ENEM: rotas simuladas e respostas no formato da API. */
export const BASE = 'http://localhost:5000';
export const PROCESSO_ID = '01960000-0000-7000-0000-0000000005bb';
export const ETAPA_ID = '01960000-0000-7000-0000-0000000005cc';
export const ROTA_PROCESSO = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
export const ROTA_SNAPSHOT = `${ROTA_PROCESSO}/snapshot-vigente`;
export const ROTA_EDICOES = `${ROTA_PROCESSO}/etapas/${ETAPA_ID}/edicoes-do-enem`;
export const ROTA_EDICAO = `${ROTA_PROCESSO}/etapas/${ETAPA_ID}/edicoes-do-enem/2025`;
export const ROTA_LEIAUTES = `${BASE}/api/selecao/leiautes-de-arquivo-do-inep`;

/** Tudo o que a banca pode conceder; cada teste troca por menos, para ver o que some da tela. */
export const TODAS_AS_CAPACIDADES: CapacidadesNaBanca = {
  gerarEnvioAoInep: true,
  importarRetornoDoInep: true,
  consultarRetornoDoInep: true,
  consultarEnviosDoInep: true,
  resolverConflitoDoInep: false,
  decidirHomologacao: false,
  bancasDeHomologacao: [],
  bancasDeAvaliacao: [],
  emitirParecerDaClassificacao: false,
  bancasDaClassificacao: [],
  bancasDeRecurso: [],
  bancasComSessoes: [],
};
export const capacidadesDaTela = signal<CapacidadesNaBanca>(TODAS_AS_CAPACIDADES);

const CAPACIDADES_DA_TELA: Provider = {
  provide: CapacidadesNaBancaDoProcesso,
  useValue: { capacidadesDe: () => ({ estado: 'lida', capacidades: capacidadesDaTela() }) },
};

@Component({ selector: 'sel-fim-da-importacao', template: '' })
class SemOFimDaImportacao {
  readonly etapa = input.required<unknown>();
}

/**
 * A seção do fim da importação tem os próprios testes: aqui ela sai da tela, para não somar uma
 * consulta a cada teste dos envios e das importações.
 */
export function providersDaTela(): (Provider | EnvironmentProviders)[] {
  TestBed.overrideComponent(NotasDoEnemPage, {
    remove: { imports: [FimDaImportacaoComponent] },
    add: { imports: [SemOFimDaImportacao] },
  });
  return providersDaTelaCompleta();
}

export function providersDaTelaCompleta(): (Provider | EnvironmentProviders)[] {
  return [
    provideHttpClient(withInterceptors([apiResultInterceptor])),
    provideHttpClientTesting(),
    provideRouter([]),
    { provide: PermissoesService, useValue: { estado: () => 'carregada', temAlguma: () => true } },
    CAPACIDADES_DA_TELA,
    { provide: SELECAO_BASE_PATH, useValue: BASE },
    {
      provide: ActivatedRoute,
      useValue: { paramMap: of(convertToParamMap({ id: PROCESSO_ID })) },
    },
  ];
}

/** O processo como a configuração administrativa o mostra; etapas e edições vêm da versão publicada. */
export function processo(
  sobrescritas: {
    status?: SituacaoDoProcessoSeletivoCodigo;
    identificadorLegivel?: string | null;
  } = {},
): ProcessoSeletivoDto {
  const { status = SituacaoDoProcessoSeletivoCodigo.PUBLICADO, identificadorLegivel = null } =
    sobrescritas;
  return {
    id: PROCESSO_ID,
    nome: 'Medicina 2027',
    situacao: { codigo: status, rotulo: status },
    identificadorLegivel,
  } as unknown as ProcessoSeletivoDto;
}

type ConfiguracaoPublicada = { configuracao: ReturnType<typeof configuracaoPublicada> };

/** O snapshot vigente: a configuração congelada na publicação, que é a que a API usa. */
export function snapshotVigente(
  sobrescritas: { etapaDoEnem?: boolean } = {},
): ConfiguracaoPublicada {
  const { etapaDoEnem = true } = sobrescritas;
  return {
    configuracao: configuracaoPublicada(etapaDoEnem),
  };
}

function configuracaoPublicada(etapaDoEnem: boolean) {
  return {
    etapas: [
      { id: 'outra', nome: 'Prova objetiva', tipoEtapa: { notaDeOrigemNoEnem: false } },
      ...(etapaDoEnem
        ? [{ id: ETAPA_ID, nome: 'Nota do ENEM', tipoEtapa: { notaDeOrigemNoEnem: true } }]
        : []),
    ],
  };
}

const DADOS_DA_EDICAO = {
  totalDeInscricoes: 0,
  encerramentoDasInscricoes: null,
  situacao: SituacaoDaConsultaAoInepDto.POR_FAZER,
  ultimoEnvio: null,
  partesRecebidas: 0,
  totalDeOcorrencias: 0,
  conflitosPendentes: 0,
};

export function edicaoDoEnem(
  edicao: string,
  sobrescritas: Partial<EdicaoDoEnemDto> = {},
): EdicaoDoEnemDto {
  return { edicao, ...DADOS_DA_EDICAO, ...sobrescritas };
}

type RespostaDasEdicoes = { edicoes?: readonly string[]; falha?: boolean };

const TIPOS_DE_LEIAUTE = {
  ENVIO: { codigo: 'ENVIO' as LeiauteDoInepDto['tipo']['codigo'], rotulo: 'Envio' },
  RETORNO: { codigo: 'RETORNO' as LeiauteDoInepDto['tipo']['codigo'], rotulo: 'Retorno' },
};

const PADRAO_DO_LEIAUTE = {
  primeiraEdicaoAtendida: 1998,
  ultimaEdicaoAtendida: null,
  hash: 'h'.repeat(64),
  quantidadeDeCampos: 20,
};

export function leiaute(
  codigo: string,
  tipo: 'ENVIO' | 'RETORNO',
  sobrescritas: Partial<LeiauteDoInepDto> = {},
): LeiauteDoInepDto {
  return {
    codigo,
    versao: 'v1',
    tipo: TIPOS_DE_LEIAUTE[tipo],
    descricao: `Leiaute ${codigo}`,
    ...PADRAO_DO_LEIAUTE,
    ...sobrescritas,
  };
}

export const LEIAUTES_DE_ENVIO = [leiaute('ENVIO_CPF', 'ENVIO')];
export const LEIAUTES_DE_RETORNO = [
  leiaute('RETORNO_20', 'RETORNO', { descricao: 'Retorno do INEP com 20 campos' }),
  leiaute('RETORNO_21', 'RETORNO', { descricao: 'Retorno do INEP com 21 campos' }),
];

/** Cede o event loop para a cadeia de `await` da página avançar até a próxima requisição. */
export function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Responde a leitura inicial da página: o processo, o snapshot vigente (que só se lê com o processo
 * publicado; `null` é a ausência dele, um 422) e os dois catálogos de leiautes.
 */
export async function responderALeituraInicial(
  controller: HttpTestingController,
  processoLido: ProcessoSeletivoDto,
  leiautes: { envio?: readonly LeiauteDoInepDto[]; retorno?: readonly LeiauteDoInepDto[] } = {},
  ...opcoes: [publicada?: ConfiguracaoPublicada | null, resposta?: RespostaDasEdicoes]
): Promise<void> {
  const [publicada = snapshotVigente(), resposta = {}] = opcoes;
  controller.expectOne(ROTA_PROCESSO).flush(processoLido);
  if (processoLido.situacao.codigo !== SituacaoDoProcessoSeletivoCodigo.RASCUNHO)
    await responderSnapshot(controller, publicada);
  await responderEdicoes(controller, processoLido, publicada, resposta);
  responderLeiautes(controller, 'ENVIO', leiautes.envio ?? LEIAUTES_DE_ENVIO);
  responderLeiautes(controller, 'RETORNO', leiautes.retorno ?? LEIAUTES_DE_RETORNO);
}

async function responderEdicoes(
  controller: HttpTestingController,
  processoLido: ProcessoSeletivoDto,
  publicada: ConfiguracaoPublicada | null,
  resposta: RespostaDasEdicoes,
): Promise<void> {
  await tick();
  if (!podeLerEdicoes(processoLido, publicada)) {
    controller.expectNone(ROTA_EDICOES);
    return;
  }
  const pedido = controller.expectOne(ROTA_EDICOES);
  if (resposta.falha) pedido.flush(null, { status: 500, statusText: 'Internal Server Error' });
  else pedido.flush((resposta.edicoes ?? ['2024', '2025']).map((edicao) => edicaoDoEnem(edicao)));
}

function podeLerEdicoes(
  processoLido: ProcessoSeletivoDto,
  publicada: ConfiguracaoPublicada | null,
): boolean {
  const etapa = publicada?.configuracao.etapas?.some((item) => item.tipoEtapa.notaDeOrigemNoEnem);
  return (
    processoLido.situacao.codigo !== SituacaoDoProcessoSeletivoCodigo.RASCUNHO &&
    Boolean(etapa) &&
    capacidadesDaTela().consultarEnviosDoInep
  );
}

function responderLeiautes(
  controller: HttpTestingController,
  tipo: 'ENVIO' | 'RETORNO',
  leiautes: readonly LeiauteDoInepDto[],
): void {
  controller
    .expectOne((r) => r.url === ROTA_LEIAUTES && r.params.get('tipo') === tipo)
    .flush(leiautes);
}

const VERSAO_VIGENTE_AUSENTE = {
  type: 'about:blank',
  title: 'Sem versão publicada',
  status: 422,
  code: 'uniplus.selecao.snapshot.vigente_ausente',
  traceId: '',
};

async function responderSnapshot(
  controller: HttpTestingController,
  publicada: ConfiguracaoPublicada | null,
): Promise<void> {
  await tick();
  const requisicao = controller.expectOne(ROTA_SNAPSHOT);
  if (publicada === null)
    requisicao.flush(VERSAO_VIGENTE_AUSENTE, {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: { 'Content-Type': 'application/problem+json' },
    });
  else requisicao.flush(publicada);
}

/** A tela aberta, com a leitura inicial respondida e a edição escolhida, quando pedida. */
export interface TelaAberta {
  readonly fixture: ComponentFixture<NotasDoEnemPage>;
  readonly host: HTMLElement;
}

export async function abrirTela(
  controller: HttpTestingController,
  processoLido: ProcessoSeletivoDto = processo(),
  leiautes: { envio?: readonly LeiauteDoInepDto[]; retorno?: readonly LeiauteDoInepDto[] } = {},
  ...opcoes: [publicada?: ConfiguracaoPublicada | null, resposta?: RespostaDasEdicoes]
): Promise<TelaAberta> {
  const fixture = TestBed.createComponent(NotasDoEnemPage);
  fixture.detectChanges();
  await responderALeituraInicial(controller, processoLido, leiautes, ...opcoes);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, host: fixture.nativeElement as HTMLElement };
}

/** Cada card tem a própria edição e lê só o histórico dela: envios no envio, lotes na importação. */
export type Card = 'envio' | 'retorno';

const ROTA_DO_HISTORICO: Record<Card, string> = {
  envio: 'envios-ao-inep',
  retorno: 'lotes-de-notas',
};

/**
 * Escolhe (ou troca) a edição no select do card e responde o histórico dela, vazio por padrão. A
 * importação lê também os envios da edição, e por padrão há um envio de uma parte só.
 */
export async function escolherEdicao(
  controller: HttpTestingController,
  { fixture, host }: TelaAberta,
  card: Card,
  ...opcoes: [edicao?: string, historico?: readonly object[], enviosDoRetorno?: readonly object[]]
): Promise<void> {
  const [edicao = '2025', historico = [], enviosDoRetorno = [envioAoInep()]] = opcoes;
  selecionarEdicao(host, card, edicao);
  const rota = ROTA_EDICAO.replace(/\/2025$/, `/${edicao}`);
  controller.expectOne(`${rota}/${ROTA_DO_HISTORICO[card]}`).flush(historico);
  responderEnviosDoRetorno(controller, card, rota, enviosDoRetorno);
  fixture.detectChanges();
  if (card === 'retorno') await responderInscricoes(controller, rota);
  await aguardarATela(fixture);
}

export function atenderConflitos(controller: HttpTestingController): void {
  controller
    .match((pedido) => pedido.url.endsWith('/conflitos'))
    .forEach((pedido) => pedido.flush([]));
}

async function aguardarATela(fixture: ComponentFixture<NotasDoEnemPage>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

function responderEnviosDoRetorno(
  controller: HttpTestingController,
  card: Card,
  rota: string,
  envios: readonly object[],
): void {
  if (card === 'retorno') {
    controller.expectOne(`${rota}/envios-ao-inep`).flush(envios);
    atenderConflitos(controller);
  }
}

async function responderInscricoes(controller: HttpTestingController, rota: string): Promise<void> {
  await tick();
  controller.expectOne((r) => r.url === `${rota}/inscricoes-ainda-sem-linha`).flush([]);
}

export function selecionarEdicao(host: HTMLElement, card: Card, edicao: string): void {
  const select = host.querySelector<HTMLSelectElement>(`#notas-edicao-${card}`);
  if (select === null) throw new Error('O seletor de edição não foi renderizado.');
  select.value = edicao;
  select.dispatchEvent(new Event('change'));
}

export function trocarEdicao(
  controller: HttpTestingController,
  tela: TelaAberta,
  card: Card,
  edicao: string,
): Promise<void> {
  return escolherEdicao(controller, tela, card, edicao);
}
