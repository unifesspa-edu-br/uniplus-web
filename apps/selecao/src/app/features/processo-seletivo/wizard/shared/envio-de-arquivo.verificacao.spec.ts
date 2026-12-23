import { HttpHeaders } from '@angular/common/http';
import { apiOk } from '@uniplus/shared-core/http';
import { describe, expect, it, vi } from 'vitest';

import { EnvioDeArquivo, type EstadoDoEnvio } from './envio-de-arquivo';
import type { PedidosDoArquivo } from './rotas-do-envio';
import { armazenamentoSimulado } from './rotas-do-envio.testing';

const destino = {
  documentoAPublicarId: 'documento',
  urlUpload: 'https://example.invalid/arquivo',
  contentTypeExigido: 'application/pdf',
  expiraEm: '2099-01-01T00:00:00Z',
};

function pedidos(confirmar: ReturnType<typeof vi.fn>): PedidosDoArquivo {
  return {
    iniciar: vi.fn().mockResolvedValue({ resultado: apiOk(destino, 201, new HttpHeaders()) }),
    confirmar,
  } as unknown as PedidosDoArquivo;
}

function operacaoSemEtag(confirmar: ReturnType<typeof vi.fn>): EnvioDeArquivo {
  return new EnvioDeArquivo({
    pedidos: pedidos(confirmar),
    upload: armazenamentoSimulado(null),
    arquivo: new File(['arquivo'], 'arquivo.pdf'),
    tipoDeMidia: 'application/pdf',
    recusaDoFormato: 'Formato inválido.',
    explicar: () => 'Falha.',
    vale: () => true,
  });
}

describe('envio de arquivo para verificação', () => {
  it('não confirma um PUT que não expõe o ETag', async () => {
    const confirmar = vi.fn();
    let estado: EstadoDoEnvio = { fase: 'iniciando', progress: 0 };
    await operacaoSemEtag(confirmar).executar({
      estado: () => estado,
      atualizar: (alteracao) => {
        estado = { ...estado, ...alteracao };
      },
    });
    expect(confirmar).not.toHaveBeenCalled();
    expect(estado.fase).toBe('erro');
    expect(estado.etag).toBeUndefined();
  });
});
