import { TestBed } from '@angular/core/testing';
import type { AnexoDoEditalDto } from '@uniplus/shared-data/selecao';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, expect, it } from 'vitest';

import {
  cenario,
  dto,
  falha,
  recusaPorNomeRepetido,
} from './alteracoes-da-lista-de-anexos.cenario.testing';

function errosIntercalados() {
  return [
    'anexos',
    'anexos[1].documentoId',
    'anexos[0].nome',
    'anexos[1].nome',
    'anexos[0].documentoId',
    'anexos[8].nome',
  ].map((field) => ({ field, code: 'x', message: field }));
}

beforeEach(() => TestBed.resetTestingModule());

it('não envia sem nome pendente ou quando a edição está bloqueada', async () => {
  const c = cenario();
  await c.servico.guardarNomes();
  c.mudar('a', 'novo');
  c.store.edicaoPermitida.set(false);
  await c.servico.guardarNomes();
  await c.servico.retirar('a');
  expect(c.api.definirAnexosDoEdital).not.toHaveBeenCalled();
  expect(c.api.removerDocumentoAPublicar).not.toHaveBeenCalled();
});

it('reúne alterações em um pedido e preserva nome digitado durante o pedido', async () => {
  const c = cenario();
  const resposta = new Subject<{ ok: true; data: AnexoDoEditalDto[] }>();
  c.api.definirAnexosDoEdital.mockReturnValue(resposta);
  c.mudar('a', 'novo');
  c.mudar('b', 'outro');
  const primeira = c.servico.guardarNomes();
  const segunda = c.servico.guardarNomes();
  expect(c.api.definirAnexosDoEdital).toHaveBeenCalledOnce();
  c.mudar('a', 'depois');
  resposta.next({ ok: true, data: [dto('a', 'novo'), dto('b', 'outro')] });
  await Promise.all([primeira, segunda]);
  expect(c.store.draft().publicacao.anexos[0].nome).toBe('depois');
  expect(c.servico.impedimentos()).toContain('Nome ainda não guardado.');
});

it('guarda todas as recusas em duas posições e na lista, mesmo intercaladas', async () => {
  const c = cenario();
  c.mudar('a', 'novo');
  c.api.definirAnexosDoEdital.mockReturnValue(of(falha(422, errosIntercalados())));
  await c.servico.guardarNomes();
  expect(c.servico.recusasPorDocumento().get('a')).toHaveLength(2);
  expect(c.servico.recusasPorDocumento().get('b')).toHaveLength(2);
  expect(c.servico.avisoDaLista()).toEqual(['Falha 422', 'anexos', 'anexos[8].nome']);
  c.mudar('a', 'outra');
  expect(c.servico.recusasPorDocumento().get('a')?.[0].aConferir).toBe(true);
  expect(c.lista.relerNaFila).toHaveBeenCalledOnce();
});

it.each([503, 403, 404, 413])('mantém nome e impede publicação após falha %i', async (status) => {
  const c = cenario();
  c.mudar('a', 'novo');
  c.api.definirAnexosDoEdital.mockReturnValue(of(falha(status)));
  await c.servico.guardarNomes();
  expect(c.store.draft().publicacao.anexos[0].nome).toBe('novo');
  expect(c.servico.impedimentos()).toContain('Nome ainda não guardado.');
  expect(c.lista.relerNaFila).toHaveBeenCalledOnce();
});

it('relê após falha de rede na gravação', async () => {
  const c = cenario();
  c.mudar('a', 'novo');
  c.api.definirAnexosDoEdital.mockReturnValue(throwError(() => new Error('rede')));
  await c.servico.guardarNomes();
  expect(c.lista.relerNaFila).toHaveBeenCalledOnce();
  expect(c.servico.impedimentos()).not.toEqual([]);
});

it('retira com 204 e expõe o item retirado para limpar a memória e anunciar', async () => {
  const c = cenario();
  c.api.removerDocumentoAPublicar.mockReturnValue(of({ ok: true, data: undefined, status: 204 }));
  const retirada = c.servico.retirar('a');
  expect(c.store.draft().publicacao.anexos[0].retirando).toBe(true);
  await retirada;
  expect(c.store.draft().publicacao.anexos.map((a) => a.id)).toEqual(['b']);
  expect(c.servico.retiradaConcluida()?.id).toBe('a');
  expect(c.servico.anuncio()).toBe('Anexo a retirado.');
  expect(c.lista.relerNaFila).toHaveBeenCalledOnce();
});

