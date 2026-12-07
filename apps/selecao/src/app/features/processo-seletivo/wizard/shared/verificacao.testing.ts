import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  StatusArquivoEnviadoCodigo,
  type DocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';
import { vi } from 'vitest';

export function documentoEmVerificacao(documento: DocumentoAPublicarDto): DocumentoAPublicarDto {
  return {
    ...documento,
    status: { codigo: StatusArquivoEnviadoCodigo.EM_VERIFICACAO, rotulo: 'Em verificação' },
    hashSha256: null,
    confirmadoEm: null,
    mensagem: 'Arquivo em verificação.',
  };
}

export async function verificacaoTermina(
  controller: HttpTestingController,
  confirmacao: TestRequest,
  documento: DocumentoAPublicarDto,
): Promise<void> {
  vi.useFakeTimers();
  try {
    confirmacao.flush(documentoEmVerificacao(documento));
    await executarConsulta();
    await responderConsulta(controller, documento);
  } finally {
    vi.useRealTimers();
  }
}

async function responderConsulta(
  controller: HttpTestingController,
  documento: DocumentoAPublicarDto,
): Promise<void> {
  controller
    .expectOne((pedido) => pedido.method === 'GET' && pedido.url.endsWith('/documentos-a-publicar'))
    .flush([documento]);
  await vi.advanceTimersByTimeAsync(0);
  TestBed.tick();
}

async function executarConsulta(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
  TestBed.tick();
  await vi.advanceTimersByTimeAsync(1000);
}

export async function aguardarVerificacao(iniciar: () => void): Promise<void> {
  vi.useFakeTimers();
  try {
    iniciar();
    await executarConsulta();
    TestBed.tick();
  } finally {
    vi.useRealTimers();
  }
}
