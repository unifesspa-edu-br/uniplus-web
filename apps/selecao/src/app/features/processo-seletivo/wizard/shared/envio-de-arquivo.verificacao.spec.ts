import { HttpHeaders } from '@angular/common/http';
import { apiOk } from '@uniplus/shared-core/http';
import { FinalidadeDoDocumentoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it, vi } from 'vitest';

import type { EnvioDoAnexo } from './anexos-do-edital/envio-do-anexo.service';
import { EnvioDeArquivo, type EstadoDoEnvio } from './envio-de-arquivo';

const destino = {
  documentoAPublicarId: 'documento',
  urlUpload: 'https://example.invalid/arquivo',
  contentTypeExigido: 'application/pdf',
  expiraEm: '2099-01-01T00:00:00Z',
};

function envioSemEtag(confirmar: ReturnType<typeof vi.fn>): EnvioDoAnexo {
  return {
    iniciar: vi.fn().mockResolvedValue({ resultado: apiOk(destino, 201, new HttpHeaders()) }),
    enviarArquivo: vi.fn().mockResolvedValue({ ok: true, etag: null }),
    confirmar,
  } as unknown as EnvioDoAnexo;
}

function operacaoDe(envio: EnvioDoAnexo): EnvioDeArquivo {
  return new EnvioDeArquivo({
    envio,
    arquivo: new File(['arquivo'], 'arquivo.pdf'),
    finalidade: FinalidadeDoDocumentoCodigo.DOCUMENTO_DO_EDITAL,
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
    await operacaoDe(envioSemEtag(confirmar)).executar('processo', {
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