it.each([404, 409, 422])('mantém anexo e relê após recusa %i na retirada', async (status) => {
  const c = cenario();
  c.api.removerDocumentoAPublicar.mockReturnValue(of(falha(status)));
  await c.servico.retirar('a');
  expect(c.store.draft().publicacao.anexos[0].retirando).toBe(false);
  expect(c.servico.avisoDaLista()).toEqual([`Falha ${status}`]);
  expect(c.servico.impedimentos()).toEqual([]);
  expect(c.lista.relerNaFila).toHaveBeenCalledOnce();
});

it('limpa o aviso da retirada após nova tentativa bem-sucedida', async () => {
  const c = cenario();
  c.api.removerDocumentoAPublicar
    .mockReturnValueOnce(of(falha(409)))
    .mockReturnValueOnce(of({ ok: true }));
  await c.servico.retirar('a');
  expect(c.servico.avisoDaLista()).toContain('Falha 409');
  await c.servico.retirar('a');
  expect(c.servico.avisoDaLista()).toEqual([]);
});

it('mantém o anexo em falha de rede na retirada', async () => {
  const c = cenario();
  c.api.removerDocumentoAPublicar.mockReturnValue(throwError(() => new Error('rede')));
  await c.servico.retirar('a');
  expect(c.store.draft().publicacao.anexos).toHaveLength(2);
  expect(c.servico.avisoDaLista()).not.toEqual([]);
  expect(c.lista.relerNaFila).toHaveBeenCalledOnce();
});

it('retira localmente anexo sem documento e relê', async () => {
  const c = cenario();
  c.store.draft.update((d) => ({
    publicacao: { anexos: [{ ...d.publicacao.anexos[0], documentoAPublicarId: undefined }] },
  }));
  await c.servico.retirar('a');
  expect(c.api.removerDocumentoAPublicar).not.toHaveBeenCalled();
  expect(c.store.draft().publicacao.anexos).toEqual([]);
  expect(c.lista.relerNaFila).toHaveBeenCalledOnce();
});

it('descarta resposta após troca de processo', async () => {
  const c = cenario();
  const resposta = new Subject<{ ok: true; data: AnexoDoEditalDto[] }>();
  c.api.definirAnexosDoEdital.mockReturnValue(resposta);
  c.mudar('a', 'novo');
  const gravacao = c.servico.guardarNomes();
  c.store.geracao.set(2);
  c.store.draft.set({ publicacao: { anexos: [] } });
  resposta.next({ ok: true, data: [dto('a', 'novo')] });
  await gravacao;
  expect(c.store.draft().publicacao.anexos).toEqual([]);
  expect(c.servico.avisoDaLista()).toEqual([]);
});

it('limpa o aviso de falha 503 ao voltar ao nome gravado', async () => {
  const c = cenario();
  c.mudar('a', 'novo');
  c.api.definirAnexosDoEdital.mockReturnValue(of(falha(503)));
  await c.servico.guardarNomes();
  expect(c.servico.avisoDaLista()).toContain('Falha 503');
  c.mudar('a', 'a');
  await c.servico.guardarNomes();
  expect(c.servico.avisoDaLista()).toEqual([]);
});

it('recupera a falha ao voltar ao nome guardado após releitura', async () => {
  const c = cenario();
  c.mudar('a', 'novo');
  c.api.definirAnexosDoEdital.mockReturnValue(of(falha(503)));
  await c.servico.guardarNomes();
  c.mudar('a', 'a');
  c.lista.reler.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  await c.servico.guardarNomes();
  expect(c.servico.impedimentos()).toContain('Nome ainda não guardado.');
  await c.servico.guardarNomes();
  expect(c.servico.impedimentos()).toEqual([]);
  expect(c.api.definirAnexosDoEdital).toHaveBeenCalledOnce();
});

