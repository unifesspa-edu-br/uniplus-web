import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';

import {
  ACOES,
  URL_DA_BANCA,
  assentar,
  clicar,
  marcar,
  montar,
  pedidoDeAgendar,
  preencherPresencial,
  recusar,
  responder,
  sessaoPresencial,
  texto,
  type Montagem,
} from './sessoes-da-banca.testing';

const DIALOGO = 'dialog[open]';
const CODIGO = 'uniplus.selecao.sessao_da_banca.motivo_da_remarcacao_invalido';

afterEach(() => {
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

async function abrir(tipo: 'agendar' | 'incluir', outraSessao = false): Promise<Montagem> {
  const montagem = await montar();
  const origem = sessaoPresencial({ acoes: ACOES });
  const pessoa = {
    ...origem.participantes[0],
    remarcar: { permitida: true, exigeMotivoDaRemarcacao: true },
  };
  const destino = sessaoPresencial({ id: 's9', participantes: [], acoes: ACOES });
  const outraPessoa = {
    ...origem.participantes[1],
    remarcar: { permitida: true, exigeMotivoDaRemarcacao: true },
  };
  await responder(montagem, {
    sessoes: [
      { ...origem, participantes: [pessoa, outraPessoa] },
      destino,
      ...(outraSessao ? [sessaoPresencial({ id: 's10', participantes: [], acoes: ACOES })] : []),
    ],
  });
  await marcar(montagem.tela, '20270000123');
  if (tipo === 'agendar') {
    await clicar(montagem.tela, 'Agendar sessão');
    preencherPresencial(montagem);
  } else {
    const botoes = [...document.querySelectorAll<HTMLButtonElement>('button')].filter(
      (botao) => botao.textContent?.trim().split(',')[0] === 'Incluir pessoas',
    );
    botoes[1].click();
    await assentar(montagem.tela);
  }
  return montagem;
}

async function enviar(montagem: Montagem, tipo: 'agendar' | 'incluir'): Promise<void> {
  await clicar(montagem.tela, tipo === 'agendar' ? 'Agendar sessão' : 'Incluir', DIALOGO);
}

function pedido(montagem: Montagem, tipo: 'agendar' | 'incluir') {
  if (tipo === 'agendar') return pedidoDeAgendar(montagem);
  return montagem.http.expectOne((req) => req.url === `${URL_DA_BANCA}/sessoes/s9/participantes`);
}

function preencherMotivo(valor: string): void {
  const campo = document.querySelector<HTMLTextAreaElement>(`${DIALOGO} textarea`);
  if (!campo) throw new Error('Não há motivo da remarcação no diálogo.');
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
}

describe.each(['agendar', 'incluir'] as const)('motivo ao %s', (tipo) => {
  it('mantém o motivo para as mesmas pessoas em outra ordem', async () => {
    const montagem = await abrir(tipo);
    await clicar(montagem.tela, 'Cancelar', DIALOGO);
    await marcar(montagem.tela, '20270000456');
    if (tipo === 'agendar') await clicar(montagem.tela, 'Agendar sessão');
    else {
      const botoes = [...document.querySelectorAll<HTMLButtonElement>('button')].filter(
        (botao) => botao.textContent?.trim().split(',')[0] === 'Incluir pessoas',
      );
      botoes[1].click();
      await assentar(montagem.tela);
    }
    preencherMotivo('Motivo informado.');
    await clicar(montagem.tela, 'Cancelar', DIALOGO);
    await marcar(montagem.tela, '20270000123');
    await marcar(montagem.tela, '20270000123');
    if (tipo === 'agendar') await clicar(montagem.tela, 'Agendar sessão');
    else {
      const botoes = [...document.querySelectorAll<HTMLButtonElement>('button')].filter(
        (botao) => botao.textContent?.trim().split(',')[0] === 'Incluir pessoas',
      );
      botoes[1].click();
      await assentar(montagem.tela);
    }
    expect(document.querySelector<HTMLTextAreaElement>(`${DIALOGO} textarea`)?.value).toBe(
      'Motivo informado.',
    );
  });

  it('limpa o motivo e a conferência ao acrescentar uma pessoa', async () => {
    const montagem = await abrir(tipo);
    await enviar(montagem, tipo);
    preencherMotivo('Motivo informado.');
    await clicar(montagem.tela, 'Cancelar', DIALOGO);
    await marcar(montagem.tela, '20270000456');
    if (tipo === 'agendar') await clicar(montagem.tela, 'Agendar sessão');
    else {
      const botoes = [...document.querySelectorAll<HTMLButtonElement>('button')].filter(
        (botao) => botao.textContent?.trim().split(',')[0] === 'Incluir pessoas',
      );
      botoes[1].click();
      await assentar(montagem.tela);
    }
    const campo = document.querySelector<HTMLTextAreaElement>(`${DIALOGO} textarea`);
    expect(campo?.value).toBe('');
    expect(campo?.getAttribute('aria-invalid')).not.toBe('true');
  });

  it('limpa o motivo e a conferência ao escolher outra pessoa', async () => {
    const montagem = await abrir(tipo);
    await enviar(montagem, tipo);
    preencherMotivo('Motivo da primeira pessoa.');
    await clicar(montagem.tela, 'Cancelar', DIALOGO);
    await marcar(montagem.tela, '20270000123');
    await marcar(montagem.tela, '20270000456');
    if (tipo === 'agendar') await clicar(montagem.tela, 'Agendar sessão');
    else {
      const botoes = [...document.querySelectorAll<HTMLButtonElement>('button')].filter(
        (botao) => botao.textContent?.trim().split(',')[0] === 'Incluir pessoas',
      );
      botoes[1].click();
      await assentar(montagem.tela);
    }
    const campo = document.querySelector<HTMLTextAreaElement>(`${DIALOGO} textarea`);
    expect(campo?.value).toBe('');
    expect(campo?.getAttribute('aria-invalid')).not.toBe('true');
  });

  it('retoma o motivo do envio sem confirmação ao reabrir', async () => {
    const montagem = await abrir(tipo);
    preencherMotivo('Motivo informado.');
    await enviar(montagem, tipo);
    const primeiro = pedido(montagem, tipo);
    recusar(primeiro, 503);
    await assentar(montagem.tela);
    await clicar(montagem.tela, 'Cancelar', DIALOGO);
    if (tipo === 'agendar') await clicar(montagem.tela, 'Agendar sessão');
    else {
      const botoes = [...document.querySelectorAll<HTMLButtonElement>('button')].filter(
        (botao) => botao.textContent?.trim().split(',')[0] === 'Incluir pessoas',
      );
      botoes[1].click();
      await assentar(montagem.tela);
    }
    expect(document.querySelector<HTMLTextAreaElement>(`${DIALOGO} textarea`)?.value).toBe(
      'Motivo informado.',
    );
    await clicar(montagem.tela, 'Repetir envio', DIALOGO);
    expect(pedido(montagem, tipo).request.body).toEqual(primeiro.request.body);
  });

  it('exige o motivo e o envia com a pessoa remarcada', async () => {
    const montagem = await abrir(tipo);
    await enviar(montagem, tipo);
    expect(texto(montagem.tela)).toContain('Informe o motivo da remarcação.');
    montagem.http.expectNone((req) => req.method === 'POST');
    preencherMotivo('  Motivo informado.  ');
    await enviar(montagem, tipo);
    expect(pedido(montagem, tipo).request.body).toMatchObject({
      motivoDaRemarcacao: '  Motivo informado.  ',
      participantes: [{ convocacaoId: 'v1', participacaoAnteriorId: 'x1' }],
    });
  });

  it('mostra a recusa junto ao campo e mantém o texto na reabertura', async () => {
    const montagem = await abrir(tipo);
    preencherMotivo('Motivo informado.');
    await enviar(montagem, tipo);
    recusar(pedido(montagem, tipo), 422, {
      errors: [{ field: 'motivoDaRemarcacao', code: CODIGO, message: 'Motivo recusado.' }],
    });
    await assentar(montagem.tela);
    expect(document.querySelector('sel-motivo-da-remarcacao')?.textContent).toContain(
      'Motivo recusado.',
    );
    await clicar(montagem.tela, 'Cancelar', DIALOGO);
    if (tipo === 'agendar') await clicar(montagem.tela, 'Agendar sessão');
    else {
      const botoes = [...document.querySelectorAll<HTMLButtonElement>('button')].filter(
        (botao) => botao.textContent?.trim().split(',')[0] === 'Incluir pessoas',
      );
      botoes[1].click();
      await assentar(montagem.tela);
    }
    expect(document.querySelector<HTMLTextAreaElement>(`${DIALOGO} textarea`)?.value).toBe(
      'Motivo informado.',
    );
  });

  it('repete o mesmo corpo quando não há resposta', async () => {
    const montagem = await abrir(tipo);
    preencherMotivo('Motivo informado.');
    await enviar(montagem, tipo);
    const primeiro = pedido(montagem, tipo);
    recusar(primeiro, 503);
    await assentar(montagem.tela);
    await clicar(montagem.tela, 'Repetir envio', DIALOGO);
    expect(pedido(montagem, tipo).request.body).toEqual(primeiro.request.body);
  });

  it('mostra a remarcação impedida no resumo', async () => {
    const montagem = await abrir(tipo);
    preencherMotivo('Motivo informado.');
    await enviar(montagem, tipo);
    recusar(pedido(montagem, tipo), 422, {
      code: 'uniplus.selecao.sessao_da_banca.remarcacao_impedida',
      detail: 'Remarcação impedida.',
    });
    await assentar(montagem.tela);
    expect(document.querySelector(`${DIALOGO} ui-recusa-no-dialogo`)?.textContent).toContain(
      'Remarcação impedida.',
    );
  });

  it('ao tirar quem exige, não mostra nem envia o motivo', async () => {
    const montagem = await abrir(tipo);
    preencherMotivo('Motivo informado.');
    await clicar(montagem.tela, 'Cancelar', DIALOGO);
    await marcar(montagem.tela, '20270000123');
    await marcar(montagem.tela, '20270000111');
    if (tipo === 'agendar') {
      await clicar(montagem.tela, 'Agendar sessão');
      preencherPresencial(montagem);
    } else {
      const botoes = [...document.querySelectorAll<HTMLButtonElement>('button')].filter(
        (botao) => botao.textContent?.trim().split(',')[0] === 'Incluir pessoas',
      );
      botoes[1].click();
      await assentar(montagem.tela);
    }
    expect(document.querySelector(`${DIALOGO} textarea`)).toBeNull();
    await enviar(montagem, tipo);
    expect(pedido(montagem, tipo).request.body).not.toHaveProperty('motivoDaRemarcacao');
  });
});

it('limpa o motivo e a conferência ao incluir as mesmas pessoas em outra sessão', async () => {
  const montagem = await abrir('incluir', true);
  await enviar(montagem, 'incluir');
  preencherMotivo('Motivo informado.');
  await clicar(montagem.tela, 'Cancelar', DIALOGO);
  const botoes = [...document.querySelectorAll<HTMLButtonElement>('button')].filter(
    (botao) => botao.textContent?.trim().split(',')[0] === 'Incluir pessoas',
  );
  botoes[2].click();
  await assentar(montagem.tela);
  const campo = document.querySelector<HTMLTextAreaElement>(`${DIALOGO} textarea`);
  expect(campo?.value).toBe('');
  expect(campo?.getAttribute('aria-invalid')).not.toBe('true');
});
