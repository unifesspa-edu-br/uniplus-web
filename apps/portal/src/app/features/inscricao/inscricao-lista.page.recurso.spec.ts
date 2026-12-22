import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA } from '@uniplus/shared-core/http';
import { type RecursoDaInscricaoDto, SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';

import { CenarioDaListaDeInscricoes, inscricao } from './inscricao-lista.page.testing';
import {
  ApiDoRecursoSimulada,
  IDENTIFICACAO,
  PRAZO_TERMINADO,
  naLista,
  naListaComRecurso,
  recusar,
} from './recursos/recurso.testing';

const { processoSeletivoId: PROCESSO, prazoDeRecursoId: PRAZO } = IDENTIFICACAO;
const RECURSOS = `/inscricao/${PROCESSO}/recursos`;
const FIM_DO_PRAZO = 'até as 23h59 de 28/01/2027 (horário de Belém)';
const PUBLICADO_EM = '26/01/2027, 18:00, horário de Belém';
const RESULTADO = `Resultado da classificação publicado em ${PUBLICADO_EM}`;
const ENVIO_DA_VERSAO_2 = 'Versão 2, enviada em 27/01/2027, 11:05, horário de Belém';
const ENVIADA = inscricao(PROCESSO, SituacaoInscricaoCodigo.ENVIADA, 'Medicina 2027');

describe('InscricaoListaPage — acesso ao recurso', () => {
  let cenario: CenarioDaListaDeInscricoes;
  let api: ApiDoRecursoSimulada;

  beforeEach(() => {
    cenario = CenarioDaListaDeInscricoes.preparar();
    api = new ApiDoRecursoSimulada();
  });

  afterEach(() => {
    api.api.verify();
    cenario.restaurar();
  });

  async function mostrar(...prazos: readonly RecursoDaInscricaoDto[]): Promise<void> {
    await cenario.carregar([ENVIADA]);
    api.responderLista(...prazos);
    await cenario.assentar();
  }

  function links(): { texto: string; endereco: string | null }[] {
    return [...cenario.tela().querySelectorAll('a')].map((link) => ({
      texto: link.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      endereco: link.getAttribute('href'),
    }));
  }

  function normalizado(elemento: Element | null | undefined): string {
    return elemento?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  function anuncio(): Element | null {
    return cenario.tela().querySelector('ptl-recurso-na-inscricao [aria-live="polite"]');
  }

  /** O que se vê do recurso, sem o anúncio para leitor de tela. */
  function textoDoRecurso(): string {
    const recurso = cenario.tela().querySelector('ptl-recurso-na-inscricao');
    return normalizado(recurso).replace(normalizado(anuncio()), '').trim();
  }

  it('com o prazo aberto, diz o resultado e até quando, e o link leva ao formulário', async () => {
    await mostrar(naLista());

    expect(textoDoRecurso()).toContain('Você ainda não enviou recurso');
    expect(textoDoRecurso()).toContain(RESULTADO);
    expect(textoDoRecurso()).toContain(`Prazo do recurso: ${FIM_DO_PRAZO}.`);
    expect(links()).toEqual([
      {
        texto: `Apresentar recurso: ${RESULTADO}, inscrição em Medicina 2027`,
        endereco: `${RECURSOS}/${PRAZO}`,
      },
    ]);
  });

  it('com recurso enviado e prazo aberto, oferece só a alteração', async () => {
    await mostrar(naListaComRecurso(2));

    expect(textoDoRecurso()).toContain(ENVIO_DA_VERSAO_2);
    expect(links().map((l) => l.texto)).toEqual([
      `Alterar recurso: ${RESULTADO}, inscrição em Medicina 2027`,
    ]);
  });

  it('com o prazo terminado e sem recurso, diz que terminou e não oferece ação', async () => {
    await mostrar(naLista(PRAZO_TERMINADO));

    expect(textoDoRecurso()).toContain('O prazo do recurso terminou. Nenhum recurso foi enviado.');
    expect(textoDoRecurso()).not.toContain(FIM_DO_PRAZO);
    expect(links()).toEqual([]);
  });

  it('com o prazo terminado, quem enviou recurso pode vê-lo', async () => {
    await mostrar(naListaComRecurso(2, PRAZO_TERMINADO));

    expect(textoDoRecurso()).toContain(
      'O prazo do recurso terminou. Vale a versão 2, enviada em 27/01/2027, 11:05, horário de Belém',
    );
    expect(links()).toEqual([
      {
        texto: `Ver recurso: ${RESULTADO}, inscrição em Medicina 2027`,
        endereco: `${RECURSOS}/${PRAZO}`,
      },
    ]);
  });

  it('com outro impedimento, mostra a mensagem da API no lugar do prazo', async () => {
    const mensagem = 'Sua inscrição não admite recurso neste processo.';
    const impedimento = { codigo: 'uniplus.selecao.recurso.outro', mensagem };
    await mostrar(naLista({ podeApresentar: false, impedimento }));

    expect(textoDoRecurso()).toContain(mensagem);
    expect(textoDoRecurso()).not.toContain(FIM_DO_PRAZO);
    expect(links()).toEqual([]);
  });

  it('sem prazo de recurso, como antes da divulgação do resultado, não mostra nada', async () => {
    await mostrar();

    expect(textoDoRecurso()).toBe('');
  });

  const NAO_CONSULTADO = 'Não foi possível consultar o prazo de recurso.';

  it.each([
    [403, 'uniplus.autorizacao.acesso_negado', NAO_CONSULTADO],
    [404, 'uniplus.rota.desconhecida', NAO_CONSULTADO],
    [404, 'uniplus.selecao.inscricao.nao_encontrada', ''],
  ])('a recusa %i %s não tira a pessoa da lista', async (status, code, aviso) => {
    await cenario.carregar([ENVIADA]);
    const pedido = api.pedidoDaLista();

    recusar(pedido, { status, code });
    await cenario.assentar();

    expect(pedido.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    if (aviso) expect(textoDoRecurso()).toContain(aviso);
    else expect(textoDoRecurso()).toBe('');
    expect(cenario.itens()).toHaveLength(1);
  });

  it.each(['lista', 'cards'] as const)(
    'na visão %s, a resposta que chega depois é anunciada numa região que já existia',
    async (visao) => {
      cenario.escolherVisao(visao);
      await cenario.carregar([ENVIADA]);
      const regiao = anuncio();
      expect(normalizado(regiao)).toBe('');

      api.responderLista(naLista());
      await cenario.assentar();

      expect(anuncio()).toBe(regiao);
      expect(normalizado(regiao)).toBe(
        'Há informação sobre recurso na inscrição em Medicina 2027.',
      );
    },
  );

  it('a falha passageira é informada, com o caminho para tentar de novo', async () => {
    await cenario.carregar([ENVIADA]);

    api.pedidoDaLista().error(new ProgressEvent('error'));
    await cenario.assentar();

    expect(textoDoRecurso()).toContain('Não foi possível consultar o prazo de recurso.');
    expect(links()).toEqual([
      { texto: 'Ver recursos: inscrição em Medicina 2027', endereco: RECURSOS },
    ]);
  });

  it('a lista aparece com as ações antes de o prazo de recurso responder', async () => {
    await cenario.carregar([ENVIADA]);

    expect(cenario.botao('Ver comprovante')).not.toBeNull();
    expect(textoDoRecurso()).toBe('');
    api.responderLista();
  });

  it('a visão em cartões também mostra o acesso ao recurso', async () => {
    cenario.escolherVisao('cards');
    await mostrar(naLista());

    const cartao = cenario.tela().querySelector('article.card');
    expect(cartao?.querySelector('a')?.getAttribute('href')).toBe(`${RECURSOS}/${PRAZO}`);
  });

  it('a inscrição que não foi enviada não consulta o recurso', async () => {
    await cenario.carregar([
      inscricao(PROCESSO, SituacaoInscricaoCodigo.RASCUNHO, 'Medicina 2027'),
    ]);

    expect(cenario.tela().querySelector('ptl-recurso-na-inscricao')).toBeNull();
  });

  it('a inscrição cancelada não mostra o recurso da que a substituiu no mesmo processo', async () => {
    const cancelada = inscricao(PROCESSO, SituacaoInscricaoCodigo.CANCELADA, 'Medicina 2027');
    await cenario.carregar([
      { ...cancelada, inscricaoId: 'i-cancelada', numeroDoUltimoComprovante: 1 },
      ENVIADA,
    ]);

    api.responderLista(naListaComRecurso(2));
    await cenario.assentar();

    const comRecurso = Array.from(cenario.itens()).filter((item) =>
      item.querySelector('ptl-recurso-na-inscricao'),
    );
    expect(comRecurso).toHaveLength(1);
    // Só a inscrição enviada pode ser corrigida: é ela que mostra o recurso.
    expect(comRecurso[0].textContent).toContain('Corrigir dados');
  });

  describe('com a lista aberta até o fim do prazo', () => {
    const UM_MINUTO = 60_000;
    const UM_DIA = 24 * 60 * UM_MINUTO;
    const A_UM_MINUTO_DO_FIM = '2027-01-29T02:59:00Z';

    function anuncioDoFim(...resultados: readonly string[]): string {
      return `Prazo de recurso terminado na inscrição em Medicina 2027: ${resultados.join(', ')}.`;
    }

    async function abrirEm(agora: string, ...prazos: readonly RecursoDaInscricaoDto[]) {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
      vi.setSystemTime(new Date(agora));
      await mostrar(...prazos);
    }

    async function consultarDeNovo(espera: number, ...prazos: readonly RecursoDaInscricaoDto[]) {
      await vi.advanceTimersByTimeAsync(espera);
      await cenario.assentar();
      api.responderLista(...prazos);
      await cenario.assentar();
    }

    afterEach(() => vi.useRealTimers());

    it.each([
      ['um minuto', A_UM_MINUTO_DO_FIM, UM_MINUTO, 1],
      ['três dias', '2027-01-26T03:00:00Z', UM_DIA, 3],
    ])('aberta a %s do fim, retira a ação e anuncia o fim', async (_, agora, espera, consultas) => {
      await abrirEm(agora, naLista());

      for (let consulta = 1; consulta < consultas; consulta++) {
        await consultarDeNovo(espera, naLista());
      }
      await consultarDeNovo(espera, naLista(PRAZO_TERMINADO));

      expect(textoDoRecurso()).toContain('O prazo do recurso terminou.');
      expect(links()).toEqual([]);
      expect(normalizado(anuncio())).toBe(anuncioDoFim(RESULTADO));
    });

    it('com o relógio adiantado, tenta de novo até a API encerrar o prazo', async () => {
      await abrirEm(A_UM_MINUTO_DO_FIM, naLista());

      await consultarDeNovo(UM_MINUTO, naLista());
      expect(links()).toHaveLength(1);
      await consultarDeNovo(UM_MINUTO, naLista(PRAZO_TERMINADO));

      expect(links()).toEqual([]);
    });

    it('com dois prazos, anuncia o que terminou enquanto o outro segue aberto', async () => {
      const resultado = { ...naLista().resultado, tipoNome: 'Resultado da nota' };
      const outro = naLista({
        prazoDeRecursoId: '01a30000-0000-7000-8000-0000000000b2',
        resultado,
        prazo: { ...naLista().prazo, encerraEm: '2027-02-10T03:00:00Z' },
      });
      await abrirEm(A_UM_MINUTO_DO_FIM, naLista(), outro);

      await consultarDeNovo(UM_MINUTO, naLista(PRAZO_TERMINADO), outro);

      expect(normalizado(anuncio())).toBe(anuncioDoFim(RESULTADO));
      expect(links()).toHaveLength(1);
    });

    it('com o mesmo resultado publicado duas vezes, o anúncio e os links dizem qual é qual', async () => {
      const segundo = naLista({
        prazoDeRecursoId: '01a30000-0000-7000-8000-0000000000b2',
        resultado: { ...naLista().resultado, publicadoEm: '2027-02-01T21:00:00Z' },
        prazo: { ...naLista().prazo, encerraEm: '2027-02-10T03:00:00Z' },
      });
      await abrirEm(A_UM_MINUTO_DO_FIM, naLista(), segundo);

      expect(new Set(links().map(({ texto }) => texto)).size).toBe(2);
    });
  });
});
