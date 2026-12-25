import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  PaginaDePublicacoes,
  ato,
  item,
  previstos,
  botao,
  semPermissaoNaFase,
} from './publicacoes-do-processo.page.testing';

describe('PublicacoesDoProcessoPage — publicar documento', () => {
  let pagina: PaginaDePublicacoes;

  beforeEach(() => {
    pagina = new PaginaDePublicacoes();
  });

  afterEach(() => pagina.controller.verify());

  it('não permite publicar antes de o processo ser publicado', async () => {
    await pagina.abrir(SituacaoDoProcessoSeletivoCodigo.RASCUNHO, []);

    expect(pagina.host.textContent).toContain('O processo ainda não foi publicado');
    expect(pagina.host.querySelector('sel-atos-do-processo')).toBeNull();
    const publicar = Array.from(pagina.host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Publicar documento',
    ) as HTMLButtonElement;
    expect(publicar.getAttribute('aria-disabled')).toBe('true');
  });

  it('sem a permissão de publicar, não oferece publicar nem corrigir, mesmo com o processo publicado', async () => {
    pagina.permissoesConcedidas = ['selecao:processos:configurar', 'selecao:processos:acompanhar'];

    await pagina.abrir(
      SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      [],
      semPermissaoNaFase(previstos(item('preliminar'))),
    );

    const textos = Array.from(pagina.host.querySelectorAll('button')).map((b) =>
      b.textContent?.trim(),
    );
    expect(textos).not.toContain('Publicar documento');
    expect(botao(pagina.linhasDosPrevistos()[0], 'Publicar')).toBeUndefined();
    expect(pagina.host.querySelector('sel-atos-do-processo')?.textContent).not.toContain(
      'Corrigir',
    );
  });

  const itemPublicado = () => previstos(item('preliminar', { ato: ato('do-item') }));

  const botoesDeArquivo = () =>
    Array.from(pagina.host.querySelectorAll('sel-botao-abrir-documento button'), (b) =>
      b.textContent?.trim(),
    );

  it('com a permissão de publicar, abre os arquivos dos itens previstos e dos atos', async () => {
    await pagina.abrir(
      SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      [ato('avulso')],
      itemPublicado(),
    );

    expect(botoesDeArquivo()).toEqual(['do-item.pdf', 'avulso.pdf']);
  });

  it('sem a permissão de publicar, mostra os nomes dos arquivos sem botão de abrir', async () => {
    pagina.permissoesConcedidas = ['selecao:processos:acompanhar'];

    await pagina.abrir(
      SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      [ato('avulso')],
      semPermissaoNaFase(itemPublicado()),
    );

    expect(botoesDeArquivo()).toEqual([]);
    expect(pagina.linhasDosPrevistos()[0].textContent).toContain('do-item.pdf');
    expect(pagina.linhas()[0].textContent).toContain('avulso.pdf');
  });

  it('com a permissão só na fase, publica o item dela, sem publicar avulso nem corrigir ato', async () => {
    pagina.permissoesConcedidas = ['selecao:processos:acompanhar'];

    await pagina.abrir(
      SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      [ato('avulso')],
      previstos(item('preliminar')),
    );

    expect(botao(pagina.linhasDosPrevistos()[0], 'Publicar')).toBeDefined();
    const textos = Array.from(pagina.host.querySelectorAll('button'), (b) => b.textContent?.trim());
    expect(textos).not.toContain('Publicar documento');
    expect(pagina.host.querySelector('sel-atos-do-processo')?.textContent).not.toContain(
      'Corrigir',
    );
  });

  it('com a permissão só na fase, abre o arquivo do item dela e não o do ato sem fase', async () => {
    pagina.permissoesConcedidas = ['selecao:processos:acompanhar'];

    await pagina.abrir(
      SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      [ato('avulso')],
      itemPublicado(),
    );

    expect(botoesDeArquivo()).toEqual(['do-item.pdf']);
  });

  it('com a permissão de publicar e o processo publicado, oferece "Publicar documento" habilitado', async () => {
    await pagina.abrir(SituacaoDoProcessoSeletivoCodigo.PUBLICADO, []);

    const publicar = Array.from(pagina.host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Publicar documento',
    ) as HTMLButtonElement;
    expect(publicar.getAttribute('aria-disabled')).toBeNull();
  });
});
