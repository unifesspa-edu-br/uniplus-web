import { HttpHeaders } from '@angular/common/http';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { desfechoDoAceite } from './desfecho-do-aceite';

const headers = new HttpHeaders();
function falha(status: number, code: string) {
  return apiFailure({ type: '', title: '', status, code, traceId: '' }, status, headers);
}

describe('desfecho do aceite', () => {
  it.each([
    [201, '', 'aceito'],
    [409, 'uniplus.autorizacao.termo.vigente_alterado', 'alterado'],
    [404, 'uniplus.autorizacao.termo.versao_nao_encontrada', 'alterado'],
    [409, 'uniplus.autorizacao.termo.sem_aceite_pendente', 'registrado'],
    [409, 'uniplus.idempotency.processing_conflict', 'incerto'],
    [0, 'rede', 'incerto'],
    [503, 'servidor', 'incerto'],
    [503, 'uniplus.concorrencia.espera_esgotada', 'recusado'],
    [200, 'fora_do_contrato', 'incerto'],
    [302, 'redirecionamento', 'incerto'],
    [400, 'recusa', 'recusado'],
  ])('classifica status %i e código %s', (status, codigo, esperado) => {
    const resposta = status === 201 ? apiOk(null, status, headers) : falha(status, codigo);
    expect(desfechoDoAceite(resposta)).toBe(esperado);
  });
});
