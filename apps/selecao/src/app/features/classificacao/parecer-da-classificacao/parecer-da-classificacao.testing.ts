import { provideHttpClient, withInterceptors, type HttpRequest } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  SELECAO_BASE_PATH,
  type InscricaoComParecerDto,
  type MotivoDoParecerDto,
  type ParecerRelidoDto,
  type SituacaoDosPareceresDto,
} from '@uniplus/shared-data/selecao';
import { BehaviorSubject } from 'rxjs';
import { expect, vi } from 'vitest';
import { SEM_CAPACIDADES, type CapacidadesNaBanca } from '../../../acesso/capacidades-na-banca';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { ParecerDaClassificacaoPage } from './parecer-da-classificacao.page';

export const URL_DOS_PARECERES =
  '/api/selecao/processos-seletivos/processo/fases/fase/bancas/banca/pareceres-da-classificacao';
export const URL_DA_SITUACAO = `${URL_DOS_PARECERES}/situacao`;

export const CAPACIDADES_DA_BANCA: CapacidadesNaBanca = {
  ...SEM_CAPACIDADES,
  emitirParecerDaClassificacao: true,
  bancasDaClassificacao: [{ faseId: 'fase', bancaId: 'banca', nome: 'Banca avaliadora' }],
};

function motivo(motivoId: string, codigo: 'FAVORAVEL' | 'DESFAVORAVEL'): MotivoDoParecerDto {
  const descricao = codigo === 'FAVORAVEL' ? 'Cálculo confere' : 'Eliminação confere';
  const rotulo = codigo === 'FAVORAVEL' ? 'favorável' : 'desfavorável';
  return { motivoId, codigo, descricao, sentido: { codigo, rotulo } };
}

const SITUACAO: SituacaoDosPareceresDto = {
  produtoId: 'preliminar',
  nome: 'Resultado preliminar',
  situacao: { codigo: 'CALCULADA', rotulo: 'Classificação calculada' },
  calculo: { id: 'calculo-1', numeroDoCalculo: 1, calculadoEm: '2026-12-23T12:00:00Z' },
  resultadoPublicado: false,
  aceitaParecer: true,
  motivoDeNaoAceitar: null,
  aceitaApontamento: false,
  motivoDeNaoAceitarApontamento: null,
  totais: { inscricoes: 3, comParecerQueVale: 0, semParecer: 3, parecerDeixouDeValer: 0 },
  gruposDeCausas: [],
  motivos: [motivo('favoravel', 'FAVORAVEL'), motivo('desfavoravel', 'DESFAVORAVEL')],
};

export function situacaoDe(
  parcial: Partial<SituacaoDosPareceresDto> = {},
): SituacaoDosPareceresDto {
  return { ...SITUACAO, ...parcial };
}

function cursoDeFisica(eliminada: boolean): InscricaoComParecerDto['cursos'][number] {
  return {
    ofertaCursoOrigemId: 'fisica',
    opcao: 1,
    nome: 'Física',
    eliminada,
    posicao: null,
    notaFinal: null,
    notaSemAcrescimo: null,
    acrescimoAplicado: null,
    empateSemCriterio: null,
    causas: [],
  };
}

export function inscricaoFavoravel(id: string): InscricaoComParecerDto {
  return {
    inscricaoId: id,
    numeroInscricao: `2027-${id}`,
    sentido: { codigo: 'FAVORAVEL', rotulo: 'favorável' },
    grupoDeCausas: null,
    causas: [],
    cursos: [cursoDeFisica(false)],
    parecer: null,
  };
}

/** Só quem tem sentido desfavorável traz causas, na ordem em que a API manda exibir. */
export function inscricaoDesfavoravel(id: string, grupo = 'falta'): InscricaoComParecerDto {
  return {
    ...inscricaoFavoravel(id),
    sentido: { codigo: 'DESFAVORAVEL', rotulo: 'desfavorável' },
    grupoDeCausas: grupo,
    causas: [
      { codigo: 'REDACAO', rotulo: 'Redação', descricao: `Redação abaixo do mínimo (${grupo})` },
      { codigo: 'AREA', rotulo: 'Área', descricao: 'Nota zero em uma área' },
    ],
    cursos: [cursoDeFisica(true)],
  };
}

const CALCULO_REFEITO = {
  codigo: 'CALCULO_REFEITO',
  rotulo: 'A classificação foi calculada de novo depois do parecer',
} as const;
const VALIDADE_DO_PARECER = {
  VALE: {
    situacao: { codigo: 'VALE', rotulo: 'Vale para este cálculo' },
    motivoDeNaoValer: null,
  },
  DEIXOU_DE_VALER: {
    situacao: { codigo: 'DEIXOU_DE_VALER', rotulo: 'Deixou de valer' },
    motivoDeNaoValer: CALCULO_REFEITO,
  },
} as const;

