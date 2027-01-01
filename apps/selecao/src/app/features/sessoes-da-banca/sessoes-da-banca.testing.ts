import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  type BancaComSessoesDto,
  type ConvocacaoSemSessaoDto,
  type ResumoDasSessoesDaBancaDto,
  type SessaoAgendadaDto,
  type FormaDaSessaoDto,
} from '@uniplus/shared-data/selecao';
import { esperarUmTurno } from '@uniplus/shared-testing';

import { SEM_CAPACIDADES } from '../../acesso/capacidades-na-banca';
import {
  CAPACIDADES_DO_TESTE,
  capacidadesDoTeste,
} from '../../acesso/capacidades-na-banca.testing';
import { SessoesDaBancaPage } from './sessoes-da-banca.page';

export const ENDERECO = '/processo-seletivo/p/fases/f/etapas/e/bancas/b/sessoes';
export const URL_DA_BANCA = '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b';

export const BANCA: BancaComSessoesDto = {
  faseId: 'f',
  etapaId: 'e',
  bancaId: 'b',
  nome: 'Banca de entrevista',
  podeAgendar: true,
  podeAbrirLinks: false,
  encerrada: false,
};

/** A banca do endereço e uma segunda, para a troca de banca. */
export const DUAS_BANCAS: readonly BancaComSessoesDto[] = [BANCA, { ...BANCA, bancaId: 'b2' }];

export const RESUMO: ResumoDasSessoesDaBancaDto = {
  chamadas: [
    {
      id: 'c1',
      numero: 1,
      formaDaSessao: { codigo: 'PRESENCIAL' as FormaDaSessaoDto['codigo'], rotulo: 'Presencial' },
      primeiroDiaPermitido: '2027-02-03',
      motivosDaFalta: [],
    },
    {
      id: 'c2',
      numero: 2,
      formaDaSessao: {
        codigo: 'VIDEOCONFERENCIA' as FormaDaSessaoDto['codigo'],
        rotulo: 'Videoconferência',
      },
      primeiroDiaPermitido: '2027-02-03',
      motivosDaFalta: [],
    },
  ],
};

const SESSAO_PRESENCIAL: SessaoAgendadaDto = {
  id: 's1',
  chamadaId: 'c1',
  versaoDaSessao: 1,
  inicio: '2027-02-03T12:00:00+00:00',
  termino: '2027-02-03T12:30:00+00:00',
  forma: { codigo: 'PRESENCIAL' as FormaDaSessaoDto['codigo'], rotulo: 'Presencial' },
  local: 'Sala 12 do bloco de teste',
  precisaRemarcar: false,
  marcadaPeloSistema: false,
  participantes: [
    { participacaoId: 'x1', convocacaoId: 'v1', numeroInscricao: '20270000123' },
    { participacaoId: 'x2', convocacaoId: 'v2', numeroInscricao: '20270000456' },
  ],
};

export function sessaoPresencial(parcial: Partial<SessaoAgendadaDto> = {}): SessaoAgendadaDto {
  return { ...SESSAO_PRESENCIAL, ...parcial };
}

const SESSAO_POR_VIDEO: SessaoAgendadaDto = {
  id: 's2',
  chamadaId: 'c2',
  versaoDaSessao: 3,
  inicio: '2027-02-04T12:00:00+00:00',
  termino: '2027-02-04T12:30:00+00:00',
  forma: { codigo: 'VIDEOCONFERENCIA' as FormaDaSessaoDto['codigo'], rotulo: 'Videoconferência' },
  linkDaEntrevistaInformado: true,
  linkDaDiscussaoInformado: false,
  precisaRemarcar: true,
  marcadaPeloSistema: false,
  participantes: [
    {
      participacaoId: 'x3',
      convocacaoId: 'v3',
      numeroInscricao: '20270000789',
      nome: 'Pessoa de Exemplo',
    },
  ],
};

export function sessaoPorVideo(parcial: Partial<SessaoAgendadaDto> = {}): SessaoAgendadaDto {
  return { ...SESSAO_POR_VIDEO, ...parcial };
}

type AcoesDaSessao = NonNullable<SessaoAgendadaDto['acoes']>;

export function acoesDaSessao(parcial: Partial<AcoesDaSessao> = {}): AcoesDaSessao {
  return {
    alterarDados: { permitida: true },
    alterarHorario: { permitida: true, exigeMotivoDaRemarcacao: false },
    incluirParticipantes: { permitida: true },
    passarParticipantes: { permitida: true },
    ...parcial,
  };
}

