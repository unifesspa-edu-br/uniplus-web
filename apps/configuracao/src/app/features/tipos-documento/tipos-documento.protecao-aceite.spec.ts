import { ClassificacaoDeProtecaoCodigo } from '@uniplus/shared-data/configuracao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ESCRITA,
  LISTA,
  Pagina,
  TITULO_DA_LISTA,
  montarPagina,
  sucesso,
} from './tipos-documento.testing';
import { laudo } from './tipos-documento.exemplos.testing';
import { apoioDaProtecao } from './tipos-documento.protecao.testing';

const ACEITE = (id: string): string => `${ESCRITA}/${id}/aceite-da-recomendacao`;
const ATOS = (id: string): string => `${ESCRITA}/${id}/protecao/atos`;

describe('TiposDocumentoPage — aceite da proteção de dados', () => {
  let p: Pagina;
  afterEach(() => p.encerrar());
  const { texto, botao, abrirDetalhe, ajuste } = apoioDaProtecao(() => p);

  describe('aceite da recomendação', () => {
    const abrirAceite = async (tipo = laudo): Promise<void> => {
      await abrirDetalhe(tipo);
      botao('Aceitar recomendação')?.click();
      await p.propagar();
    };
    const dialogoDoAceite = (): HTMLElement => {
      const achado = [
        ...p.fixture.nativeElement.querySelectorAll('cfg-confirmacao-de-remocao'),
      ].find((c: HTMLElement) => c.textContent?.includes('Aceitar a recomendação'));
      expect(achado).toBeTruthy();
      return achado as HTMLElement;
    };
    const confirmar = async (): Promise<void> => {
      (
        dialogoDoAceite().querySelector('[data-testid="confirm-dialog-confirm"]') as HTMLElement
      ).click();
      await p.propagar();
    };
    const falha = (status: number, corpo: object = {}) =>
      [
        JSON.stringify({ status, title: 'Falha', ...corpo }),
        { status, statusText: 'Falha', headers: { 'content-type': 'application/problem+json' } },
      ] as const;

    it('aceita a recomendação, relê a lista, e o tipo sai da lista de pendências', async () => {
      p = await montarPagina([laudo], { pendencias: [ajuste()] });
      await abrirAceite();
      p.http.match(ATOS(laudo.id));
      expect(p.store.detalheAberto()).toBe(false);
      expect(dialogoDoAceite().textContent).toContain('Pessoal sensível');
      await confirmar();

      const post = p.http.expectOne(ACEITE(laudo.id));
      expect(post.request.method).toBe('POST');
      expect(post.request.headers.get('Idempotency-Key')).toBeTruthy();
      post.flush(...sucesso());
      await p.recarregarCom([
        {
          ...laudo,
          classificacaoProtecao: codigoComRotulo(
            ClassificacaoDeProtecaoCodigo.SENSIVEL,
            'Sensível',
          ),
        },
      ]);

      expect(botao('Aceitar recomendação')).toBeUndefined();
      expect(texto()).toContain('Aprovada');
      expect(p.sucessos).toHaveBeenCalledWith('Recomendação aceita', 'LAUDO_MEDICO');
    });

    it('a recusa fica no diálogo, com a mensagem da API, e relê a situação e a lista', async () => {
      p = await montarPagina([laudo], { pendencias: [ajuste()] });
      await abrirAceite();
      p.http.match(ATOS(laudo.id));
      await confirmar();
      p.http.expectOne(ACEITE(laudo.id)).flush(
        ...falha(422, {
          code: 'uniplus.configuracao.protecao_do_catalogo.recomendacao_incompativel_com_a_hipotese_legal',
          title: 'A base legal do item não cabe na classificação recomendada',
        }),
      );
      await p.propagar();

      expect(p.edicao.confirmandoAceite()).toBe(true);
      expect(dialogoDoAceite().textContent).toContain(
        'A base legal do item não cabe na classificação recomendada',
      );
      p.atenderProtecao([ajuste()]);
      p.http.expectOne((r) => r.url === LISTA).flush([laudo]);
      await p.propagar();
      expect(p.erros).not.toHaveBeenCalled();
    });

    it('o 5xx repete a Idempotency-Key e avisa por toast; a recusa 4xx troca a chave', async () => {
      p = await montarPagina([laudo], { pendencias: [ajuste()] });
      await abrirAceite();
      p.http.match(ATOS(laudo.id));

      await confirmar();
      const primeira = p.http.expectOne(ACEITE(laudo.id));
      const chave = primeira.request.headers.get('Idempotency-Key');
      primeira.flush(...falha(503));
      await p.propagar();
      expect(p.erros).toHaveBeenCalledTimes(1);
      p.atenderProtecao([ajuste()]);
      p.http.expectOne((r) => r.url === LISTA).flush([laudo]);
      await p.propagar();

      await confirmar();
      const segunda = p.http.expectOne(ACEITE(laudo.id));
      expect(segunda.request.headers.get('Idempotency-Key')).toBe(chave);
      segunda.flush(...falha(422));
      await p.propagar();
      p.atenderProtecao([ajuste()]);
      p.http.expectOne((r) => r.url === LISTA).flush([laudo]);
      await p.propagar();

      await confirmar();
      const terceira = p.http.expectOne(ACEITE(laudo.id));
      expect(terceira.request.headers.get('Idempotency-Key')).not.toBe(chave);
      terceira.flush(...sucesso());
      await p.recarregarCom([laudo]);
    });

    it('cancelar o aceite fecha sem requisição e leva o foco ao título da lista', async () => {
      p = await montarPagina([laudo], { pendencias: [ajuste()] });
      await abrirAceite();
      p.http.match(ATOS(laudo.id));
      (
        dialogoDoAceite().querySelector('[data-testid="confirm-dialog-cancel"]') as HTMLElement
      ).click();
      await p.propagar();
      await p.propagar();

      p.http.expectNone(ACEITE(laudo.id));
      expect(p.edicao.confirmandoAceite()).toBe(false);
      expect(document.activeElement).toBe(p.elemento(TITULO_DA_LISTA));
    });
  });
});
