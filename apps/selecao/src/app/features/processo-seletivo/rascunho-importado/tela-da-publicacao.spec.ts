import { describe, expect, it } from 'vitest';
import {
  aceitar,
  atualizar,
  botao,
  enviar,
  falhaDoDetalhe,
  recarregarRascunho,
  prepararPublicacao,
  rascunho,
  recusar,
  repetir,
} from './apoio-da-tela-de-publicacao.testing';

describe('publicação do rascunho pela tela', () => {
  it.each([true, false])('1: navega após publicação com leitura da versão %s', async (versao) => {
    const tela = await prepararPublicacao();
    const pedido = await enviar(tela);
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    await aceitar(tela, pedido, true, versao);
    expect(tela.router.url).toBe('/processo-seletivo/exemplo');
    tela.http.expectNone(`${rascunho}/publicacao`);
  });

  it('2 e 12: falha do detalhe mantém aceita e bloqueia outro envio', async () => {
    const tela = await prepararPublicacao();
    await aceitar(tela, await enviar(tela), false);
    expect(botao(tela, 'Publicar').disabled).toBe(true);
    expect(botao(tela, 'Conferir publicação').disabled).toBe(false);
    expect(tela.elemento.textContent).not.toContain('Repetir a publicação');
    botao(tela, 'Publicar').click();
    tela.http.expectNone(`${rascunho}/publicacao`);
  });

  it('3: recusa 412 preserva o ato e oferece recarga', async () => {
    const tela = await prepararPublicacao();
    await recusar(tela, await enviar(tela), 412);
    expect((tela.elemento.querySelector('#rev-numero') as HTMLInputElement).value).toBe('123');
    recarregarRascunho(tela);
    await atualizar(tela);
    expect((tela.elemento.querySelector('#rev-numero') as HTMLInputElement).value).toBe('123');
  });

  it('8: repetir com 201 confirma e navega', async () => {
    const tela = await prepararPublicacao();
    await recusar(tela, await enviar(tela));
    await aceitar(tela, await repetir(tela));
    expect(tela.router.url).toBe('/processo-seletivo/exemplo');
  });

  it('8: repetir com 422 libera o ato', async () => {
    const tela = await prepararPublicacao();
    await recusar(tela, await enviar(tela));
    await recusar(tela, await repetir(tela), 422);
    expect((tela.elemento.querySelector('#rev-numero') as HTMLInputElement).disabled).toBe(false);
  });

  it('9: conferir com detalhe indisponível mostra o problema', async () => {
    const tela = await prepararPublicacao();
    await recusar(tela, await enviar(tela));
    botao(tela, 'Conferir publicação').click();
    tela.http.expectOne(rascunho).flush({}, { status: 404, statusText: 'Ausente' });
    await atualizar(tela);
    falhaDoDetalhe(tela);
    await atualizar(tela);
    expect(tela.elemento.textContent).toContain('Detalhe indisponível');
    expect(botao(tela, 'Publicar').disabled).toBe(true);
  });
});
