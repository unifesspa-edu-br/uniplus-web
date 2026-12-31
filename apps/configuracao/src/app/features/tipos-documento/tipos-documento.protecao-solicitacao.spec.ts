import { SituacaoDaAprovacaoCodigo } from '@uniplus/shared-data/configuracao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { afterEach, describe, expect, it } from 'vitest';
import { PROTECAO_URL, Pagina, montarPagina, problema } from './tipos-documento.testing';
import { diploma, laudo, pendencia } from './tipos-documento.exemplos.testing';
import {
  CAUSAS_SEM_LUGAR_NA_TELA,
  MENSAGENS_DO_CAMPO,
  TITULO_DA_FALHA_DO_SERVIDOR,
  duasCausasDoCampo,
  falhaDoServidorComCausa,
} from '../../shared/formulario/recusas.testing';
import { apoioDaProtecao } from './tipos-documento.protecao.testing';

const PENDENTE = codigoComRotulo(SituacaoDaAprovacaoCodigo.PENDENTE, 'Pendente');
const SOLICITADA = codigoComRotulo(SituacaoDaAprovacaoCodigo.SOLICITADA, 'Solicitada');
const SOLICITACOES = `${PROTECAO_URL}/solicitacoes`;

describe('TiposDocumentoPage — solicitação da proteção de dados', () => {
  let p: Pagina;
  afterEach(() => p.encerrar());
  const { texto, botao, ajuste } = apoioDaProtecao(() => p);

  describe('envio da solicitação', () => {
    const dialogo = (): HTMLDialogElement =>
      p.elemento('cfg-solicitacao-da-protecao-dialog dialog') as HTMLDialogElement;
    const caixas = (): HTMLInputElement[] => [
      ...dialogo().querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]'),
    ];
    const todos = (): HTMLInputElement =>
      dialogo().querySelector<HTMLInputElement>('thead input[type="checkbox"]') as HTMLInputElement;
    const enviar = (): HTMLButtonElement =>
      [...dialogo().querySelectorAll<HTMLButtonElement>('button')].find((b) =>
        /^Enviar \d+ it/u.test(b.textContent?.trim() ?? ''),
      ) as HTMLButtonElement;
    const abrirComDois = async (): Promise<void> => {
      p = await montarPagina([laudo, diploma], {
        pendencias: [
          pendencia(laudo, {
            situacao: PENDENTE,
          }),
          pendencia(diploma, {
            situacao: PENDENTE,
          }),
        ],
      });
      botao('Enviar solicitação')?.click();
      await p.propagar();
      await p.propagar();
    };
    const recusa422 = (corpo: object) =>
      [
        JSON.stringify({ status: 422, ...corpo }),
        {
          status: 422,
          statusText: 'Recusa',
          headers: { 'content-type': 'application/problem+json' },
        },
      ] as const;

    it('oferece "Enviar solicitação" só com item pendente', async () => {
      p = await montarPagina([laudo], {
        pendencias: [
          pendencia(laudo, {
            situacao: SOLICITADA,
          }),
        ],
      });
      expect(botao('Enviar solicitação')).toBeUndefined();
    });

    it('não oferece "Enviar solicitação" nem "Aceitar recomendação" sem a permissão de manter', async () => {
      p = await montarPagina([laudo, diploma], {
        concedidas: [],
        pendencias: [
          pendencia(laudo, {
            situacao: PENDENTE,
          }),
          ajuste(diploma),
        ],
      });
      expect(botao('Enviar solicitação')).toBeUndefined();
      expect(botao('Aceitar recomendação')).toBeUndefined();
    });

    it('o diálogo é largo e lista Item e Sensibilidade, sem o código técnico', async () => {
      p = await montarPagina([laudo], {
        pendencias: [
          pendencia(laudo, {
            situacao: PENDENTE,
          }),
        ],
      });
      botao('Enviar solicitação')?.click();
      await p.propagar();

      expect(dialogo().classList.contains('uni-dialog--largo')).toBe(true);
      expect(
        [...dialogo().querySelectorAll('thead th')].map((th) => th.textContent?.trim()),
      ).toEqual(['Enviar', 'Item', 'Sensibilidade']);
      const t = dialogo().textContent?.replace(/\s+/gu, ' ') ?? '';
      expect(t).toContain('Laudo médico — PcD');
      expect(t).not.toContain('LAUDO_MEDICO');
    });

    it('abre com todos marcados, cada caixa com o nome do item, e o botão diz quantos vão', async () => {
      await abrirComDois();

      expect(caixas().map((c) => c.checked)).toEqual([true, true]);
      expect(caixas().map((c) => c.getAttribute('aria-label'))).toEqual([
        `Enviar ${laudo.nome}`,
        `Enviar ${diploma.nome}`,
      ]);
      expect(todos().checked).toBe(true);
      expect(todos().indeterminate).toBe(false);
      expect(enviar().textContent?.trim()).toBe('Enviar 2 itens');
    });

    it('desmarcar um item deixa "marcar todos" em estado misto e envia só o marcado', async () => {
      await abrirComDois();
      caixas()[1].click();
      await p.propagar();

      expect(todos().indeterminate).toBe(true);
      expect(enviar().textContent?.trim()).toBe('Enviar 1 item');
      enviar().click();
      const post = p.http.expectOne(SOLICITACOES);
      expect(post.request.body).toEqual({ itens: [{ cadastro: 'TIPO_DOCUMENTO', id: laudo.id }] });
      post.flush({ tiposDeDocumento: 1, dados: 0 });
      await p.propagar();
    });

    it('"marcar todos" desmarca tudo, desabilita o envio e volta a marcar tudo', async () => {
      await abrirComDois();
      todos().click();
      await p.propagar();
      expect(caixas().map((c) => c.checked)).toEqual([false, false]);
      expect(
        dialogo().querySelector('.uni-dialog__footer .btn--primary')?.hasAttribute('disabled'),
      ).toBe(true);

      todos().click();
      await p.propagar();
      expect(caixas().map((c) => c.checked)).toEqual([true, true]);
    });

    it('envia a solicitação de todos os pendentes, com chave, e recarrega a situação', async () => {
      p = await montarPagina([laudo], {
        pendencias: [
          pendencia(laudo, {
            situacao: PENDENTE,
          }),
        ],
      });
      botao('Enviar solicitação')?.click();
      await p.propagar();
      await p.propagar();
      enviar().click();
      const post = p.http.expectOne(SOLICITACOES);
      expect(post.request.headers.get('Idempotency-Key')).toBeTruthy();
      post.flush({ tiposDeDocumento: 1, dados: 0 });
      await p.propagar();
      p.atenderProtecao([
        pendencia(laudo, {
          situacao: SOLICITADA,
        }),
      ]);
      await p.propagar();

      expect(botao('Enviar solicitação')).toBeUndefined();
      expect(texto()).toContain('Solicitada');
    });

    it('item recusado como não pendente fica sinalizado na linha e sai da marcação', async () => {
      await abrirComDois();
      enviar().click();
      p.http.expectOne(SOLICITACOES).flush(
        ...recusa422({
          code: 'uniplus.configuracao.protecao_do_catalogo.item_nao_pendente',
          title: 'O item da solicitação não existe ou não está pendente',
          errors: [
            {
              field: 'itens[1].id',
              code: 'uniplus.configuracao.protecao_do_catalogo.item_nao_pendente',
              message: 'O item da solicitação não existe ou não está pendente',
            },
          ],
        }),
      );
      await p.propagar();
      await p.propagar();

      const recusado = caixas()[1];
      expect(recusado.checked).toBe(false);
      expect(recusado.getAttribute('aria-invalid')).toBe('true');
      expect(
        dialogo().querySelector(`[id="${recusado.getAttribute('aria-describedby')}"]`)?.textContent,
      ).toContain('não existe ou não está pendente');
      expect(caixas()[0].checked).toBe(true);
      expect(enviar().textContent?.trim()).toBe('Enviar 1 item');
    });

    it('cada item recusado mostra suas causas e o alerta mostra o título da API', async () => {
      await abrirComDois();
      enviar().click();
      const [doItem0, ...semItem] = CAUSAS_SEM_LUGAR_NA_TELA;
      const errors = [...duasCausasDoCampo('itens[1].id'), doItem0, ...semItem];
      p.http
        .expectOne(SOLICITACOES)
        .flush(...recusa422({ code: 'x', title: 'Solicitação recusada', errors }));
      await p.propagar();
      await p.propagar();

      const descricao = (caixa: HTMLInputElement | undefined) =>
        dialogo().querySelector(`[id="${caixa?.getAttribute('aria-describedby')}"]`)?.textContent;
      for (const mensagem of MENSAGENS_DO_CAMPO) expect(descricao(caixas()[1])).toContain(mensagem);
      expect(descricao(caixas()[0])).toContain(doItem0?.message);
      const alerta = dialogo().querySelector('ui-alert')?.textContent;
      expect(alerta).toContain('Solicitação recusada');
      for (const causa of semItem) expect(alerta).not.toContain(causa.message);
    });

    it.each([0, 502])('sem ProblemDetails (%i), mostra a mensagem padrão', async (status) => {
      await abrirComDois();
      enviar().click();
      const requisicao = p.http.expectOne(SOLICITACOES);
      if (status === 0) requisicao.error(new ProgressEvent('error'));
      else requisicao.flush('Indisponível', { status, statusText: 'Bad Gateway' });
      await p.propagar();

      expect(dialogo().querySelector('ui-alert')?.textContent).toContain(
        'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
      );
      expect(dialogo().querySelector('ui-alert .alert__title')?.textContent?.trim()).toBe(
        'Sem resposta do servidor',
      );
    });

    it('a falha 503 com causa de item não sinaliza a linha e mostra o texto geral', async () => {
      await abrirComDois();
      enviar().click();
      p.http
        .expectOne(SOLICITACOES)
        .flush(...problema(503, falhaDoServidorComCausa('itens[1].id')));
      await p.propagar();
      await p.propagar();

      expect(caixas()[1].getAttribute('aria-invalid')).not.toBe('true');
      expect(caixas()[1].checked).toBe(true);
      expect(dialogo().querySelector('ui-alert')?.textContent).toContain(
        TITULO_DA_FALHA_DO_SERVIDOR,
      );
    });

    it('troca a Idempotency-Key quando a seleção muda depois de uma falha', async () => {
      await abrirComDois();
      enviar().click();
      const primeira = p.http.expectOne(SOLICITACOES);
      const chave = primeira.request.headers.get('Idempotency-Key');
      primeira.flush(...problema(503));
      await p.propagar();

      enviar().click();
      const repetida = p.http.expectOne(SOLICITACOES);
      expect(repetida.request.headers.get('Idempotency-Key')).toBe(chave);
      repetida.flush(...problema(503));
      await p.propagar();

      caixas()[1].click();
      await p.propagar();
      enviar().click();
      const outra = p.http.expectOne(SOLICITACOES);
      expect(outra.request.headers.get('Idempotency-Key')).not.toBe(chave);
      expect(outra.request.body.itens).toHaveLength(1);
      outra.flush({ tiposDeDocumento: 1, dados: 0 });
      await p.propagar();
    });

    it('a solicitação sem quem a aprove fica no diálogo, com a mensagem da API', async () => {
      p = await montarPagina([laudo], {
        pendencias: [
          pendencia(laudo, {
            situacao: PENDENTE,
          }),
        ],
      });
      botao('Enviar solicitação')?.click();
      await p.propagar();
      await p.propagar();
      enviar().click();
      p.http.expectOne(SOLICITACOES).flush(
        ...recusa422({
          code: 'uniplus.configuracao.protecao_do_catalogo.sem_quem_aprove',
          title: 'Ninguém tem a permissão de aprovar a proteção de dados do catálogo',
        }),
      );
      await p.propagar();

      expect(texto()).toContain(
        'Ninguém tem a permissão de aprovar a proteção de dados do catálogo',
      );
      expect(dialogo().querySelector('ui-alert .alert__title')?.textContent?.trim()).toBe(
        'Não foi possível enviar a solicitação',
      );
      expect(botao('Enviar solicitação')).toBeDefined();
    });
  });
});
