import { afterEach, describe, expect, it } from 'vitest';
import {
  montar,
  criterioPorArea,
  acrescentarPelaTela,
  botao,
  seletor,
  conferirERestaurar,
} from './desempate.areas-enem.montagem.testing';

describe('Motivos dos limites da ordem das áreas', () => {
  afterEach(conferirERestaurar);

  it.each([
    ['subir', 0, 'Esta já é a primeira área da ordem.'],
    ['descer', 1, 'Esta já é a última área da ordem.'],
  ])('%s no limite informa o motivo e permanece no teclado', async (acao, posicao, texto) => {
    const montagem = await montar();
    criterioPorArea(montagem);
    acrescentarPelaTela(montagem, 0, 'REDACAO');
    acrescentarPelaTela(montagem, 0, 'MATEMATICA');
    const controle = botao(montagem, `desemp-area-${acao}-0-${posicao}`);
    const identificador = `desemp-area-${acao}-motivo-0-${posicao}`;
    expect(controle.disabled).toBe(false);
    expect(controle.getAttribute('aria-disabled')).toBe('true');
    expect(controle.getAttribute('aria-describedby')).toBe(identificador);
    expect(montagem.el.querySelector(`span.sr-only#${identificador}`)?.textContent?.trim()).toBe(
      texto,
    );
    expect(montagem.el.querySelectorAll(`#${identificador}`)).toHaveLength(1);
    expect(montagem.el.querySelector(`#desemp-area-${acao}-motivo-0-${1 - posicao}`)).toBeNull();
  });

  it('explica no botão e no seletor quando todas as áreas estão no critério', async () => {
    const montagem = await montar();
    criterioPorArea(montagem);
    acrescentarPelaTela(montagem, 0, 'REDACAO');
    acrescentarPelaTela(montagem, 0, 'MATEMATICA');
    const controle = botao(montagem, 'desemp-area-acrescentar-0');
    expect(controle.disabled).toBe(false);
    expect(controle.getAttribute('aria-disabled')).toBe('true');
    expect(controle.getAttribute('aria-describedby')).toBe('desemp-area-sem-oferta-0');
  });
  it.each([
    ['subir', 0],
    ['descer', 1],
    ['acrescentar', -1],
  ] as const)('%s recusa clique no limite ou sem oferta', async (acao, posicao) => {
    const montagem = await montar();
    criterioPorArea(montagem);
    acrescentarPelaTela(montagem, 0, 'REDACAO');
    acrescentarPelaTela(montagem, 0, 'MATEMATICA');
    const antes = structuredClone(montagem.store.draft().desempate);
    const sufixo = posicao < 0 ? '0' : `0-${posicao}`;
    botao(montagem, `desemp-area-${acao}-${sufixo}`).dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    );
    montagem.fixture.detectChanges();
    expect(montagem.store.draft().desempate).toEqual(antes);
  });

  it('explica quando todas as áreas estão no critério', async () => {
    const montagem = await montar();
    criterioPorArea(montagem);
    acrescentarPelaTela(montagem, 0, 'REDACAO');
    acrescentarPelaTela(montagem, 0, 'MATEMATICA');
    const texto = 'Todas as áreas do quadro já estão na ordem deste critério.';
    expect(
      montagem.el.querySelector('span.sr-only#desemp-area-sem-oferta-0')?.textContent?.trim(),
    ).toBe(texto);
    expect(seletor(montagem, 0)?.options[0].textContent?.trim()).toBe(texto);
    expect(seletor(montagem, 0)?.disabled).toBe(true);
  });

  it('explica quando as demais áreas estão em outros critérios', async () => {
    const montagem = await montar();
    criterioPorArea(montagem);
    acrescentarPelaTela(montagem, 0, 'REDACAO');
    criterioPorArea(montagem);
    acrescentarPelaTela(montagem, 1, 'MATEMATICA');
    const texto = 'As demais áreas do quadro já estão em outros critérios.';
    expect(
      montagem.el.querySelector('span.sr-only#desemp-area-sem-oferta-0')?.textContent?.trim(),
    ).toBe(texto);
    expect(seletor(montagem, 0)?.options[0].textContent?.trim()).toBe(texto);
    expect(seletor(montagem, 0)?.disabled).toBe(true);
  });

  it('não cria mensagens de limite no meio da ordem', async () => {
    const montagem = await montar();
    criterioPorArea(montagem);
    acrescentarPelaTela(montagem, 0, 'REDACAO');
    acrescentarPelaTela(montagem, 0, 'MATEMATICA');
    expect(montagem.el.querySelector('#desemp-area-subir-motivo-0-1')).toBeNull();
    expect(montagem.el.querySelector('#desemp-area-descer-motivo-0-0')).toBeNull();
    expect(montagem.el.querySelector('#desemp-area-subir-motivo-0-0')).not.toBeNull();
    expect(montagem.el.querySelector('#desemp-area-descer-motivo-0-1')).not.toBeNull();
  });

  it('aponta apenas para identificadores existentes e únicos no documento', async () => {
    const montagem = await montar();
    criterioPorArea(montagem);
    acrescentarPelaTela(montagem, 0, 'REDACAO');
    acrescentarPelaTela(montagem, 0, 'MATEMATICA');
    const botoes = montagem.el.querySelectorAll('[id^="desemp-area-"][aria-describedby]');
    expect(botoes.length).toBeGreaterThan(0);
    for (const controle of botoes) {
      for (const identificador of (controle.getAttribute('aria-describedby') ?? '').split(/\s+/)) {
        expect(document.querySelectorAll(`[id="${identificador}"]`)).toHaveLength(1);
      }
    }
  });
});
