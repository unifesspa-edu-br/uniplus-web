import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ACOES,
  DUAS_BANCAS,
  ENDERECO,
  URL_DA_BANCA,
  assentar,
  clicar,
  irParaAOutraBanca,
  marcar,
  montar,
  recusar,
  responder,
  responderReleitura,
  sessaoPorVideo,
  sessaoPresencial,
  texto,
  type Montagem,
} from './sessoes-da-banca.testing';

const COM_SALAS = DUAS_BANCAS.map((banca) => ({ ...banca, podeAbrirLinks: true }));
const DA_SALA = sessaoPorVideo({ acoes: ACOES });
const OUTRA_DA_SALA = sessaoPorVideo({ id: 's4', participantes: [], acoes: ACOES });
const PRESENCIAL = sessaoPresencial({ acoes: ACOES });

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

async function comSalas(sessoes = [DA_SALA, PRESENCIAL], podeAgendar = true): Promise<Montagem> {
  vi.spyOn(window, 'open').mockReturnValue({ close: vi.fn() } as unknown as Window);
  const bancas = COM_SALAS.map((banca) => ({ ...banca, podeAgendar }));
  const montagem = await montar(ENDERECO, bancas);
  await responder(montagem, { sessoes });
  return montagem;
}

async function pedirASala({ tela, http }: Montagem, sessaoId = 's2') {
  await clicar(tela, 'Abrir a sala da entrevista');
  return http.expectOne((req) => req.url === `${URL_DA_BANCA}/sessoes/${sessaoId}/links`);
}

async function naoEncontrar(montagem: Montagem, pedido: Awaited<ReturnType<typeof pedirASala>>) {
  recusar(pedido, 404, { detail: 'Sessão não encontrada nesta banca.' });
  await assentar(montagem.tela);
}

async function abrirASalaQueSumiu(montagem: Montagem, sessaoId = 's2'): Promise<void> {
  await naoEncontrar(montagem, await pedirASala(montagem, sessaoId));
}

function aviso(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-mudou]');
}

describe('agenda das sessões: sala de sessão não encontrada', () => {
  it.each([
    ['para quem agenda', true],
    ['para quem só consulta', false],
  ])('%s, a linha some e o aviso fica, com o foco', async (_quem, podeAgendar) => {
    const montagem = await comSalas([DA_SALA, PRESENCIAL], podeAgendar);
    await abrirASalaQueSumiu(montagem);

    await responderReleitura(montagem, { sessoes: [PRESENCIAL] });

    expect(texto(montagem.tela)).not.toContain('20270000789');
    expect(aviso()?.textContent).toContain('A sessão não foi encontrada');
    expect(aviso()?.textContent).toContain(
      'Ela pode ter mudado. A lista de sessões foi lida de novo.',
    );
    expect(document.activeElement).toBe(aviso());
  });

  it('não perde quem estava marcado, porque só a lista de sessões é lida de novo', async () => {
    const montagem = await comSalas();
    await marcar(montagem.tela, '20270000111');

    await abrirASalaQueSumiu(montagem);

    montagem.http.expectNone((req) => req.url.endsWith('/convocacoes-sem-sessao'));
    montagem.http.expectNone((req) => req.url.endsWith('/resumo-das-sessoes'));
    await responderReleitura(montagem, { sessoes: [PRESENCIAL] });
    expect(texto(montagem.tela)).toContain('1 pessoa marcada');
  });

  it('na segunda vez seguida, leva o foco de volta ao aviso', async () => {
    const montagem = await comSalas([DA_SALA, OUTRA_DA_SALA]);
    await abrirASalaQueSumiu(montagem);
    await responderReleitura(montagem, { sessoes: [OUTRA_DA_SALA] });
    const filtro = document.querySelector('select');
    filtro?.focus();
    expect(document.activeElement).toBe(filtro);

    await abrirASalaQueSumiu(montagem, 's4');

    expect(document.activeElement).toBe(aviso());
  });
});

describe('agenda das sessões: até quando o aviso fica', () => {
  async function avisado(): Promise<Montagem> {
    const montagem = await comSalas();
    await abrirASalaQueSumiu(montagem);
    await responderReleitura(montagem, { sessoes: [PRESENCIAL] });
    expect(aviso()).not.toBeNull();
    return montagem;
  }

  it('sai quando se abre um diálogo', async () => {
    const montagem = await avisado();

    await clicar(montagem.tela, 'Alterar');

    expect(aviso()).toBeNull();
  });

  it('sai quando se troca de banca', async () => {
    const montagem = await avisado();

    await irParaAOutraBanca(montagem);

    expect(aviso()).toBeNull();
  });

  it('que chega com um diálogo aberto não tira o foco dele', async () => {
    const montagem = await comSalas();
    const pedido = await pedirASala(montagem);
    await clicar(montagem.tela, 'Alterar');
    const campo = document.querySelector<HTMLInputElement>('dialog[open] input');
    campo?.focus();

    await naoEncontrar(montagem, pedido);

    expect(aviso()).not.toBeNull();
    expect(document.activeElement).toBe(campo);
  });
});
