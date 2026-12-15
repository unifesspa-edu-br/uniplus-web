import { describe, expect, it } from 'vitest';
import { enviar, prepararPublicacao, recusar } from './apoio-da-tela-de-publicacao.testing';

describe('Publicar um processo importado que já virou processo', () => {
  it.each(['ja_publicado', 'ja_cadastrado'])(
    'mostra a mensagem e o link na recusa %s',
    async (caso) => {
      const tela = await prepararPublicacao();
      const pedido = await enviar(tela);
      await recusar(tela, pedido, 409, `uniplus.selecao.rascunho_de_processo_seletivo.${caso}`);

      expect(tela.elemento.textContent).toContain('Falha na publicação');
      const link = tela.elemento.querySelector('a[href="/processo-seletivo/exemplo"]');
      expect(link?.textContent).toContain('Ver processo seletivo');
    },
  );
});