export const ACOES = acoesDaSessao();

export const SEM_SESSAO: readonly ConvocacaoSemSessaoDto[] = [
  { convocacaoId: 'v4', chamadaId: 'c1', numeroInscricao: '20270000111' },
  { convocacaoId: 'v5', chamadaId: 'c1', numeroInscricao: '20270000222' },
  { convocacaoId: 'v6', chamadaId: 'c2', numeroInscricao: '20270000333' },
];

export const DADOS_PARA_QUEM_MARCA = {
  curso: 'Curso de Exemplo',
  cidadeDoLocalDeOferta: 'Cidade de Exemplo',
  gmail: 'pessoa.exemplo@gmail.com',
  modalidade: { codigo: 'M1', nome: 'Modalidade de Exemplo' },
  deficiencias: [{ codigo: 'D1', nome: 'Deficiência de Exemplo' }],
};

export interface Montagem {
  readonly http: HttpTestingController;
  readonly tela: RouterTestingHarness;
}

const ROTA_DA_TELA = {
  path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/sessoes',
  component: SessoesDaBancaPage,
};

function configurarATela(bancas: readonly BancaComSessoesDto[]): void {
  capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasComSessoes: bancas });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([ROTA_DA_TELA]),
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: '' },
      CAPACIDADES_DO_TESTE,
    ],
  });
}

export async function montar(
  endereco = ENDERECO,
  bancas: readonly BancaComSessoesDto[] = [BANCA],
): Promise<Montagem> {
  configurarATela(bancas);
  const tela = await RouterTestingHarness.create();
  document.body.appendChild(tela.fixture.nativeElement);
  await tela.navigateByUrl(endereco);
  await assentar(tela);
  return { tela, http: TestBed.inject(HttpTestingController) };
}

/** Espera o que a navegação e a leitura das capacidades deixam para o turno seguinte. */
export async function assentar(tela: RouterTestingHarness): Promise<void> {
  await esperarUmTurno();
  TestBed.tick();
  tela.detectChanges();
  await esperarUmTurno();
  TestBed.tick();
  tela.detectChanges();
}

export function pedidoDaLista(http: HttpTestingController): TestRequest {
  return http.expectOne((req) => req.url === `${URL_DA_BANCA}/sessoes`);
}

export function pedidoDoResumo(http: HttpTestingController): TestRequest {
  return http.expectOne((req) => req.url === `${URL_DA_BANCA}/resumo-das-sessoes`);
}

export function pedidoDasSemSessao(http: HttpTestingController): TestRequest {
  return http.expectOne((req) => req.url === `${URL_DA_BANCA}/convocacoes-sem-sessao`);
}

/** Responde a lista de quem não tem sessão, que só quem agenda pede. */
export function responderSemSessao(
  http: HttpTestingController,
  pessoas: readonly ConvocacaoSemSessaoDto[] = SEM_SESSAO,
): void {
  http
    .match((req) => req.url === `${URL_DA_BANCA}/convocacoes-sem-sessao`)
    .forEach((pedido) => pedido.flush([...pessoas]));
}

export interface Respostas {
  readonly semSessao?: readonly ConvocacaoSemSessaoDto[];
  readonly sessoes?: readonly SessaoAgendadaDto[];
  readonly resumo?: ResumoDasSessoesDaBancaDto;
  /** O cabeçalho `Link` da lista. */
  readonly link?: string;
}

/** A releitura depois de uma gravação: as listas, sem o resumo das chamadas. */
export async function responderReleitura(
  montagem: Montagem,
  respostas: Respostas = {},
): Promise<void> {
  const { sessoes = [sessaoPresencial(), sessaoPorVideo()], link } = respostas;
  const headers: Record<string, string> = link ? { Link: link } : {};
  pedidoDaLista(montagem.http).flush([...sessoes], { headers });
  responderSemSessao(montagem.http, respostas.semSessao);
  await assentar(montagem.tela);
}

export async function responder(montagem: Montagem, respostas: Respostas = {}): Promise<void> {
  pedidoDoResumo(montagem.http).flush(respostas.resumo ?? RESUMO);
  await responderReleitura(montagem, respostas);
}

