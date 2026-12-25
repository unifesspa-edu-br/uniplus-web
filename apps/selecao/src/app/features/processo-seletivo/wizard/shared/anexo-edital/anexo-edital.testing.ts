import { verificacaoTermina } from '../verificacao.testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  FinalidadeDoDocumentoCodigo,
  StatusArquivoEnviadoCodigo,
  SELECAO_BASE_PATH,
  type DocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';
import { expect } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { EnvioDoEdital } from '../envio-do-edital.service';
import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { GravacaoDoProcesso } from '../gravacao/gravacao-do-processo';
import { AnexoEditalComponent } from './anexo-edital.component';
import { EtapasDoEnvioDoEdital } from './etapas-do-envio-do-edital';

export const BASE = 'http://localhost:5000';
export const PROCESSO_ID = '01960000-0000-7000-0000-0000000005aa';
export const DOCUMENTO_ID = '01960000-0000-7000-0000-0000000005dd';
export const URL_ASSINADA =
  'http://localhost:9000/uniplus-selecao/editais/edital.pdf?X-Amz-Signature=abc';

export const ROTA_DOCUMENTOS = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/documentos-a-publicar`;
export const URL_LEITURA =
  'http://localhost:9000/uniplus-selecao/editais/confirmado.pdf?X-Amz-Signature=leitura';

export async function configurarAnexoEdital(): Promise<void> {
  await TestBed.configureTestingModule({
    imports: [AnexoEditalComponent],
    providers: [
      ProcessoSeletivoStore,
      LeituraDoAtoPublicado,
      EnvioDoEdital,
      GravacaoDoProcesso,
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: BASE },
    ],
  }).compileComponents();
}

/** Aba nova o bastante para o teste: guarda o endereço recebido e o fechamento. */
export function abaFalsa() {
  return {
    location: { href: '' },
    opener: {} as unknown,
    fechada: false,
    close(this: { fechada: boolean }) {
      this.fechada = true;
    },
  } as unknown as Window & { location: { href: string }; opener: unknown; fechada: boolean };
}

/** Um PDF mínimo: a assinatura importa para a recusa client-side. */
export function pdf(nome = 'edital.pdf', bytes = 2048): File {
  return new File([new Uint8Array(bytes).fill(37)], nome, { type: 'application/pdf' });
}

/**
 * Cede o event loop para que a cadeia de `await` do componente avance até a
 * próxima requisição. `Promise.resolve()` sozinho não basta: cada fase do fluxo
 * passa por `firstValueFrom` e por mais de um microtask.
 */
export function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Recusa no formato que a API realmente emite. O `apiResultInterceptor` só
 * parseia o `code` quando o content type é `application/problem+json`.
 */
export function problema(status: number, code: string, title: string) {
  return {
    body: { type: 'about:blank', title, status, code, traceId: 'trace-1' },
    opts: {
      status,
      statusText: title,
      headers: { 'Content-Type': 'application/problem+json' },
    },
  };
}

export function iniciacao(expiraEmMs = Date.now() + 900_000) {
  return {
    documentoAPublicarId: DOCUMENTO_ID,
    urlUpload: URL_ASSINADA,
    contentTypeExigido: 'application/pdf',
    expiraEm: new Date(expiraEmMs).toISOString(),
  };
}

const FINALIDADE_EDITAL = {
  codigo: FinalidadeDoDocumentoCodigo.DOCUMENTO_DO_EDITAL,
  rotulo: 'Documento do edital',
};
const STATUS_CONFIRMADO = {
  codigo: StatusArquivoEnviadoCodigo.CONFIRMADO,
  rotulo: 'Confirmado',
};
const DADOS_DO_ARQUIVO = { motivoDaRecusa: null, mensagem: null, tamanhoBytes: 2048 };
/** O documento do processo como um todo: não é de nenhuma fase. */
const VINCULO_DO_DOCUMENTO = {
  processoSeletivoId: PROCESSO_ID,
  finalidade: FINALIDADE_EDITAL,
  faseId: null,
};

export function documentoConfirmado(id: string, hash: string, confirmadoEm: string) {
  return {
    id,
    ...VINCULO_DO_DOCUMENTO,
    nomeArquivo: 'edital.pdf',
    tipoDeMidia: 'application/pdf',
    status: STATUS_CONFIRMADO,
    criadoEm: '2026-08-20T12:00:00Z',
    expiraEm: '2026-08-20T12:15:00Z',
    hashSha256: hash,
    confirmadoEm,
    ...DADOS_DO_ARQUIVO,
  } satisfies DocumentoAPublicarDto;
}

export const DOIS_DOCUMENTOS_CONFIRMADOS = [
  documentoConfirmado(DOCUMENTO_ID, 'a'.repeat(64), '2026-08-20T12:05:00Z'),
  documentoConfirmado(
    '01960000-0000-7000-0000-0000000005de',
    'b'.repeat(64),
    '2026-08-20T12:12:00Z',
  ),
];

/** Percorre as três fases até o documento selado. */
export async function percorrerOEnvio(
  etapas: EtapasDoEnvioDoEdital,
  controller: HttpTestingController,
  arquivo = pdf(),
): Promise<void> {
  await iniciarAnexo(etapas, arquivo);

  responderInicio(controller, arquivo);
  await tick();

  await responderUpload(controller);

  await responderConfirmacao(controller);
  await tick();
}

function responderInicio(controller: HttpTestingController, arquivo: File): void {
  const inicio = controller.expectOne(ROTA_DOCUMENTOS);
  expect(inicio.request.body).toEqual({
    finalidade: 'DOCUMENTO_DO_EDITAL',
    nomeArquivo: arquivo.name,
    tipoDeMidia: 'application/pdf',
  });
  inicio.flush(iniciacao(), {
    status: 201,
    statusText: 'Created',
  });
}

async function responderConfirmacao(controller: HttpTestingController): Promise<void> {
  await verificacaoTermina(
    controller,
    controller.expectOne(`${ROTA_DOCUMENTOS}/${DOCUMENTO_ID}/confirmacao`),
    documentoConfirmado(DOCUMENTO_ID, 'a'.repeat(64), '2026-08-20T12:05:00Z'),
  );
}

async function responderUpload(controller: HttpTestingController): Promise<void> {
  controller.expectOne(URL_ASSINADA).flush(null, { headers: { ETag: 'etag-do-arquivo' } });
  await tick();
}

async function iniciarAnexo(etapas: EtapasDoEnvioDoEdital, arquivo: File): Promise<void> {
  void etapas.anexar(arquivo);
  await tick();
}

export function nomeAnunciado(botao: HTMLButtonElement): string {
  return (botao.getAttribute('aria-label') ?? botao.textContent ?? '').replace(/\s+/g, ' ').trim();
}
