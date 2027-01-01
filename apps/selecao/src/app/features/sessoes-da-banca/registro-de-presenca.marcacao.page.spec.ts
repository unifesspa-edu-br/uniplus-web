import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { DIALOGO, PERMITIDA, escolher, enviar, pedido } from './registro-de-presenca.testing';
import {
  acoesDaSessao,
  assentar,
  clicar,
  marcar,
  montar,
  pedidoDaLista,
  responder,
  responderReleitura,
  sessaoPresencial,
  type Montagem,
} from './sessoes-da-banca.testing';

afterEach(() => {
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

function marcada(numero: string): boolean | undefined {
  const etiqueta = Array.from(document.querySelectorAll('label')).find((item) =>
    item.textContent?.replace(/\s+/g, ' ').includes(`Marcar ${numero}`),
  );
  return etiqueta?.querySelector('input')?.checked;
}

async function registrarPrimeiraPessoa(montagem: Montagem): Promise<void> {
  await clicar(montagem.tela, 'Registrar presença');
  await escolher(montagem, 0, 'PRESENTE');
  await enviar(montagem);
  pedido(montagem).flush({ id: 's1', versaoDaSessao: 2 }, { status: 201, statusText: 'Criado' });
  await assentar(montagem.tela);
}

async function prepararMarcacoes(montagem: Montagem): Promise<void> {
  await marcar(montagem.tela, '20270000123');
  await marcar(montagem.tela, '20270000456');
  await marcar(montagem.tela, '20270000111');
}

async function relerComMotivo(montagem: Montagem): Promise<void> {
  const sessao = sessaoPresencial({ acoes: acoesDaSessao(), registrarPresenca: PERMITIDA });
  const participantes = sessao.participantes.map((pessoa, indice) =>
    indice ? pessoa : { ...pessoa, remarcar: { permitida: true, exigeMotivoDaRemarcacao: true } },
  );
  await responderReleitura(montagem, { sessoes: [{ ...sessao, participantes }] });
}

describe('marcação após registrar presença', () => {
  it('mantém a marca ao mudar de página das sessões e voltar', async () => {
    const sessao = sessaoPresencial({ acoes: acoesDaSessao(), registrarPresenca: PERMITIDA });
    const montagem = await montar();
    await responder(montagem, {
      sessoes: [sessao],
      link: '<https://api.exemplo.invalid?cursor=segunda>; rel="next"',
    });
    await marcar(montagem.tela, '20270000123');
    await clicar(montagem.tela, 'Próximo', 'nav[aria-label="Paginação das sessões"]');
    pedidoDaLista(montagem.http).flush([], {
      headers: { Link: '<https://api.exemplo.invalid?cursor=primeira>; rel="prev"' },
    });
    await assentar(montagem.tela);
    await clicar(montagem.tela, 'Anterior', 'nav[aria-label="Paginação das sessões"]');
    pedidoDaLista(montagem.http).flush([sessao]);
    await assentar(montagem.tela);
    expect(marcada('20270000123')).toBe(true);
  });
  it('desmarca somente quem teve registro enviado e usa os dados da nova leitura', async () => {
    const sessao = sessaoPresencial({ acoes: acoesDaSessao(), registrarPresenca: PERMITIDA });
    const montagem = await montar();
    await responder(montagem, { sessoes: [sessao] });
    await prepararMarcacoes(montagem);
    await registrarPrimeiraPessoa(montagem);
    await relerComMotivo(montagem);
    expect(marcada('20270000123')).toBe(false);
    expect(marcada('20270000456')).toBe(true);
    expect(marcada('20270000111')).toBe(true);
    await marcar(montagem.tela, '20270000123');
    await clicar(montagem.tela, 'Agendar sessão');
    expect(document.querySelector(DIALOGO)?.textContent).toContain('Motivo da remarcação');
  });
});
