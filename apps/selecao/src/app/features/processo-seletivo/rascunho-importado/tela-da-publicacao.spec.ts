import { describe, expect, it } from 'vitest';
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
  repetir,
} from './apoio-da-tela-de-publicacao.testing';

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
