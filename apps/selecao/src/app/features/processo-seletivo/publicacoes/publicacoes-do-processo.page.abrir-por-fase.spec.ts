import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ato,
  item,
  PaginaDePublicacoes,
  previstos,
  PROCESSO_ID,
  tick,
} from './publicacoes-do-processo.page.testing';

const ROTA_PROCESSO = `http://localhost:5000/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const PELA_FASE = `${ROTA_PROCESSO}/fases/f1/documentos-a-publicar/doc-do-item/acesso`;
const PELO_PROCESSO = `${ROTA_PROCESSO}/documentos-a-publicar/doc-do-item/acesso`;

const INEXISTENTE = {
  type: 'about:blank',
  title: 'Documento não encontrado',
  status: 404,
  code: 'uniplus.selecao.documento_a_publicar.nao_encontrado',
};

describe('PublicacoesDoProcessoPage — abrir o documento de um item de fase', () => {
  let pagina: PaginaDePublicacoes;
  let aba: Window;

  beforeEach(() => {
    pagina = new PaginaDePublicacoes();
    aba = { close: vi.fn(), location: { href: '' }, opener: {} } as unknown as Window;
    vi.spyOn(window, 'open').mockReturnValue(aba);
  });

  afterEach(() => {
    pagina.controller.verify();
    vi.restoreAllMocks();
  });

  async function abrirOArquivoDoItem(): Promise<void> {
    await pagina.abrir(
      SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      [],
      previstos(item('preliminar', { ato: ato('do-item') })),
    );
    pagina.host.querySelector<HTMLButtonElement>('sel-botao-abrir-documento button')?.click();
  }

  function recusarPelaFase(): void {
    pagina.controller.expectOne(PELA_FASE).flush(INEXISTENTE, {
      status: 404,
      statusText: 'Not Found',
      headers: { 'Content-Type': 'application/problem+json' },
    });
  }

  it('pede o acesso pela rota da fase a quem só publica na fase', async () => {
    pagina.permissoesConcedidas = ['selecao:processos:acompanhar'];
    await abrirOArquivoDoItem();

    pagina.controller.expectOne(PELA_FASE).flush({ url: 'https://exemplo/fase' });
    await tick();

    expect(aba.location.href).toBe('https://exemplo/fase');
  });

  it('volta à rota do processo quando a da fase não acha o arquivo e a pessoa publica o processo', async () => {
    await abrirOArquivoDoItem();

    recusarPelaFase();
    await tick();
    pagina.controller.expectOne(PELO_PROCESSO).flush({ url: 'https://exemplo/processo' });
    await tick();

    expect(aba.location.href).toBe('https://exemplo/processo');
  });

  it('não tenta a rota do processo para quem não o publica', async () => {
    pagina.permissoesConcedidas = ['selecao:processos:acompanhar'];
    await abrirOArquivoDoItem();

    recusarPelaFase();
    await tick();
    pagina.fixture.detectChanges();

    pagina.controller.expectNone(PELO_PROCESSO);
    expect(pagina.host.textContent).toContain('Não foi possível abrir o documento');
  });
});
