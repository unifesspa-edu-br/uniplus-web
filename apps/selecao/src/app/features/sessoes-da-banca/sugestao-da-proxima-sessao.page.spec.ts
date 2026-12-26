import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ACOES,
  DUAS_BANCAS,
  URL_DA_BANCA,
  abrirAgendamento,
  assentar,
  clicar,
  enviarAgendamento,
  irParaAOutraBanca,
  marcar,
  pedidoDeAgendar,
  preencher,
  preencherPresencial,
  recusar,
  responderReleitura,
  sessaoPresencial,
  type Montagem,
} from './sessoes-da-banca.testing';

const DIALOGO = 'dialog[open]';
const GRAVADA = { id: 's9', versaoDaSessao: 1 };
const AJUDA = 'Horário sugerido a partir do término da sessão anterior. Você pode mudar.';
const SUGERIDOS = ['2027-02-03T09:30', '2027-02-03T10:00', 'Sala 2'];
const VAZIOS = ['', '', ''];
const OUTRA_PESSOA = '20270000222';

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

/** Início, término e local, como o diálogo os mostra. */
function preenchidos(): string[] {
  const campos = Array.from(document.querySelectorAll(`${DIALOGO} label.field`));
  return campos.map((campo) => campo.querySelector('input')?.value ?? '');
}

function textoDoDialogo(): string {
  return document.querySelector(DIALOGO)?.textContent?.replace(/\s+/g, ' ') ?? '';
}

async function gravar(montagem: Montagem): Promise<void> {
  pedidoDeAgendar(montagem).flush(GRAVADA);
  await assentar(montagem.tela);
}

async function agendarAPrimeira(sessoes = [sessaoPresencial()]): Promise<Montagem> {
  const montagem = await abrirAgendamento('20270000111', DUAS_BANCAS);
  preencherPresencial(montagem);
  await enviarAgendamento(montagem);
  await gravar(montagem);
  await responderReleitura(montagem, { sessoes });
  return montagem;
}

async function abrirASeguinte({ tela }: Montagem): Promise<void> {
  await marcar(tela, OUTRA_PESSOA);
  await clicar(tela, 'Agendar sessão');
}

async function ficarSemResposta(montagem: Montagem): Promise<void> {
  await enviarAgendamento(montagem);
  recusar(pedidoDeAgendar(montagem), 503);
  await assentar(montagem.tela);
}

describe('agenda das sessões: horário sugerido', () => {
  it('diz que o horário foi sugerido, sem deixar de dizer o primeiro dia permitido', async () => {
    const montagem = await abrirAgendamento();
    expect(textoDoDialogo()).not.toContain(AJUDA);
    preencherPresencial(montagem);
    await enviarAgendamento(montagem);
    await gravar(montagem);
    await responderReleitura(montagem);

    await abrirASeguinte(montagem);

    expect(textoDoDialogo()).toContain(`Primeiro dia em que se pode agendar: 03/02/2027. ${AJUDA}`);
  });

  it('depois do envio repetido, sugere a partir do pedido aceito', async () => {
    const montagem = await abrirAgendamento();
    preencherPresencial(montagem);
    await ficarSemResposta(montagem);
    await clicar(montagem.tela, 'Repetir envio', DIALOGO);
    await gravar(montagem);
    await responderReleitura(montagem);

    await abrirASeguinte(montagem);

    expect(preenchidos()).toEqual(SUGERIDOS);
  });

  it('ao reabrir um envio sem confirmação, não o chama de sugestão', async () => {
    const montagem = await agendarAPrimeira();
    await abrirASeguinte(montagem);
    await ficarSemResposta(montagem);
    await clicar(montagem.tela, 'Cancelar', DIALOGO);

    await clicar(montagem.tela, 'Agendar sessão');

    expect(preenchidos()).toEqual(SUGERIDOS);
    expect(textoDoDialogo()).not.toContain(AJUDA);
  });
});

/** Uma sessão em outro horário, que mudaria a sugestão se incluir ou alterar a mexessem. */
const DA_TARDE = sessaoPresencial({
  inicio: '2027-02-03T18:00:00+00:00',
  termino: '2027-02-03T19:00:00+00:00',
  acoes: ACOES,
});

async function incluirNaSessao({ tela }: Montagem): Promise<void> {
  await marcar(tela, OUTRA_PESSOA);
  await clicar(tela, 'Incluir pessoas');
  await clicar(tela, 'Incluir', DIALOGO);
}

async function alterarASessao({ tela }: Montagem): Promise<void> {
  await clicar(tela, 'Alterar');
  preencher(tela, 'Término', '2027-02-03T17:00');
  await clicar(tela, 'Salvar alteração', DIALOGO);
}

describe('agenda das sessões: o que não muda a sugestão', () => {
  it.each([
    ['incluir', incluirNaSessao, 'participantes'],
    ['alterar', alterarASessao, 'alteracoes'],
  ])('%s numa sessão não muda o horário sugerido', async (_acao, gravarNaSessao, caminho) => {
    const montagem = await agendarAPrimeira([DA_TARDE]);
    await gravarNaSessao(montagem);
    const url = `${URL_DA_BANCA}/sessoes/s1/${caminho}`;
    montagem.http.expectOne((req) => req.url === url).flush(GRAVADA);
    await assentar(montagem.tela);
    await responderReleitura(montagem, { sessoes: [DA_TARDE] });

    await abrirASeguinte(montagem);

    expect(preenchidos()).toEqual(SUGERIDOS);
  });
});

describe('agenda das sessões: sugestão e troca de banca', () => {
  it('em outra banca, o agendamento começa vazio', async () => {
    const montagem = await agendarAPrimeira();
    await irParaAOutraBanca(montagem);

    await abrirASeguinte(montagem);

    expect(preenchidos()).toEqual(VAZIOS);
    expect(textoDoDialogo()).not.toContain(AJUDA);
  });

  it('a gravação confirmada depois da troca não deixa sugestão na outra banca', async () => {
    const montagem = await abrirAgendamento('20270000111', DUAS_BANCAS);
    preencherPresencial(montagem);
    await enviarAgendamento(montagem);
    const envio = pedidoDeAgendar(montagem);
    await irParaAOutraBanca(montagem);

    envio.flush(GRAVADA);
    await assentar(montagem.tela);
    await abrirASeguinte(montagem);

    expect(preenchidos()).toEqual(VAZIOS);
  });
});
