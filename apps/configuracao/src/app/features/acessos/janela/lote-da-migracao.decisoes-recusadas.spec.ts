import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { recusa } from '../testes';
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
