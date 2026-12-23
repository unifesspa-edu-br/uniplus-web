import { describe, expect, it, vi } from 'vitest';
import {
  aceitar,
  atualizar,
  botao,
  enviar,
  responderDetalhe,
  conferirRascunhoAusente,
  recarregarRascunho,
  prepararPublicacao,
  rascunho,
  recusar,
  recusarComCausas,
  repetir,
} from './apoio-da-tela-de-publicacao.testing';

const CAUSAS = [
  { field: '/primeiro', code: 'UM', message: 'Primeira causa' },
  { field: '/segundo', code: 'DOIS', message: 'Segunda causa' },
];

function textos(raiz: Element | null, seletor: string): string[] {
  const itens = raiz?.querySelectorAll(seletor) ?? [];
  return [...itens].map((item) => item.textContent?.trim() ?? '');
}

describe('publicação do rascunho pela tela', () => {
  it.each([true, false])('navega após publicação com leitura da versão %s', async (versao) => {
    const tela = await prepararPublicacao();
    const pedido = await enviar(tela);
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    await aceitar(tela, pedido, true, versao);
    expect(tela.router.url).toBe('/processo-seletivo/exemplo');
    tela.http.expectNone(`${rascunho}/publicacao`);
  });

  it('falha do detalhe mantém aceita e bloqueia outro envio', async () => {
    const tela = await prepararPublicacao();
    await aceitar(tela, await enviar(tela), false);
    expect(botao(tela, 'Publicar').getAttribute('aria-disabled')).toBe('true');
    expect(botao(tela, 'Conferir publicação').disabled).toBe(false);
    expect(tela.elemento.textContent).toContain('publicação foi aceita');
    expect(tela.elemento.textContent).toContain(
      'Confira a publicação para acompanhar a confirmação.',
    );
    const avisoDaPublicacao = Array.from(tela.elemento.querySelectorAll('[role="alert"]')).find(
      (aviso) => aviso.textContent?.includes('A publicação foi aceita.'),
    );
    expect(avisoDaPublicacao).toBeDefined();
    expect(avisoDaPublicacao?.textContent).not.toContain('Recarregue a página');
    expect(tela.elemento.querySelector('sel-anexo-edital')?.textContent).toContain(
      'A publicação ainda não pôde ser confirmada.',
    );
    expect(tela.elemento.textContent).not.toContain('Repetir a publicação');
    expect(tela.elemento.querySelector('#pendencias-da-publicacao')).toBeNull();
    botao(tela, 'Publicar').click();
    tela.http.expectNone(`${rascunho}/publicacao`);
  });

  it('recusa 412 preserva o ato e oferece recarga', async () => {
    const tela = await prepararPublicacao();
    await recusar(tela, await enviar(tela), 412);
    expect((tela.elemento.querySelector('#rev-numero') as HTMLInputElement).value).toBe('123');
    recarregarRascunho(tela);
    await atualizar(tela);
    expect((tela.elemento.querySelector('#rev-numero') as HTMLInputElement).value).toBe('123');
  });

  it('recusa 422 com causas leva o foco à caixa e mostra cada uma nela e em Onde corrigir', async () => {
    const tela = await prepararPublicacao();
    await recusarComCausas(tela, await enviar(tela), CAUSAS);
    const caixa = tela.elemento.querySelector('#pendencias-da-publicacao');
    await vi.waitFor(() => expect(document.activeElement).toBe(caixa));
    const esperadas = ['Primeira causa', 'Segunda causa'];
    expect(textos(caixa, 'li')).toEqual([
      'Primeira causa (código UM)',
      'Segunda causa (código DOIS)',
    ]);
    const ondeCorrigir = tela.elemento.querySelector('sel-recusas-da-publicacao');
    expect(textos(ondeCorrigir, 'li .field__error > span:first-child')).toEqual(esperadas);
    for (const causa of esperadas) {
      expect(tela.elemento.textContent?.split(causa)).toHaveLength(3);
    }
  });

  it('repetir com 201 confirma e navega', async () => {
    const tela = await prepararPublicacao();
    await recusar(tela, await enviar(tela));
    await aceitar(tela, await repetir(tela));
    expect(tela.router.url).toBe('/processo-seletivo/exemplo');
  });

  it('repetir com 422 libera o ato', async () => {
    const tela = await prepararPublicacao();
    await recusar(tela, await enviar(tela));
    await recusar(tela, await repetir(tela), 422);
    expect((tela.elemento.querySelector('#rev-numero') as HTMLInputElement).disabled).toBe(false);
  });

  it('conferir com detalhe indisponível mostra o problema', async () => {
    const tela = await prepararPublicacao();
    await recusar(tela, await enviar(tela));
    await conferirRascunhoAusente(tela);
    responderDetalhe(tela, false);
    await atualizar(tela);
    expect(tela.elemento.textContent).toContain('Falha do detalhe');
    expect(botao(tela, 'Publicar').getAttribute('aria-disabled')).toBe('true');
  });
});
