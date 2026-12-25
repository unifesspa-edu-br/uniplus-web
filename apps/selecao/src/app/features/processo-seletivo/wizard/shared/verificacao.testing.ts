import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  StatusArquivoEnviadoCodigo,
  type DocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';
import { avancarAteAConsultaDaVerificacao, emVerificacao } from '@uniplus/shared-testing';
import { vi } from 'vitest';

export function documentoEmVerificacao(documento: DocumentoAPublicarDto): DocumentoAPublicarDto {
  return emVerificacao(documento, StatusArquivoEnviadoCodigo.EM_VERIFICACAO);
}

export async function verificacaoTermina(
  controller: HttpTestingController,
  confirmacao: TestRequest,
  documento: DocumentoAPublicarDto,
): Promise<void> {
  vi.useFakeTimers();
  try {
    confirmacao.flush(documentoEmVerificacao(documento));
    await avancarAteAConsultaDaVerificacao();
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