export function recusar(pedido: TestRequest, status: number, corpo: object = {}): void {
  pedido.flush(
    { status, title: 'Recusa do teste', code: 'uniplus.teste.recusa', ...corpo },
    { status, statusText: 'Recusa', headers: { 'Content-Type': 'application/problem+json' } },
  );
}

function raiz(tela: RouterTestingHarness): HTMLElement {
  return tela.fixture.nativeElement as HTMLElement;
}

export function texto(tela: RouterTestingHarness): string {
  return raiz(tela).textContent?.replace(/\s+/g, ' ') ?? '';
}

export function celulas(tela: RouterTestingHarness, coluna: string): string[] {
  const todas = raiz(tela).querySelectorAll<HTMLElement>(
    `sel-tabela-das-sessoes [data-label="${coluna}"]`,
  );
  return Array.from(todas).map((celula) => celula.textContent?.replace(/\s+/g, ' ').trim() ?? '');
}

/** `dentro` restringe a busca, como ao diálogo aberto, que repete o rótulo do botão que o abre. */
export async function clicar(
  tela: RouterTestingHarness,
  rotulo: string,
  dentro = 'div',
): Promise<void> {
  const botao = Array.from(raiz(tela).querySelectorAll<HTMLElement>(`${dentro} button`)).find(
    (candidato) => candidato.textContent?.trim().split(',')[0] === rotulo,
  );
  if (!botao) throw new Error(`Não há o botão «${rotulo}» na tela.`);
  botao.click();
  await assentar(tela);
}

function controleDoRotulo(tela: RouterTestingHarness, rotulo: string): HTMLInputElement {
  const etiqueta = Array.from(raiz(tela).querySelectorAll('label')).find((candidata) =>
    candidata.textContent?.replace(/\s+/g, ' ').trim().startsWith(rotulo),
  );
  const controle = etiqueta?.querySelector('input');
  if (!controle) throw new Error(`Não há o campo «${rotulo}» na tela.`);
  return controle;
}

export function preencher(tela: RouterTestingHarness, rotulo: string, valor: string): void {
  const controle = controleDoRotulo(tela, rotulo);
  controle.value = valor;
  controle.dispatchEvent(new Event('input'));
}

export async function marcar(tela: RouterTestingHarness, numero: string): Promise<void> {
  controleDoRotulo(tela, `Marcar ${numero}`).click();
  await assentar(tela);
}

export async function escolherChamada(tela: RouterTestingHarness, valor: string): Promise<void> {
  const select = raiz(tela).querySelector('select');
  if (!select) throw new Error('Não há o filtro de chamada na tela.');
  select.value = valor;
  select.dispatchEvent(new Event('change'));
  await assentar(tela);
}

export async function abrirAgendamento(
  numero = '20270000111',
  bancas: readonly BancaComSessoesDto[] = [BANCA],
): Promise<Montagem> {
  const montagem = await montar(ENDERECO, bancas);
  await responder(montagem);
  await marcar(montagem.tela, numero);
  await clicar(montagem.tela, 'Agendar sessão');
  return montagem;
}

export function preencherPresencial({ tela }: Montagem): void {
  preencher(tela, 'Início', '2027-02-03T09:00');
  preencher(tela, 'Término', '2027-02-03T09:30');
  preencher(tela, 'Local', ' Sala 2 ');
}

export async function enviarAgendamento({ tela }: Montagem): Promise<void> {
  await clicar(tela, 'Agendar sessão', 'dialog[open]');
}

export function pedidoDeAgendar({ http }: Montagem): TestRequest {
  return http.expectOne((req) => req.method === 'POST' && req.url === `${URL_DA_BANCA}/sessoes`);
}

/** Vai à banca `b2` de `DUAS_BANCAS` e responde as três leituras dela. */
export async function irParaAOutraBanca({ tela, http }: Montagem): Promise<void> {
  await tela.navigateByUrl(ENDERECO.replace('/bancas/b/', '/bancas/b2/'));
  await assentar(tela);
  const respostas = {
    'resumo-das-sessoes': RESUMO,
    sessoes: [],
    'convocacoes-sem-sessao': [...SEM_SESSAO],
  };
  for (const [caminho, resposta] of Object.entries(respostas)) {
    const url = `${URL_DA_BANCA}2/${caminho}`;
    http.expectOne((req) => req.url === url).flush(resposta);
  }
  await assentar(tela);
}
