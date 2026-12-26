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
  type ResumoDasSessoesDaBancaDto,
  type SessaoAgendadaDto,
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

export const RESUMO: ResumoDasSessoesDaBancaDto = {
  chamadas: [
    {
      id: 'c1',
      numero: 1,
      formaDaSessao: { codigo: 'PRESENCIAL', rotulo: 'Presencial' },
      primeiroDiaPermitido: '2027-02-03',
    },
    {
      id: 'c2',
      numero: 2,
      formaDaSessao: { codigo: 'VIDEOCONFERENCIA', rotulo: 'Videoconferência' },
    },
  ],
};

const SESSAO_PRESENCIAL: SessaoAgendadaDto = {
  id: 's1',
  chamadaId: 'c1',
  versaoDaSessao: 1,
  inicio: '2027-02-03T12:00:00Z',
  termino: '2027-02-03T12:30:00Z',
  forma: { codigo: 'PRESENCIAL', rotulo: 'Presencial' },
  local: 'Sala 12 do bloco de teste',
  precisaRemarcar: false,
  participantes: [
    { participacaoId: 'x1', convocacaoId: 'v1', numeroInscricao: '20270000123' },
    { participacaoId: 'x2', convocacaoId: 'v2', numeroInscricao: '20270000456' },
  ],
};

export function sessaoPresencial(parcial: Partial<SessaoAgendadaDto> = {}): SessaoAgendadaDto {
  return { ...SESSAO_PRESENCIAL, ...parcial };
}

export function sessaoPorVideo(parcial: Partial<SessaoAgendadaDto> = {}): SessaoAgendadaDto {
  return {
    id: 's2',
    chamadaId: 'c2',
    versaoDaSessao: 3,
    inicio: '2027-02-04T09:00:00-03:00',
    termino: '2027-02-04T09:30:00-03:00',
    forma: { codigo: 'VIDEOCONFERENCIA', rotulo: 'Videoconferência' },
    linkDaEntrevistaInformado: true,
    linkDaDiscussaoInformado: false,
    precisaRemarcar: true,
    participantes: [{ participacaoId: 'x3', convocacaoId: 'v3', numeroInscricao: '20270000789' }],
    ...parcial,
  };
}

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

export interface Respostas {
  readonly sessoes?: readonly SessaoAgendadaDto[];
  readonly resumo?: ResumoDasSessoesDaBancaDto;
  /** O cabeçalho `Link` da lista. */
  readonly link?: string;
}

export async function responder(montagem: Montagem, respostas: Respostas = {}): Promise<void> {
  const { sessoes = [sessaoPresencial(), sessaoPorVideo()], resumo = RESUMO, link } = respostas;
  const headers: Record<string, string> = link ? { Link: link } : {};
  pedidoDaLista(montagem.http).flush([...sessoes], { headers });
  pedidoDoResumo(montagem.http).flush(resumo);
  await assentar(montagem.tela);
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
  const todas = raiz(tela).querySelectorAll<HTMLElement>(`[data-label="${coluna}"]`);
  return Array.from(todas).map((celula) => celula.textContent?.replace(/\s+/g, ' ').trim() ?? '');
}

export async function clicar(tela: RouterTestingHarness, rotulo: string): Promise<void> {
  const botao = Array.from(raiz(tela).querySelectorAll('button')).find(
    (candidato) => candidato.textContent?.trim() === rotulo,
  );
  if (!botao) throw new Error(`Não há o botão «${rotulo}» na tela.`);
  botao.click();
  await assentar(tela);
}

export async function escolherChamada(tela: RouterTestingHarness, valor: string): Promise<void> {
  const select = raiz(tela).querySelector('select');
  if (!select) throw new Error('Não há o filtro de chamada na tela.');
  select.value = valor;
  select.dispatchEvent(new Event('change'));
  await assentar(tela);
}
