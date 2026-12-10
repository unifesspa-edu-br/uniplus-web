import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, expect, it } from 'vitest';

import {
  cenario,
  falha,
  recusaPorNomeRepetido,
} from './alteracoes-da-lista-de-anexos.cenario.testing';

beforeEach(() => TestBed.resetTestingModule());

async function nomeRecusado() {
  const c = cenario();
  c.mudar('a', 'b');
  c.api.definirAnexosDoEdital.mockReturnValue(of(recusaPorNomeRepetido()));
  await c.servico.guardarNomes();
  return c;
}

it('limpa a recusa no outro anexo ao retirar o anexo renomeado', async () => {
  const c = await nomeRecusado();
  expect(c.servico.recusasPorDocumento().get('b')).toHaveLength(1);
  c.api.removerDocumentoAPublicar.mockReturnValue(of({ ok: true }));
  await c.servico.retirar('a');
  expect(c.servico.avisoDaLista()).toEqual([]);
  expect(c.servico.recusasPorDocumento().size).toBe(0);
  expect(c.servico.impedimentos()).toEqual([]);
});

it('limpa a recusa ao reler depois de falha na leitura da retirada', async () => {
  const c = await nomeRecusado();
  c.api.removerDocumentoAPublicar.mockReturnValue(of({ ok: true }));
  c.lista.relerNaFila.mockResolvedValueOnce(false);
  await c.servico.retirar('a');
  expect(c.servico.impedimentos()).toContain('Nome ainda não guardado.');
  await c.servico.guardarNomes();
  expect(c.servico.avisoDaLista()).toEqual([]);
  expect(c.servico.recusasPorDocumento().size).toBe(0);
  expect(c.servico.impedimentos()).toEqual([]);
});

it('mantém as recusas quando a retirada do anexo renomeado falha', async () => {
  const c = await nomeRecusado();
  c.api.removerDocumentoAPublicar.mockReturnValue(of(falha(404)));
  await c.servico.retirar('a');
  expect(c.servico.recusasPorDocumento().get('b')).toHaveLength(1);
  expect(c.servico.avisoDaLista()).toEqual(expect.arrayContaining(['Falha 422', 'Falha 404']));
});

it('mantém a falha e o impedimento ao retirar outro anexo', async () => {
  const c = await nomeRecusado();
  c.api.removerDocumentoAPublicar.mockReturnValue(of({ ok: true }));
  await c.servico.retirar('b');
  expect(c.servico.avisoDaLista()).toContain('Falha 422');
  expect(c.servico.impedimentos()).toContain('Nome ainda não guardado.');
});
