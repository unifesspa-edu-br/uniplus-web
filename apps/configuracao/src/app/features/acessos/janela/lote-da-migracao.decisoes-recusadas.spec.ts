import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAUSAS_SEM_LUGAR_NA_TELA } from '../../../shared/formulario/recusas.testing';
import { recusa, recusaComCausas } from '../testes';
import { itemDaJanela, janelaDeMigracao } from './janela.testing';
import { abrirJanela, api, botao, presente } from './pagina-da-janela.testing';

/** A recusa 422 da API com a causa que aponta o campo `decisoes`. */
const recusaDasDecisoes = () => ({
  ...recusa('uniplus.validacao.obrigatorio', 422),
  problem: {
    type: 'x',
    title: 'Dados inválidos',
    status: 422,
    code: 'uniplus.validacao.obrigatorio',
    traceId: '',
    errors: [
      {
        field: 'decisoes',
        code: 'uniplus.validacao.obrigatorio',
        message: 'Informe as decisões de todas as concessões.',
      },
    ],
  },
});

describe('lote da revisão das concessões — recusa do campo decisoes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    document.body.innerHTML = '';
  });

  it('mostra a mensagem da recusa em alerta, ligado ao botão de enviar as decisões', async () => {
    api.enviarLote.mockReturnValue(of(recusaDasDecisoes()));
    const { host, assentar } = await abrirJanela(janelaDeMigracao({ itens: [itemDaJanela()] }));
    presente(botao(host, 'Aprovar todas')).click();
    await assentar();

    presente(botao(host, 'Enviar as decisões')).click();
    await assentar();

    const envio = presente(botao(host, 'Enviar as decisões'));
    const alerta = presente(host.querySelector<HTMLElement>('[role="alert"]'));
    expect(alerta.textContent).toContain('Informe as decisões de todas as concessões.');
    expect(envio.getAttribute('aria-describedby')).toBe(alerta.closest('[id]')?.id);
    expect(host.querySelector('.alert--danger .alert__title')?.textContent?.trim()).toBe(
      'Não foi possível enviar as decisões',
    );
  });

  it('sem resposta ao enviar as decisões, o aviso não afirma que o envio falhou', async () => {
    api.enviarLote.mockReturnValue(of(recusa('uniplus.client.network_error', 0)));
    const { host, assentar } = await abrirJanela(janelaDeMigracao({ itens: [itemDaJanela()] }));
    presente(botao(host, 'Aprovar todas')).click();
    await assentar();

    presente(botao(host, 'Enviar as decisões')).click();
    await assentar();

    expect(host.querySelector('.alert--danger .alert__title')?.textContent?.trim()).toBe(
      'Sem resposta do servidor',
    );
  });

  it('mostra no alerta do envio todas as causas da recusa, de campo, de item e sem campo', async () => {
    const causas = [
      { field: 'decisoes', code: 'obrigatorio', message: 'Informe as decisões.' },
      { field: 'decisoes[0].concessaoId', code: 'inexistente', message: 'Concessão inexistente.' },
      ...CAUSAS_SEM_LUGAR_NA_TELA,
    ];
    api.enviarLote.mockReturnValue(of(recusaComCausas(causas)));
    const { host, assentar } = await abrirJanela(janelaDeMigracao({ itens: [itemDaJanela()] }));
    presente(botao(host, 'Aprovar todas')).click();
    await assentar();

    presente(botao(host, 'Enviar as decisões')).click();
    await assentar();

    const alerta = presente(host.querySelector<HTMLElement>('[role="alert"]')).textContent;
    for (const causa of causas) expect(alerta).toContain(causa.message);
  });

  it('envia a lista de decisões, nunca nula, mesmo sem concessão a decidir', async () => {
    api.enviarLote.mockReturnValue(of(recusaDasDecisoes()));
    const { host, assentar } = await abrirJanela(
      janelaDeMigracao({ itens: [itemDaJanela({ ehDoLeitor: true })] }),
    );

    presente(botao(host, 'Enviar as decisões')).click();
    await assentar();

    const corpo = api.enviarLote.mock.calls[0]?.[1];
    expect(corpo).toEqual({ decisoes: [], confirmacaoDeExclusao: false });
  });
});