it('limpa o alerta e a recusa quando a gravação seguinte é aceita', async () => {
  const c = cenario();
  const recusa = recusaPorNomeRepetido();
  c.api.definirAnexosDoEdital
    .mockReturnValueOnce(of(recusa))
    .mockReturnValueOnce(of({ ok: true, data: [dto('a'), dto('b', 'novo')] }));
  c.mudar('b', 'a');
  await c.servico.guardarNomes();
  expect(c.servico.avisoDaLista()).toEqual(['Falha 422']);
  expect(c.servico.recusasPorDocumento().get('b')).toHaveLength(1);
  c.mudar('b', 'novo');
  await c.servico.guardarNomes();
  expect(c.servico.avisoDaLista()).toEqual([]);
  expect(c.servico.recusasPorDocumento().size).toBe(0);
});

it('mantém o alerta em nova recusa após reverter um de dois nomes alterados', async () => {
  const c = cenario();
  const recusa = recusaPorNomeRepetido();
  c.api.definirAnexosDoEdital.mockReturnValue(of(recusa));
  c.mudar('a', 'igual');
  c.mudar('b', 'igual');
  await c.servico.guardarNomes();
  c.mudar('a', 'a');
  await c.servico.guardarNomes();
  expect(c.api.definirAnexosDoEdital).toHaveBeenCalledTimes(2);
  expect(c.servico.avisoDaLista()).toEqual(['Falha 422']);
  expect(c.servico.recusasPorDocumento().get('b')?.[0].aConferir).toBe(false);
});

it('mantém alerta e recusa ao voltar ao nome gravado se a releitura falha', async () => {
  const c = cenario();
  c.api.definirAnexosDoEdital.mockReturnValue(of(recusaPorNomeRepetido()));
  c.mudar('b', 'a');
  await c.servico.guardarNomes();
  c.mudar('b', 'b');
  c.lista.reler.mockResolvedValueOnce(false);
  await c.servico.guardarNomes();
  expect(c.servico.avisoDaLista()).toEqual(['Falha 422']);
  expect(c.servico.recusasPorDocumento().get('b')).toHaveLength(1);
  expect(c.api.definirAnexosDoEdital).toHaveBeenCalledOnce();
});

it('libera após retirar o único anexo com nome pendente e reler', async () => {
  const c = cenario();
  c.mudar('a', 'novo');
  c.api.definirAnexosDoEdital.mockReturnValue(of(falha(503)));
  c.api.removerDocumentoAPublicar.mockReturnValue(of({ ok: true }));
  await c.servico.guardarNomes();
  await c.servico.retirar('a');
  expect(c.servico.impedimentos()).toEqual([]);
  expect(c.lista.relerNaFila).toHaveBeenCalledTimes(2);
  expect(c.lista.reler).not.toHaveBeenCalled();
});

it('mantém o bloqueio se a leitura após retirada falha e permite recuperar', async () => {
  const c = cenario();
  c.mudar('a', 'novo');
  c.api.definirAnexosDoEdital.mockReturnValue(of(falha(503)));
  c.api.removerDocumentoAPublicar.mockReturnValue(of({ ok: true }));
  c.lista.relerNaFila.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  await c.servico.guardarNomes();
  await c.servico.retirar('a');
  expect(c.servico.impedimentos()).toContain('Nome ainda não guardado.');
  await c.servico.guardarNomes();
  expect(c.servico.impedimentos()).toEqual([]);
  expect(c.lista.relerNaFila).toHaveBeenCalledTimes(2);
  expect(c.lista.reler).toHaveBeenCalledOnce();
});

it('inclui no aviso as recusas de documento que deixou de existir em ordem', async () => {
  const c = cenario();
  c.mudar('a', 'novo');
  c.api.definirAnexosDoEdital.mockReturnValue(of(falha(422, errosIntercalados())));
  await c.servico.guardarNomes();
  c.store.draft.update((d) => ({ publicacao: { anexos: d.publicacao.anexos.slice(0, 1) } }));
  expect(c.servico.avisoDaLista()).toEqual([
    'Falha 422',
    'anexos',
    'anexos[1].documentoId',
    'anexos[1].nome',
    'anexos[8].nome',
  ]);
});
