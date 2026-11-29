import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFailure, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  abrirReclassificacao,
  api,
  botao,
  caixaDe,
  manterComMotivo,
  notificacoes,
  presente,
  type PaginaDaReclassificacao,
} from './reclassificacao.testing';

const DO_MOTIVO = { field: 'motivo', code: 'motivo_invalido', message: 'Motivo vago.' };
const DAS_CONCESSOES = { field: 'concessoes', code: 'alvo', message: 'Concessões inválidas.' };
const GERAL = { code: 'uniplus.bloqueada', message: 'A operação está bloqueada.' };
const DOCUMENTO_NAO_LIDO = 'uniplus.autorizacao.reclassificacao.documento_nao_lido';

/** A falha de servidor (500) com o código e as causas dados. */
function falhaDoServidor(code: string, errors?: ProblemDetails['errors']): ProblemDetails {
  return { type: 'x', title: 'Falha', status: 500, code, traceId: 'rastreio-1', errors };
}

function responderCom(problema: ProblemDetails): void {
  api.decidir.mockReturnValue(of(apiFailure(problema, 500, new HttpHeaders())));
}

async function liberarBetina(pagina: PaginaDaReclassificacao): Promise<void> {
  presente(caixaDe(pagina.host, 'Betina Teste')).click();
  await pagina.assentar();
  presente(botao(pagina.host, 'Liberar as concessões')).click();
  await pagina.assentar();
}

/** O texto do elemento com quebras e espaços seguidos juntados num espaço; vazio fora da tela. */
const texto = (host: HTMLElement, seletor: string): string =>
  [...(host.querySelector(seletor)?.textContent ?? '')]
    .map((letra) => (letra.trim() === '' ? ' ' : letra))
    .join('')
    .split(' ')
    .filter((parte) => parte !== '')
    .join(' ');

const ALERTA_DO_DIALOGO = 'cfg-motivo-dialog ui-alert .alert__msg';
const ERRO_DO_MOTIVO = 'cfg-motivo-dialog .field__error';
const ALERTA_DA_ACAO = 'cfg-decisao-da-reclassificacao ui-alert .alert__msg';

describe('decisão da reclassificação — falha de servidor', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
  });

  it('com o diálogo aberto e causa no motivo, marca o motivo e mostra só a causa geral', async () => {
    responderCom(falhaDoServidor('uniplus.erro_interno', [DO_MOTIVO, GERAL]));
    const pagina = await abrirReclassificacao();

    await manterComMotivo(pagina);

    expect(texto(pagina.host, ERRO_DO_MOTIVO)).toBe('Motivo vago.');
    expect(texto(pagina.host, ALERTA_DO_DIALOGO)).toBe('A operação está bloqueada.');
  });

  it('com o diálogo aberto e só causa no motivo, marca o motivo sem texto geral', async () => {
    responderCom(falhaDoServidor('uniplus.erro_interno', [DO_MOTIVO]));
    const pagina = await abrirReclassificacao();

    await manterComMotivo(pagina);

    expect(texto(pagina.host, ERRO_DO_MOTIVO)).toBe('Motivo vago.');
    expect(pagina.host.querySelector('cfg-motivo-dialog ui-alert')).toBeNull();
  });

  it('com duas causas no motivo, marca só a primeira', async () => {
    const outra = { field: 'motivo', code: 'motivo_curto', message: 'Motivo curto.' };
    responderCom(falhaDoServidor('uniplus.erro_interno', [DO_MOTIVO, outra]));
    const pagina = await abrirReclassificacao();

    await manterComMotivo(pagina);

    expect(texto(pagina.host, ERRO_DO_MOTIVO)).toBe('Motivo vago.');
  });

  it('com o diálogo fechado, mostra junto à ação só a causa geral e notifica', async () => {
    const problema = falhaDoServidor('uniplus.erro_interno', [DO_MOTIVO, GERAL]);
    responderCom(problema);
    const pagina = await abrirReclassificacao();

    await liberarBetina(pagina);

    expect(texto(pagina.host, ALERTA_DA_ACAO)).toBe('A operação está bloqueada.');
    expect(notificacoes.errorFromProblem).toHaveBeenCalledWith(problema, { title: 'Falha' });
  });

  it('mantém a mensagem de outro catálogo de acesso na falha 5xx', async () => {
    const problema = falhaDoServidor('uniplus.autorizacao.pedido.anexo_invalido');
    responderCom(problema);
    const pagina = await abrirReclassificacao();

    await liberarBetina(pagina);

    expect(texto(pagina.host, ALERTA_DA_ACAO)).toBe(problema.title);
    expect(notificacoes.errorFromProblem).toHaveBeenCalledWith(problema, {
      title: problema.title,
    });
  });

  it('não exibe o detalhe da API depois da causa geral para código desconhecido', async () => {
    const problema = {
      ...falhaDoServidor('uniplus.erro_interno', [GERAL]),
      detail: 'Tente mais tarde.',
    };
    responderCom(problema);
    const pagina = await abrirReclassificacao();

    await liberarBetina(pagina);

    expect(texto(pagina.host, ALERTA_DA_ACAO)).toBe(GERAL.message);
    expect(texto(pagina.host, ALERTA_DA_ACAO)).not.toContain(problema.detail);
  });

  it('o documento por ler na falha de servidor mostra o título da API e leva às versões', async () => {
    responderCom({
      ...falhaDoServidor(DOCUMENTO_NAO_LIDO),
      title: 'O documento instituidor ainda não foi lido.',
    });
    const pagina = await abrirReclassificacao();

    await liberarBetina(pagina);

    expect(texto(pagina.host, ALERTA_DA_ACAO)).toBe('O documento instituidor ainda não foi lido.');
    expect(document.activeElement?.id).toBe('cfg-versoes-em-uso');
  });

  it('a causa nas concessões não marca o campo e a causa geral vai ao diálogo', async () => {
    const problema = falhaDoServidor('uniplus.erro_interno', [DAS_CONCESSOES, GERAL]);
    responderCom(problema);
    const pagina = await abrirReclassificacao();

    await manterComMotivo(pagina);

    expect(texto(pagina.host, ALERTA_DO_DIALOGO)).toBe('A operação está bloqueada.');
    expect(pagina.host.querySelector('#cfg-decisao-concessoes-erro')).toBeNull();
    expect(notificacoes.errorFromProblem).toHaveBeenCalledWith(problema, { title: 'Falha' });
  });
});
