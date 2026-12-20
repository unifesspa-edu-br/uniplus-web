import { describe, expect, it } from 'vitest';
import {
  aguardar,
  botao,
  confirmarNoDialogo,
  prepararPublicacao,
  rascunho,
  simularConfirmacao,
  type Tela,
} from './apoio-da-tela-de-publicacao.testing';

function confirmarExclusao(tela: Tela) {
  botao(tela, 'Excluir').click();
  tela.fixture.detectChanges();
  confirmarNoDialogo(tela, 'Excluir o processo importado?');
  tela.fixture.detectChanges();
}

describe('exclusão na página', () => {
  it('bloqueia publicar e sai sem perguntar mesmo com ato digitado', async () => {
    const tela = await prepararPublicacao();
    const pergunta = simularConfirmacao(false);
    confirmarExclusao(tela);
    const pedido = tela.http.expectOne(rascunho);
    expect(pedido.request.method).toBe('DELETE');
    expect(botao(tela, 'Publicar').getAttribute('aria-disabled')).toBe('true');
    botao(tela, 'Publicar').click();
    tela.http.expectNone(`${rascunho}/publicacao`);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await aguardar();
    expect(pergunta).not.toHaveBeenCalled();
    expect(tela.router.url).toBe('/processo-seletivo');
  });
});
