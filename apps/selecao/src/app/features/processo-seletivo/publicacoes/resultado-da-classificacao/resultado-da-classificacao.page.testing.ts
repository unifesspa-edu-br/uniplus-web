import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  ExigenciaDoCalculoCodigo,
  SELECAO_BASE_PATH,
  SituacaoDoDocumentoDoResultadoCodigo,
  type ImpedimentosDaPublicacaoDto,
} from '@uniplus/shared-data/selecao';
import { expect, vi } from 'vitest';

import { ResultadoDaClassificacaoPage } from './resultado-da-classificacao.page';

export const BASE = 'http://localhost:5000';
export const DO_PROCESSO = `${BASE}/api/selecao/processos-seletivos/processo-1`;
export const DO_ITEM = `${DO_PROCESSO}/produtos-previstos/produto-1`;
export const IMPEDIMENTOS = `${DO_ITEM}/impedimentos-da-publicacao`;
export const DOCUMENTOS = `${DO_ITEM}/documentos-do-resultado`;

export const SEM_DOCUMENTO: ImpedimentosDaPublicacaoDto = {
  contaPodeAbrirArquivos: true,
  exigencia: {
    codigo: ExigenciaDoCalculoCodigo.CALCULO_EXIGIDO,
    rotulo: 'O resultado publicado é o do cálculo',
  },
  causas: [],
  calculoId: 'calculo-1',
  documento: null,
  impedimentosDaPrimeiraPublicacao: [
    { codigo: 'documento_nao_gerado', mensagem: 'O documento do resultado não foi gerado.' },
  ],
  conferidoEm: '2027-01-26T09:05:00Z',
};

export const SEM_CALCULO: ImpedimentosDaPublicacaoDto = {
  ...SEM_DOCUMENTO,
  exigencia: {
    codigo: ExigenciaDoCalculoCodigo.SEM_CALCULO_NO_SISTEMA,
    rotulo: 'Sem cálculo no sistema',
  },
  calculoId: null,
  impedimentosDaPrimeiraPublicacao: [],
};

const ARQUIVO = {
  id: 'arquivo-1',
  nome: 'anexo-i.pdf',
  anexo: { codigo: 'CLASSIFICACAO', rotulo: 'Anexo I – Classificação' },
  parte: 1,
  totalDePartes: 2,
  tamanhoEmBytes: 2048,
  formato: { codigo: 'PDF', rotulo: 'PDF' },
  assinado: null,
  assinadoConfirmado: null,
};

export function documento(codigo: string, rotulo: string) {
  return {
    id: 'documento-1',
    calculoId: 'calculo-1',
    situacao: { codigo, rotulo },
    falha: null,
    pedidoEm: '2027-01-26T09:00:00Z',
    geradoEm: null,
    arquivos: codigo === 'PRONTO' ? [ARQUIVO] : [],
    assinantes: [],
    contaPodeAbrirArquivos: true,
  };
}

export const FALHA_DO_SERVIDOR = {
  type: 'about:blank',
  title: 'Indisponível',
  status: 500,
  code: 'x',
  traceId: 't',
};

export function comDocumento(
  codigo: 'EM_GERACAO' | 'PRONTO' | 'FALHOU',
): ImpedimentosDaPublicacaoDto {
  const situacao = { codigo: SituacaoDoDocumentoDoResultadoCodigo[codigo], rotulo: codigo };
  return { ...SEM_DOCUMENTO, documento: { id: 'documento-1', situacao, atual: true } };
}

export const ITEM = {
  id: 'produto-1',
  tipoNome: 'Resultado preliminar',
  tipoCodigo: 'RP',
  papel: null,
  ato: null,
  correcoes: [],
  podePublicar: true,
};

export const FASE = { id: 'fase-1', unidadeResponsavel: null, temPermissaoParaPublicar: true };

/** A tela do resultado aberta contra o servidor simulado, com o relógio sob controle do teste. */
export class TelaDoResultado {
  permissoes: string[] = [];
  readonly controller: HttpTestingController;
  fixture!: ComponentFixture<ResultadoDaClassificacaoPage>;

  constructor() {
    const permissoes = { tem: (c: string) => this.permissoes.includes(c) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: PermissoesService, useValue: permissoes },
      ],
    });
    this.controller = TestBed.inject(HttpTestingController);
  }

  host(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }

  texto(): string {
    return (this.host().textContent ?? '').replace(/\s+/g, ' ');
  }

  async estabilizar(esperaEmMs = 0): Promise<void> {
    await vi.advanceTimersByTimeAsync(esperaEmMs);
    this.fixture.detectChanges();
  }

  async responder(url: string, corpo: object, status = 200): Promise<void> {
    const headers = status >= 400 ? { 'Content-Type': 'application/problem+json' } : undefined;
    this.controller.expectOne(url).flush(corpo, { status, statusText: 'resposta', headers });
    await this.estabilizar();
  }

  botao(rotulo: string): HTMLButtonElement | undefined {
    return Array.from(this.host().querySelectorAll('button')).find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === rotulo,
    );
  }

  async clicar(rotulo: string): Promise<void> {
    const botao = this.botao(rotulo);
    expect(botao, `botão ${rotulo}`).toBeDefined();
    botao?.click();
    await this.estabilizar();
  }

  async criar(): Promise<void> {
    this.fixture = TestBed.createComponent(ResultadoDaClassificacaoPage);
    this.fixture.componentRef.setInput('id', 'processo-1');
    this.fixture.componentRef.setInput('produtoId', 'produto-1');
    await this.estabilizar();
  }

  async abrir(
    impedimentos: ImpedimentosDaPublicacaoDto,
    item: object = ITEM,
    daFase: object = {},
  ): Promise<void> {
    await this.criar();
    const fase = { ...FASE, ...daFase, produtos: [item], etapas: [] };
    await this.responder(`${DO_PROCESSO}/produtos-previstos`, {
      fases: [fase],
      etapasSemFase: [],
      politicaDeDivulgacao: { camposPublicos: [], justificativa: null },
    });
    await this.responder(IMPEDIMENTOS, impedimentos);
  }
}
