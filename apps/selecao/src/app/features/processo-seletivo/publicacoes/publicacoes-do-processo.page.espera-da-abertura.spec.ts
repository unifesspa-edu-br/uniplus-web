import { TestRequest } from '@angular/common/http/testing';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ato,
  item,
  PaginaDePublicacoes,
  previstos,
  tick,
} from './publicacoes-do-processo.page.testing';

describe('Espera da abertura', () => {
  let pagina: PaginaDePublicacoes;
  beforeEach(() => {
    pagina = new PaginaDePublicacoes();
  });
  afterEach(() => {
    pagina.controller.verify();
    vi.restoreAllMocks();
  });

  async function preparar(): Promise<HTMLButtonElement[]> {
    const publicado = ato('aviso');
    const comAnexo = ato('outro', { anexos: [ato('anexo').documentoPrincipal] });
    await pagina.abrir(
      SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      [publicado, comAnexo],
      previstos(item('previsto', { ato: publicado })),
    );
    return Array.from(
      pagina.host.querySelectorAll<HTMLButtonElement>('sel-botao-abrir-documento button'),
    );
  }

  function verificarAusencia(): void {
    expect(pagina.host.querySelector('#pub-page-espera-da-abertura')).toBeNull();
    expect(
      pagina.host.querySelectorAll('sel-botao-abrir-documento button[aria-describedby]'),
    ).toHaveLength(0);
  }

  function verificarLocaisDeAbertura(botoes: HTMLButtonElement[]): void {
    expect(
      pagina.host.querySelector('sel-previstos-no-edital sel-botao-abrir-documento button'),
    ).not.toBeNull();
    expect(
      pagina.host.querySelector('sel-atos-do-processo sel-botao-abrir-documento button'),
    ).not.toBeNull();
    expect(
      pagina.host.querySelector('sel-arquivos-do-ato sel-botao-abrir-documento button'),
    ).not.toBeNull();
    expect(botoes.length).toBeGreaterThanOrEqual(3);
  }

  function verificarMotivoDuranteEspera(botoes: HTMLButtonElement[]): void {
    const motivos = document.querySelectorAll('#pub-page-espera-da-abertura');
    expect(motivos).toHaveLength(1);
    expect(motivos[0].textContent).toContain('Aguarde o documento terminar de abrir.');
    expect(motivos[0].closest('.sr-only')).not.toBeNull();
    for (const botao of botoes)
      expect(botao.getAttribute('aria-describedby')).toBe('pub-page-espera-da-abertura');
  }

  function iniciarAbertura(botoes: HTMLButtonElement[]): TestRequest {
    const aba = { close: vi.fn(), location: { href: '' }, opener: {} } as unknown as Window;
    vi.spyOn(window, 'open').mockReturnValue(aba);
    verificarAusencia();
    botoes[0].click();
    pagina.fixture.detectChanges();
    verificarMotivoDuranteEspera(botoes);
    const requisicao = pagina.controller.expectOne((requisicao) =>
      requisicao.url.endsWith('/acesso'),
    );
    botoes[1].click();
    pagina.controller.expectNone((requisicao) => requisicao.url.endsWith('/acesso'));
    return requisicao;
  }

  function responderAbertura(requisicao: TestRequest, resultado: string): void {
    if (resultado === 'sucesso') requisicao.flush({ url: 'https://example.com/documento' });
    else
      requisicao.flush(
        { title: 'Recusado', status: 403 },
        { status: 403, statusText: 'Forbidden' },
      );
  }

  it.each(['sucesso', 'recusa'])(
    'associa todos os botões durante a espera e remove ao terminar: %s',
    async (resultado) => {
      const botoes = await preparar();
      verificarLocaisDeAbertura(botoes);
      const requisicao = iniciarAbertura(botoes);
      responderAbertura(requisicao, resultado);
      await tick();
      pagina.fixture.detectChanges();
      verificarAusencia();
    },
  );

  it('remove a espera quando o navegador bloqueia a abertura', async () => {
    const botoes = await preparar();
    vi.spyOn(window, 'open').mockImplementation(() => {
      pagina.fixture.detectChanges();
      verificarMotivoDuranteEspera(botoes);
      return null;
    });
    botoes[0].click();
    await tick();
    pagina.fixture.detectChanges();
    verificarAusencia();
    pagina.controller.expectNone((r) => r.url.endsWith('/acesso'));
  });
});
