import { StatusArquivoEnviadoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { documentoConfirmado } from '../anexo-edital/anexo-edital.testing';
import { classificarDocumentos } from './documentos-do-edital';

const confirmado = documentoConfirmado('confirmado', 'a'.repeat(64), '2026-08-20T12:05:00Z');

function comSituacao(codigo: StatusArquivoEnviadoCodigo, id: string) {
  return { ...confirmado, id, status: { codigo, rotulo: codigo }, confirmadoEm: null };
}

const verificando = comSituacao(StatusArquivoEnviadoCodigo.EM_VERIFICACAO, 'verificando');
const recusado = comSituacao(StatusArquivoEnviadoCodigo.RECUSADO, 'recusado');
const pendente = comSituacao(StatusArquivoEnviadoCodigo.PENDENTE, 'pendente');

describe('leitura da situação do edital', () => {
  it('prioriza confirmado e oferece escolha quando há mais de um', () => {
    expect(classificarDocumentos([verificando, confirmado]).vinculo?.fase).toBe('confirmado');
    expect(
      classificarDocumentos([confirmado, { ...confirmado, id: 'outro' }]).escolha,
    ).toHaveLength(2);
  });

  it('retoma o mais recente em verificação', () => {
    const resultado = classificarDocumentos([pendente, verificando, recusado]);
    expect(resultado.vinculo?.documentoAPublicarId).toBe('verificando');
    expect(resultado.vinculo?.fase).toBe('verificando');
  });

  it('mostra recusa ou reenvio apenas quando é o último envio', () => {
    expect(classificarDocumentos([recusado]).vinculo?.fase).toBe('erro');
    expect(classificarDocumentos([pendente, recusado]).vinculo).toBeNull();
    const reenvio = comSituacao(StatusArquivoEnviadoCodigo.REENVIO_NECESSARIO, 'reenvio');
    expect(classificarDocumentos([reenvio]).vinculo?.fase).toBe('erro');
  });

  it('não apresenta envio pendente', () => {
    expect(classificarDocumentos([pendente]).vinculo).toBeNull();
  });
});
