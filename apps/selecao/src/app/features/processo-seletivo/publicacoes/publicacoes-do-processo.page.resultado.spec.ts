import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  PROCESSO_ID,
  PaginaDePublicacoes,
  item,
  previstos,
} from './publicacoes-do-processo.page.testing';

describe('PublicacoesDoProcessoPage — resultado que o item decide', () => {
  let pagina: PaginaDePublicacoes;

  beforeEach(() => {
    pagina = new PaginaDePublicacoes();
  });

  afterEach(() => pagina.controller.verify());

  async function abrirComResultado(permissoes: readonly string[]): Promise<HTMLElement> {
    pagina.permissoesConcedidas = permissoes;
    await pagina.abrir(
      SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      [],
      previstos(item('decisivo', { decideClassificacao: true })),
    );
    return pagina.host.querySelector('sel-previstos-no-edital') as HTMLElement;
  }

  it('leva à conferência em vez de publicar direto da lista', async () => {
    const secao = await abrirComResultado([
      'selecao:processos:publicar',
      'selecao:documentos-da-fase:publicar',
    ]);

    const link = secao.querySelector('a[aria-label^="Conferir e publicar:"]');
    expect(link?.getAttribute('href')).toBe(
      `/processo-seletivo/${PROCESSO_ID}/publicacoes/decisivo/resultado`,
    );
    expect(secao.querySelector('button')).toBeNull();
  });

  it('leva à conferência, sem falar em publicar, quem não publica o processo', async () => {
    const secao = await abrirComResultado(['selecao:documentos-da-fase:publicar']);

    expect(secao.querySelector('a[aria-label^="Conferir o resultado:"]')).not.toBeNull();
    expect(secao.textContent).not.toContain('Conferir e publicar');
  });

  it('diz quem publica a quem não publica os documentos da fase', async () => {
    const secao = await abrirComResultado(['selecao:processos:publicar']);

    expect(secao.textContent).toContain(
      'Quem publica os documentos da fase publica este resultado.',
    );
    expect(secao.querySelector('a, button')).toBeNull();
  });
});
