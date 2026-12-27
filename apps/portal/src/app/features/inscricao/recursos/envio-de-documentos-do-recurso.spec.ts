import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import {
  MENSAGEM_SEM_RESPOSTA,
  SignedUploadClient,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { mockProblemDetails, okResult } from '@uniplus/shared-testing';
import {
  ALVO,
  CONFIRMADO,
  DESTINO,
  respostaDoArmazenamento,
} from '../formulario/envio-de-documentos-da-inscricao.testing';
import { EnvioDeDocumentosDoRecurso } from './envio-de-documentos-do-recurso';

function configurarRecusa(problem: ProblemDetails) {
  const api = { iniciarEnvioDeDocumento: () => of({ ok: false, problem }) };
  TestBed.configureTestingModule({
    providers: [
      EnvioDeDocumentosDoRecurso,
      { provide: RecursosDaInscricaoApi, useValue: api },
      { provide: SignedUploadClient, useValue: {} },
    ],
  });
}

describe('envio de documentos do recurso', () => {
  it('mostra mensagem de reserva quando o problema chega sem título', async () => {
    configurarRecusa(
      mockProblemDetails({ status: 503, title: '', code: 'uniplus.geo_indisponivel' }),
    );
    const envio = TestBed.inject(EnvioDeDocumentosDoRecurso).paraORecurso({
      processoSeletivoId: 'processo',
      prazoDeRecursoId: 'prazo',
    });
    const resultado = await envio.enviar(ALVO, new File(['arquivo'], 'arquivo.pdf'), vi.fn());
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) expect(resultado.mensagem).toBe(MENSAGEM_SEM_RESPOSTA);
  });
  it('envia e retira um arquivo pelas operações do recurso', async () => {
    const api = {
      iniciarEnvioDeDocumento: vi.fn(() => of(okResult(DESTINO))),
      confirmarEnvioDeDocumento: vi.fn(() => of(okResult(CONFIRMADO))),
      removerArquivo: vi.fn(() => of(okResult(undefined))),
      obterAcessoAoArquivo: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        EnvioDeDocumentosDoRecurso,
        { provide: RecursosDaInscricaoApi, useValue: api },
        { provide: SignedUploadClient, useValue: { enviar: () => respostaDoArmazenamento() } },
      ],
    });
    const identificacao = { processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' };
    const envio = TestBed.inject(EnvioDeDocumentosDoRecurso).paraORecurso(identificacao);
    const alvo = { ...ALVO, chave: 'e1:pessoa-1', ocorrenciaId: 'pessoa-1' };
    const resultado = await envio.enviar(alvo, new File(['arquivo'], 'arquivo.pdf'), vi.fn());
    expect(resultado.ok).toBe(true);
    expect(envio.arquivos()).toHaveLength(1);
    expect(api.iniciarEnvioDeDocumento).toHaveBeenCalledWith(
      identificacao,
      expect.objectContaining({ exigenciaId: ALVO.exigenciaId, ocorrenciaId: 'pessoa-1' }),
      expect.anything(),
    );
    expect((await envio.remover('arquivo-1')).ok).toBe(true);
    expect(envio.arquivos()).toHaveLength(0);
    expect(api.removerArquivo).toHaveBeenCalledWith(identificacao, 'arquivo-1', expect.anything());
  });
});