/** A mesma inscrição com um parecer já dado, que ainda vale ou deixou de valer com o cálculo refeito. */
export function comParecer(
  inscricao: InscricaoComParecerDto,
  validade: keyof typeof VALIDADE_DO_PARECER,
): InscricaoComParecerDto {
  const parecer = {
    ...VALIDADE_DO_PARECER[validade],
    id: `parecer-${inscricao.inscricaoId}`,
    motivo: motivo('favoravel', 'FAVORAVEL'),
    itensDescumpridos: [],
    temTextoComplementar: false,
    decididoEm: '2026-12-23T12:00:00Z',
    decididoPorNome: null,
  };
  return { ...inscricao, parecer };
}

const CLASSIFICACAO_NO_CURSO = {
  posicao: 12,
  notaFinal: 740.5,
  notaSemAcrescimo: 700.25,
  acrescimoAplicado: true,
  desempate: {
    codigo: 'DESEMPATE_MAIOR_NOTA_AREA_ENEM',
    rotulo: 'Maior nota em área',
    area: { codigo: 'REDACAO', rotulo: 'Redação' },
  },
  empateSemCriterio: 3,
} as const;

/** Um curso em que a pessoa não foi eliminada, com tudo o que a banca confere. */
export function cursoClassificado(
  parcial: Partial<InscricaoComParecerDto['cursos'][number]> = {},
): InscricaoComParecerDto['cursos'][number] {
  return { ...cursoDeFisica(false), ...CLASSIFICACAO_NO_CURSO, ...parcial };
}

/** A inscrição 001 como a consulta de uma inscrição a devolve. */
export function parecerRelido(
  parecer: Partial<NonNullable<ParecerRelidoDto['parecer']>> = {},
  textoComplementar?: string,
): ParecerRelidoDto {
  const inscricao = comParecer(inscricaoFavoravel('001'), 'VALE');
  const dado = inscricao.parecer as NonNullable<ParecerRelidoDto['parecer']>;
  return { ...inscricao, parecer: { ...dado, ...parecer }, textoComplementar };
}

/** A releitura cancela o pedido anterior, que o controlador de testes também guarda. */
export function pedidoVivoDaLista({ http }: TelaDeTeste) {
  const pedidos = http.match((req) => req.method === 'GET' && req.url === URL_DOS_PARECERES);
  const vivos = pedidos.filter((pedido) => !pedido.cancelled);
  expect(vivos).toHaveLength(1);
  return vivos[0];
}

export function pedidoDaLeitura({ http }: TelaDeTeste, inscricaoId = '001') {
  const url = `${URL_DOS_PARECERES}/${inscricaoId}`;
  return http.expectOne((req) => req.method === 'GET' && req.url === url);
}

export function leitura({ fixture }: TelaDeTeste): HTMLElement | null {
  return fixture.nativeElement.querySelector('sel-leitura-do-parecer-dialog');
}

export function textoDaLeitura(tela: TelaDeTeste): string {
  return leitura(tela)?.textContent?.replace(/\s+/g, ' ') ?? '';
}

/** A linha tem parecer ou não; o botão dos dois leva ao mesmo diálogo de leitura. */
function botaoDaInscricao(tela: TelaDeTeste, numero: string): HTMLButtonElement {
  const fim = `da inscrição ${numero}`;
  const botoes: NodeListOf<HTMLButtonElement> = tela.fixture.nativeElement.querySelectorAll(
    'button[aria-label^="Ver os dados"]',
  );
  const acao = Array.from(botoes).find((botao) => botao.getAttribute('aria-label')?.endsWith(fim));
  if (!acao) throw new Error(`Botão não encontrado: ${fim}`);
  return acao;
}

export async function lerParecer(
  tela: TelaDeTeste,
  numero = '2027-001',
): Promise<HTMLButtonElement> {
  const acao = botaoDaInscricao(tela, numero);
  acao.focus();
  acao.click();
  await atualizar(tela);
  return acao;
}

export async function fecharLeitura(tela: TelaDeTeste): Promise<void> {
  const fechar = leitura(tela)?.querySelector('button[aria-label="Fechar"]');
  (fechar as HTMLButtonElement).click();
  await atualizar(tela);
}

export interface TelaDeTeste {
  readonly fixture: ComponentFixture<ParecerDaClassificacaoPage>;
  readonly http: HttpTestingController;
}

/** A conta da sessão simulada; trocá-la é o que acontece quando outra pessoa entra na mesma aba. */
export const pessoaDaSessao = signal('conta-1');

function dublesDaTela(capacidades: CapacidadesNaBanca) {
  const parametros = convertToParamMap({ id: 'processo', faseId: 'fase', bancaId: 'banca' });
  const ler = vi.fn().mockResolvedValue({ estado: 'lida', capacidades });
  return [
    { provide: ActivatedRoute, useValue: { paramMap: new BehaviorSubject(parametros) } },
    { provide: SELECAO_BASE_PATH, useValue: '' },
    { provide: CapacidadesNaBancaDoProcesso, useValue: { ler, pessoaDaSessao } },
    { provide: NotificationService, useValue: { success: vi.fn(), warning: vi.fn() } },
  ];
}

