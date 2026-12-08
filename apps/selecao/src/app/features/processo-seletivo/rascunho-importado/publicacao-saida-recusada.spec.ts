import { describe, expect, it } from 'vitest';
import {
  atualizar,
  enviar,
  mesmaIntencao,
  prepararPublicacao,
  recusar,
  repetir,
  simularConfirmacao,
} from './apoio-da-tela-de-publicacao.testing';

describe('publicação durante navegação', () => {
  it('mantém a chave quando o destino recusa a navegação', async () => {
    const tela = await prepararPublicacao();
    const destino = tela.router.config.find((rota) => rota.path === 'saida');
    if (!destino) throw new Error('Rota de saída ausente');
    tela.router.resetConfig([
      ...tela.router.config,
      { ...destino, path: 'recusada', canActivate: [() => false] },
    ]);
    simularConfirmacao(true);
    const primeiro = await enviar(tela);
    await recusar(tela, primeiro);
    await tela.router.navigateByUrl('/recusada');
    await atualizar(tela);
    expect(tela.router.url).toBe('/processo-seletivo/rascunhos/exemplo');
    const segundo = await repetir(tela);
    mesmaIntencao(primeiro, segundo);
    await recusar(tela, segundo, 412);
  });

  it('não mostra publicação não confirmada durante o primeiro envio', async () => {
    const tela = await prepararPublicacao();
    const pedido = await enviar(tela);
    await atualizar(tela);
    expect(tela.elemento.textContent).not.toContain('Publicação não confirmada');
    await recusar(tela, pedido);
  });
});
