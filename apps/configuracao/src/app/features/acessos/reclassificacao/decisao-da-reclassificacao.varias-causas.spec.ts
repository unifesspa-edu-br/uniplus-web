import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFailure } from '@uniplus/shared-core/http';
import { CAUSAS_SEM_LUGAR_NA_TELA } from '../../../shared/formulario/recusas.testing';
import { recusaComCausas } from '../testes';
import {
  abrirReclassificacao,
  api,
  botao,
  caixaDe,
  manterComMotivo,
  presente,
} from './reclassificacao.testing';

const DO_MOTIVO = { field: 'Motivo', code: 'motivo_invalido', message: 'Motivo vago.' };
const DAS_CONCESSOES = [
  { field: 'concessoes', code: 'alvo_invalido', message: 'Concessões inválidas.' },
  { field: 'concessoes[0]', code: 'concessao_invalida', message: 'Primeira concessão inválida.' },
];
const ALVO_E_MOTIVO_SEM_CAMPO = [
  { code: 'uniplus.autorizacao.reclassificacao.alvo_invalido', message: 'Alvo inválido.' },
  { code: 'uniplus.autorizacao.reclassificacao.motivo_invalido', message: 'Motivo recusado.' },
];

const texto = (host: HTMLElement, seletor: string): string =>
  host.querySelector(seletor)?.textContent ?? '';

describe('decisão da reclassificação — várias causas na mesma recusa', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
  });

  it('com o diálogo aberto, marca o motivo e mostra no diálogo todas as demais causas', async () => {
    api.decidir.mockReturnValue(of(recusaComCausas([DO_MOTIVO, ...CAUSAS_SEM_LUGAR_NA_TELA])));
    const pagina = await abrirReclassificacao();

    await manterComMotivo(pagina);

    expect(texto(pagina.host, 'cfg-motivo-dialog .field__error').trim()).toBe('Motivo vago.');
    const geral = texto(pagina.host, 'cfg-motivo-dialog ui-alert');
    for (const causa of CAUSAS_SEM_LUGAR_NA_TELA) expect(geral).toContain(causa.message);
  });

  it('as concessões recusadas vão ao campo delas, e o motivo e as demais causas à ação', async () => {
    const causas = [...DAS_CONCESSOES, DO_MOTIVO, ...CAUSAS_SEM_LUGAR_NA_TELA];
    api.decidir.mockReturnValue(of(recusaComCausas(causas)));
    const pagina = await abrirReclassificacao();

    await manterComMotivo(pagina);

    const dasConcessoes = texto(pagina.host, '#cfg-decisao-concessoes-erro');
    for (const causa of DAS_CONCESSOES) expect(dasConcessoes).toContain(causa.message);
    const daAcao = texto(pagina.host, 'cfg-decisao-da-reclassificacao ui-alert');
    for (const causa of [DO_MOTIVO, ...CAUSAS_SEM_LUGAR_NA_TELA])
      expect(daAcao).toContain(causa.message);
  });

  it('com concessões recusadas, o motivo e a geral vão juntos à ação, sem o título', async () => {
    const geral = { code: 'uniplus.bloqueada', message: 'A operação está bloqueada.' };
    api.decidir.mockReturnValue(of(recusaComCausas([DAS_CONCESSOES[0], DO_MOTIVO, geral])));
    const pagina = await abrirReclassificacao();

    await manterComMotivo(pagina);

    expect(texto(pagina.host, '#cfg-decisao-concessoes-erro')).toContain('Concessões inválidas.');
    expect(texto(pagina.host, 'cfg-motivo-dialog .field__error')).toBe('');
    const daAcao = texto(pagina.host, 'cfg-decisao-da-reclassificacao ui-alert');
    expect(daAcao).toContain('Motivo vago. A operação está bloqueada.');
    expect(daAcao).not.toContain('Dados inválidos');
  });

  it('a decisão superada com causa nas concessões tira os botões de decidir', async () => {
    const problema = { type: 'x', title: 'Superada', status: 409, traceId: 'rastreio-1' };
    const code = 'uniplus.autorizacao.reclassificacao.superada';
    const superada = { ...problema, code, errors: [DAS_CONCESSOES[0], DO_MOTIVO] };
    api.decidir.mockReturnValue(of(apiFailure(superada, 409, new HttpHeaders())));
    const pagina = await abrirReclassificacao();

    await manterComMotivo(pagina);

    expect(pagina.host.textContent).toContain('Reclassificação substituída');
    expect(botao(pagina.host, 'Liberar as concessões')).toBeUndefined();
  });

  it('documento por ler com causa no motivo: motivo no campo e orientação no diálogo', async () => {
    const problema = { type: 'x', title: 'Não lido', status: 422, traceId: 'rastreio-1' };
    const code = 'uniplus.autorizacao.reclassificacao.documento_nao_lido';
    const naoLido = { ...problema, code, errors: [DO_MOTIVO] };
    api.decidir.mockReturnValue(of(apiFailure(naoLido, 422, new HttpHeaders())));
    const pagina = await abrirReclassificacao();

    await manterComMotivo(pagina);

    expect(texto(pagina.host, 'cfg-motivo-dialog .field__error').trim()).toBe('Motivo vago.');
    const geral = texto(pagina.host, 'cfg-motivo-dialog ui-alert');
    expect(geral).toContain('O documento instituidor ainda não foi lido.');
    expect(geral).toContain('Leia o documento de cada versão em uso');
  });

  it('o alvo e o motivo recusados sem campo aparecem juntos, com as causas de campo sem lugar', async () => {
    const causas = [...ALVO_E_MOTIVO_SEM_CAMPO, ...CAUSAS_SEM_LUGAR_NA_TELA];
    api.decidir.mockReturnValue(of(recusaComCausas(causas)));
    const pagina = await abrirReclassificacao();
    presente(caixaDe(pagina.host, 'Betina Teste')).click();
    await pagina.assentar();

    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();

    const daAcao = texto(pagina.host, 'cfg-decisao-da-reclassificacao ui-alert');
    for (const causa of causas) expect(daAcao).toContain(causa.message);
  });
});
