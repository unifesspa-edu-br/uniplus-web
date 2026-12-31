import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { PresencaNaSessaoDto } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DIALOGO,
  PERMITIDA,
  RESUMO_COM_MOTIVO,
  abrir,
  escolher,
  enviar,
  pedido,
} from './registro-de-presenca.testing';
import {
  assentar,
  clicar,
  montar,
  pedidoDoResumo,
  recusar,
  responder,
  responderReleitura,
  sessaoPresencial,
} from './sessoes-da-banca.testing';

afterEach(() => {
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

describe('escolhas de presença', () => {
  it('informa a leitura dos motivos enquanto o resumo está pendente', async () => {
    const montagem = await montar();
    await responderReleitura(montagem, {
      sessoes: [sessaoPresencial({ registrarPresenca: PERMITIDA, registrarFalta: PERMITIDA })],
    });
    await clicar(montagem.tela, 'Registrar presença');
    expect(document.querySelector(DIALOGO)?.textContent).toContain('Lendo os motivos de falta.');
    pedidoDoResumo(montagem.http).flush(RESUMO_COM_MOTIVO);
    await assentar(montagem.tela);
    expect(document.querySelector(`${DIALOGO} input[value="FALTA"]`)).not.toBeNull();
  });

  it('refaz a leitura sem perder a escolha nem o foco após uma falha', async () => {
    const montagem = await montar();
    recusar(pedidoDoResumo(montagem.http), 500);
    await responderReleitura(montagem, {
      sessoes: [sessaoPresencial({ registrarPresenca: PERMITIDA, registrarFalta: PERMITIDA })],
    });
    await clicar(montagem.tela, 'Registrar presença');
    expect(document.querySelector(DIALOGO)?.textContent).toContain(
      'Não foi possível ler os motivos de falta. Por enquanto, só é possível registrar a presença.',
    );
    await escolher(montagem, 0, 'PRESENTE');
    const botao = Array.from(
      document.querySelectorAll<HTMLButtonElement>(`${DIALOGO} button`),
    ).find((item) => item.textContent?.trim() === 'Tentar de novo');
    if (!botao) throw new Error('Botão de nova leitura não encontrado.');
    botao.focus();
    botao.click();
    await assentar(montagem.tela);
    expect(document.activeElement).toBe(botao);
    pedidoDoResumo(montagem.http).flush(RESUMO_COM_MOTIVO);
    await assentar(montagem.tela);
    expect(document.activeElement).toBe(botao);
    expect(
      document.querySelector<HTMLInputElement>(`${DIALOGO} input[value="PRESENTE"]`)?.checked,
    ).toBe(true);
    expect(document.querySelector(`${DIALOGO} input[value="FALTA"]`)).not.toBeNull();
  });

  it('permite nova leitura quando a chamada não consta no resumo', async () => {
    const montagem = await montar();
    await responder(montagem, {
      sessoes: [sessaoPresencial({ registrarPresenca: PERMITIDA, registrarFalta: PERMITIDA })],
      resumo: { chamadas: [] },
    });
    await clicar(montagem.tela, 'Registrar presença');
    expect(document.querySelector(DIALOGO)?.textContent).toContain(
      'Não foi possível ler os motivos de falta.',
    );
    await clicar(montagem.tela, 'Tentar de novo', DIALOGO);
    pedidoDoResumo(montagem.http).flush(RESUMO_COM_MOTIVO);
    await assentar(montagem.tela);
    expect(document.querySelector(`${DIALOGO} input[value="FALTA"]`)).not.toBeNull();
  });

  it('limpa somente a pessoa escolhida e devolve o foco ao primeiro campo', async () => {
    const sessao = sessaoPresencial({ registrarPresenca: PERMITIDA, registrarFalta: PERMITIDA });
    const montagem = await abrir({
      ...sessao,
      participantes: [
        { ...sessao.participantes[0], nome: 'Pessoa de Exemplo' },
        sessao.participantes[1],
      ],
    });
    await escolher(montagem, 0, 'FALTA');
    const motivo = document.querySelector<HTMLSelectElement>(`${DIALOGO} select`);
    if (!motivo) throw new Error('Campo de motivo não encontrado.');
    motivo.value = 'm1';
    motivo.dispatchEvent(new Event('change'));
    await escolher(montagem, 1, 'PRESENTE');
    const botao = document.querySelector<HTMLButtonElement>(
      `${DIALOGO} button[aria-label^="Limpar escolha"]`,
    );
    expect(botao?.getAttribute('aria-label')).toContain('20270000123');
    expect(botao?.getAttribute('aria-label')).toContain('Pessoa de Exemplo');
    botao?.click();
    await assentar(montagem.tela);
    const campos = document.querySelectorAll<HTMLInputElement>(
      `${DIALOGO} input[value="PRESENTE"]`,
    );
    expect(document.activeElement).toBe(campos[0]);
    expect(campos[0].checked).toBe(false);
    expect(campos[1].checked).toBe(true);
    await escolher(montagem, 0, 'FALTA');
    expect(document.querySelector<HTMLSelectElement>(`${DIALOGO} select`)?.value).not.toBe('m1');
    await escolher(montagem, 0, 'PRESENTE');
    document
      .querySelector<HTMLButtonElement>(`${DIALOGO} button[aria-label^="Limpar escolha"]`)
      ?.click();
    await enviar(montagem);
    expect(pedido(montagem).request.body.registros).toEqual([
      { participacaoId: 'x2', situacao: 'PRESENTE' },
    ]);
  });

  it('mantém a escolha durante o envio e quando o resultado é incerto', async () => {
    const montagem = await abrir();
    await escolher(montagem, 0, 'PRESENTE');
    await enviar(montagem);
    const botao = document.querySelector<HTMLButtonElement>(
      `${DIALOGO} button[aria-label^="Limpar escolha"]`,
    );
    botao?.click();
    expect(
      document.querySelector<HTMLInputElement>(`${DIALOGO} input[value="PRESENTE"]`)?.checked,
    ).toBe(true);
    pedido(montagem).error(new ProgressEvent('error'));
    await assentar(montagem.tela);
    botao?.click();
    expect(
      document.querySelector<HTMLInputElement>(`${DIALOGO} input[value="PRESENTE"]`)?.checked,
    ).toBe(true);
  });

  it('permite voltar ao registro gravado e dá prioridade à justificativa vazia', async () => {
    const sessao = sessaoPresencial({ registrarPresenca: PERMITIDA, registrarFalta: PERMITIDA });
    const presenca = {
      situacao: { codigo: 'FALTA' as PresencaNaSessaoDto['situacao']['codigo'], rotulo: 'Falta' },
      motivo: { id: 'm1', descricao: 'Motivo de exemplo' },
      registradaEm: '2027-02-03T12:00:00Z',
      corrigida: false,
    };
    const montagem = await abrir({
      ...sessao,
      participantes: [{ ...sessao.participantes[0], presenca }, sessao.participantes[1]],
    });
    await escolher(montagem, 0, 'PRESENTE');
    await escolher(montagem, 0, 'FALTA');
    await enviar(montagem);
    expect(document.querySelector(DIALOGO)?.textContent).toContain(
      'Escolha pelo menos uma alteração',
    );
    await escolher(montagem, 0, 'PRESENTE');
    const campo = document.querySelector<HTMLTextAreaElement>(`${DIALOGO} textarea`);
    if (!campo) throw new Error('Campo de justificativa não encontrado.');
    campo.value = 'Justificativa informada.';
    campo.dispatchEvent(new Event('input'));
    await assentar(montagem.tela);
    await enviar(montagem);
    recusar(pedido(montagem), 422, {
      errors: [
        { field: 'justificativaDaCorrecao', code: 'teste', message: 'Justificativa recusada.' },
      ],
    });
    await assentar(montagem.tela);
    campo.value = '';
    campo.dispatchEvent(new Event('input'));
    await assentar(montagem.tela);
    await enviar(montagem);
    expect(
      document.getElementById(campo.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toContain('Informe a justificativa da correção.');
  });
});
