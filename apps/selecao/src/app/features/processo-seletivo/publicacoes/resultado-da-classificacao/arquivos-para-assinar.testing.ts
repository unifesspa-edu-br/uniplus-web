import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  FormatoDeDocumentoCodigo,
  SELECAO_BASE_PATH,
  SituacaoDoDocumentoDoResultadoCodigo,
  type ArquivoDoDocumentoDoResultadoDto,
  type DocumentoDoResultadoDto,
  type OrigemDoDocumento,
} from '@uniplus/shared-data/selecao';
import { expect, vi } from 'vitest';

import { ArquivosParaAssinarComponent } from '../documento-gerado/arquivos-para-assinar.component';
import { DownloadDosArquivos } from '../documento-gerado/download-dos-arquivos.service';

const BASE = 'http://localhost:5000';
const DO_PROCESSO = `${BASE}/api/selecao/processos-seletivos/processo-1`;
const ITEM: OrigemDoDocumento = { processoSeletivoId: 'processo-1', produtoId: 'produto-1' };
export const CHAMADA: OrigemDoDocumento = {
  processoId: 'processo-1',
  faseId: 'fase-1',
  chamadaId: 'chamada-1',
  produtoId: 'produto-1',
};
export const DA_CHAMADA = `${DO_PROCESSO}/fases/fase-1/chamadas/chamada-1/produtos/produto-1/resultado-preliminar`;
export const DO_DOCUMENTO = `${DO_PROCESSO}/produtos-previstos/produto-1/documentos-do-resultado/documento-1`;

const ANEXO_DA_CLASSIFICACAO: ArquivoDoDocumentoDoResultadoDto['anexo'] = {
  codigo: 'CLASSIFICACAO' as ArquivoDoDocumentoDoResultadoDto['anexo']['codigo'],
  rotulo: 'Anexo I – Classificação',
};

export function arquivo(parte: number): ArquivoDoDocumentoDoResultadoDto {
  return {
    id: `arquivo-${parte}`,
    nome: `anexo-i-parte-${parte}.pdf`,
    anexo: ANEXO_DA_CLASSIFICACAO,
    parte,
    totalDePartes: 3,
    tamanhoEmBytes: 2048,
    formato: { codigo: FormatoDeDocumentoCodigo.PDF, rotulo: 'PDF' },
    assinado: null,
    assinadoConfirmado: null,
    colunas: [],
  };
}

export function planilha(parte: number): ArquivoDoDocumentoDoResultadoDto {
  return {
    ...arquivo(parte),
    id: `planilha-${parte}`,
    nome: `anexo-i-parte-${parte}.ods`,
    formato: { codigo: FormatoDeDocumentoCodigo.ODS, rotulo: 'ODS' },
  };
}

const DOCUMENTO_PRONTO: DocumentoDoResultadoDto = {
  id: 'documento-1',
  calculoId: 'calculo-1',
  situacao: { codigo: SituacaoDoDocumentoDoResultadoCodigo.PRONTO, rotulo: 'Pronto' },
  falha: null,
  pedidoEm: '2027-01-26T09:00:00Z',
  geradoEm: '2027-01-26T09:01:00Z',
  arquivos: [arquivo(1), arquivo(2), arquivo(3)],
  assinantes: [],
  contaPodeAbrirArquivos: true,
};

export function documentoCom(
  mudancas: Partial<DocumentoDoResultadoDto> = {},
): DocumentoDoResultadoDto {
  return { ...DOCUMENTO_PRONTO, ...mudancas };
}

const RECUSA = {
  type: 'about:blank',
  title: 'O arquivo não está mais disponível',
  status: 422,
  code: 'uniplus.selecao.documento_do_resultado.arquivo_apagado',
  traceId: 't',
};

export const endereco = (parte: number): string => `https://arquivos.exemplo/parte-${parte}.pdf`;

function configurar(): HttpTestingController {
  TestBed.configureTestingModule({
    providers: [
      DownloadDosArquivos,
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: BASE },
    ],
  });
  return TestBed.inject(HttpTestingController);
}

/** Os arquivos para assinar na tela, contra o servidor simulado e com o relógio do teste. */
export class ArquivosNaTela {
  readonly controller = configurar();
  /** Os endereços que o navegador recebeu para baixar. */
  readonly baixados: string[] = [];
  fixture!: ComponentFixture<ArquivosParaAssinarComponent>;

  constructor() {
    const { baixados } = this;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      baixados.push(this.href);
    });
  }

  host(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }

  texto(): string {
    return (this.host().textContent ?? '').replace(/\s+/g, ' ');
  }

  andamento(): string {
    return this.host().querySelector('[role="status"]')?.textContent?.trim() ?? '';
  }

  botoes(): HTMLButtonElement[] {
    return Array.from(this.host().querySelectorAll('button'));
  }

  botao(nome: string): HTMLButtonElement | undefined {
    return this.botoes().find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === nome,
    );
  }

  async estabilizar(esperaEmMs = 0): Promise<void> {
    await vi.advanceTimersByTimeAsync(esperaEmMs);
    this.fixture.detectChanges();
  }

  async abrir(documento = documentoCom(), podeBaixar = true, origem = ITEM): Promise<void> {
    this.fixture = TestBed.createComponent(ArquivosParaAssinarComponent);
    this.fixture.componentRef.setInput('origem', origem);
    this.fixture.componentRef.setInput('documento', documento);
    this.fixture.componentRef.setInput('podeBaixar', podeBaixar);
    // O foco só se move em elemento que está no documento.
    document.body.appendChild(this.host());
    await this.estabilizar();
  }

  async clicar(nome: string): Promise<void> {
    const alvo = this.botao(nome);
    expect(alvo, `botão ${nome}`).toBeDefined();
    alvo?.click();
    await this.estabilizar();
  }

  acesso(parte: number) {
    return this.controller.expectOne(`${DO_DOCUMENTO}/arquivos/arquivo-${parte}/acesso`);
  }

  async entregar(parte: number): Promise<void> {
    this.acesso(parte).flush({ url: endereco(parte), expiraEm: '2027-01-26T09:20:00Z' });
    await this.estabilizar();
  }

  async recusar(parte: number): Promise<void> {
    this.acesso(parte).flush(RECUSA, {
      status: 422,
      statusText: 'recusa',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await this.estabilizar();
  }
}