export function configurarTela(capacidades: CapacidadesNaBanca = CAPACIDADES_DA_BANCA): void {
  pessoaDaSessao.set('conta-1');
  TestBed.configureTestingModule({
    imports: [ParecerDaClassificacaoPage],
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      ...dublesDaTela(capacidades),
    ],
  });
}

/** O envio em conjunto encadeia várias esperas: só uma volta da fila de tarefas esgota todas. */
export async function atualizar({ fixture }: TelaDeTeste): Promise<void> {
  await new Promise((resolver) => setTimeout(resolver));
  TestBed.tick();
  fixture.detectChanges();
}

export async function abrirTela(): Promise<TelaDeTeste> {
  const fixture = TestBed.createComponent(ParecerDaClassificacaoPage);
  const tela = { fixture, http: TestBed.inject(HttpTestingController) };
  fixture.detectChanges();
  await atualizar(tela);
  return tela;
}

export function pedidoDaLista({ http }: TelaDeTeste) {
  return http.expectOne((req) => req.method === 'GET' && req.url === URL_DOS_PARECERES);
}

export async function responderSituacao(
  tela: TelaDeTeste,
  resultados: readonly SituacaoDosPareceresDto[] = [situacaoDe()],
): Promise<void> {
  // A releitura cancela a leitura em curso, e o controlador de testes guarda também a cancelada.
  const vivos = tela.http.match(URL_DA_SITUACAO).filter((pedido) => !pedido.cancelled);
  expect(vivos).toHaveLength(1);
  vivos[0].flush([...resultados]);
  await atualizar(tela);
}

export async function responderLista(
  tela: TelaDeTeste,
  itens: readonly InscricaoComParecerDto[],
): Promise<void> {
  pedidoDaLista(tela).flush([...itens], { headers: { 'X-Total-Count': String(itens.length) } });
  await atualizar(tela);
}

export async function carregar(
  itens: readonly InscricaoComParecerDto[],
  resultado: SituacaoDosPareceresDto = situacaoDe(),
): Promise<TelaDeTeste> {
  const tela = await abrirTela();
  await responderSituacao(tela, [resultado]);
  await responderLista(tela, itens);
  return tela;
}

export function texto({ fixture }: TelaDeTeste): string {
  return (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
}

export function botao({ fixture }: TelaDeTeste, rotulo: string): HTMLButtonElement {
  const botoes: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
  const achado = botoes.find((item) => item.textContent?.includes(rotulo));
  if (!achado) throw new Error(`Botão não encontrado: ${rotulo}`);
  return achado;
}

export function dialogo({ fixture }: TelaDeTeste): HTMLElement {
  return fixture.nativeElement.querySelector('sel-parecer-em-conjunto-dialog');
}

export async function clicar(tela: TelaDeTeste, rotulo: string): Promise<void> {
  botao(tela, rotulo).click();
  await atualizar(tela);
}

export async function escolherMotivo(tela: TelaDeTeste, motivoId: string): Promise<void> {
  const select = dialogo(tela).querySelector('select') as HTMLSelectElement;
  select.value = motivoId;
  select.dispatchEvent(new Event('change'));
  await atualizar(tela);
}

export async function preencherComplemento(
  tela: TelaDeTeste,
  item: string,
  complemento: string,
): Promise<void> {
  const campo = dialogo(tela).querySelector('ui-campo-de-etiquetas input') as HTMLInputElement;
  campo.value = item;
  campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  const area = dialogo(tela).querySelector('textarea') as HTMLTextAreaElement;
  area.value = complemento;
  area.dispatchEvent(new Event('input'));
  await atualizar(tela);
}

export async function confirmar(tela: TelaDeTeste): Promise<void> {
  (dialogo(tela).querySelector('button.btn--primary') as HTMLButtonElement).click();
  await atualizar(tela);
}

export function pedidoDeParecer({ http }: TelaDeTeste) {
  return http.expectOne((req) => req.method === 'POST' && req.url === URL_DOS_PARECERES);
}

export function chaveDe(pedido: HttpRequest<unknown>): string | null {
  return pedido.headers.get('Idempotency-Key');
}

/** Responde como a API recusa: corpo de problema com o código e, se houver, os campos apontados. */
export function recusar(
  pedido: TestRequest,
  status: number,
  code: string,
  errors?: readonly { code: string; field?: string; message: string }[],
): void {
  const problema = { type: 'about:blank', title: 'Recusado', detail: 'Recusado pela API' };
  pedido.flush(
    { ...problema, status, code, traceId: '0'.repeat(32), errors },
    { status, statusText: 'Recusado', headers: { 'Content-Type': 'application/problem+json' } },
  );
}
