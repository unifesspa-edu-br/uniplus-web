import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  type TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  type ChamadaDaManifestacaoDoCandidatoDto,
  type ComprovanteDaManifestacaoDto,
  type ManifestacaoDeInteresseDoCandidatoDto,
  SELECAO_BASE_PATH,
  ManifestacaoDeInteresseCodigo,
  SituacaoDaChamadaDoCandidatoCodigo,
  type SituacaoDaChamadaDoCandidato,
} from '@uniplus/shared-data/selecao';

import { ManifestacaoDeInteressePage } from './manifestacao-de-interesse.page';

/** Processo e pessoa fictícios. */
const BASE = 'http://localhost:5000';
export const PROCESSO_ID = '01960000-0000-7000-0000-0000000005aa';
export const ROTA_DA_MANIFESTACAO = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/inscricao/manifestacao-de-interesse`;
export const ROTA_DO_PROCESSO = `${BASE}/api/selecao/certames/${PROCESSO_ID}`;
export const PROCESSO = {
  nome: 'Processo Seletivo Fictício 2027',
  identificadorLegivel: 'processo-ficticio-2027',
};
export const CURSO = 'Curso Fictício (Bacharelado)';

export function comprovante(numeroDaChamada = 1): ComprovanteDaManifestacaoDto {
  return {
    confirmacaoId: `01960000-0000-7000-8000-${String(numeroDaChamada).padStart(12, '0')}`,
    numeroInscricao: '2027-000001',
    processoSeletivoId: PROCESSO_ID,
    nomeDoProcesso: PROCESSO.nome,
    numeroDaChamada,
    curso: { ofertaCursoId: '01960000-0000-7000-8000-000000000100', nome: CURSO },
    confirmadaEm: '2027-02-11T13:30:00+00:00',
  };
}

export function chamada(
  codigo: SituacaoDaChamadaDoCandidato,
  numeroDaChamada = 1,
): ChamadaDaManifestacaoDoCandidatoDto {
  return {
    numeroDaChamada,
    inicio: '2027-02-10T11:00:00+00:00',
    fim: '2027-02-12T21:00:59+00:00',
    situacao: { codigo: SituacaoDaChamadaDoCandidatoCodigo[codigo], rotulo: 'Rótulo da API' },
    manifestacaoDeInteresse: { codigo: ManifestacaoDeInteresseCodigo.UMA_VEZ, rotulo: 'Uma vez' },
    confirmacao: codigo === 'CONFIRMADA' ? comprovante(numeroDaChamada) : null,
  };
}

export function manifestacao(
  chamadas: readonly ChamadaDaManifestacaoDoCandidatoDto[],
  extras: Partial<ManifestacaoDeInteresseDoCandidatoDto> = {},
): ManifestacaoDeInteresseDoCandidatoDto {
  return {
    situacaoSemChamada: null,
    curso: { ofertaCursoId: '01960000-0000-7000-8000-000000000100', nome: CURSO },
    chamadas,
    ...extras,
  };
}

export class CenarioDaManifestacao {
  private constructor(
    readonly fixture: ComponentFixture<ManifestacaoDeInteressePage>,
    readonly api: HttpTestingController,
  ) {}

  static async abrir(): Promise<CenarioDaManifestacao> {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    const fixture = TestBed.createComponent(ManifestacaoDeInteressePage);
    fixture.componentRef.setInput('processoId', PROCESSO_ID);
    const cenario = new CenarioDaManifestacao(fixture, TestBed.inject(HttpTestingController));
    await cenario.propagar();
    return cenario;
  }

  /** A página já carregada com o processo e a manifestação informada. */
  static async com(dados: ManifestacaoDeInteresseDoCandidatoDto): Promise<CenarioDaManifestacao> {
    const cenario = await CenarioDaManifestacao.abrir();
    await cenario.responder(ROTA_DO_PROCESSO, PROCESSO);
    await cenario.responder(ROTA_DA_MANIFESTACAO, dados);
    return cenario;
  }

  async propagar(): Promise<void> {
    await new Promise((resolver) => setTimeout(resolver));
    this.fixture.detectChanges();
    TestBed.tick();
    this.fixture.detectChanges();
  }

  async responder(url: string, corpo: object): Promise<void> {
    this.api.expectOne((pedido) => pedido.method === 'GET' && pedido.url === url).flush(corpo);
    await this.propagar();
  }

  envios(): TestRequest[] {
    return this.api.match((pedido) => pedido.method === 'POST');
  }

  async recusar(pedido: TestRequest, status: number, code: string, detail: string): Promise<void> {
    const corpo = { type: 'about:blank', title: 'Recusa', status, code, detail, traceId: 't' };
    pedido.flush(corpo, {
      status,
      statusText: 'recusa',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await this.propagar();
  }

  tela(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }

  texto(raiz: Element | null = this.tela()): string {
    return raiz?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  dialogo(): HTMLDialogElement | null {
    return this.tela().querySelector('dialog');
  }

  chamadas(): Element[] {
    return Array.from(this.tela().querySelectorAll('ptl-chamada-da-manifestacao'));
  }

  botao(rotulo: string, raiz: Element | null = this.tela()): HTMLButtonElement | null {
    const botoes = Array.from(raiz?.querySelectorAll('button') ?? []);
    return botoes.find((botao) => this.texto(botao).includes(rotulo)) ?? null;
  }

  async clicar(rotulo: string, raiz: Element | null = this.tela()): Promise<void> {
    const botao = this.botao(rotulo, raiz);
    if (!botao) throw new Error(`Botão «${rotulo}» não está na tela.`);
    botao.click();
    await this.propagar();
  }

  /** Pede a manifestação na chamada da posição e confirma no diálogo. */
  async confirmarNaChamada(posicao: number): Promise<void> {
    await this.clicar('Manifestar interesse', this.chamadas()[posicao]);
    await this.clicar('Confirmar manifestação', this.dialogo());
  }
}
