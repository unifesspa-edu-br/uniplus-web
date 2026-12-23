import { HttpHeaders } from '@angular/common/http';
import { Subject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type ApiResult, apiFailure, apiOk } from '@uniplus/shared-core/http';
import {
  type ConvocacaoDaInscricaoDto,
  SituacaoInscricaoCodigo,
} from '@uniplus/shared-data/selecao';
import { observarAvisos } from '@uniplus/shared-testing';

import { ABERTO, CONVOCACAO, OUTRA_CONVOCACAO } from './convocacao/convocacao.testing';
import { CenarioDaListaDeInscricoes, INSCRICOES, inscricao } from './inscricao-lista.page.testing';

const FALHA = apiFailure(
  { type: 'about:blank', title: 'Falha ao ler.', status: 500, code: 'x', traceId: '' },
  500,
  new HttpHeaders(),
);

const CONVOCACOES: Record<string, readonly ConvocacaoDaInscricaoDto[]> = {
  p2: [CONVOCACAO],
  p3: [{ ...OUTRA_CONVOCACAO, nomeDoCurso: 'Letras, licenciatura, Marabá, matutino' }],
};
const AVISO_DO_P2 =
  'Inscrição em Bolsa de iniciação científica: você foi convocado para a habilitação.';
const AVISO_DO_P3 = 'Inscrição em Morada estudantil: você foi convocado para a habilitação.';

const comConvocacoes = (convocacoes: readonly ConvocacaoDaInscricaoDto[]) =>
  apiOk(convocacoes, 200, new HttpHeaders());
const texto = (elemento: Element | null | undefined): string =>
  elemento?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

describe('InscricaoListaPage — convites da convocação', () => {
  let cenario: CenarioDaListaDeInscricoes;

  beforeEach(() => {
    cenario = CenarioDaListaDeInscricoes.preparar();
  });

  afterEach(() => cenario.restaurar());

  it('só consulta as convocações das inscrições enviadas', async () => {
    await cenario.carregar([
      inscricao('rascunho', SituacaoInscricaoCodigo.RASCUNHO, 'Processo A'),
      inscricao('enviada', SituacaoInscricaoCodigo.ENVIADA, 'Processo B'),
      inscricao('cancelada', SituacaoInscricaoCodigo.CANCELADA, 'Processo C'),
    ]);

    expect(cenario.listarConvocacoes.mock.calls).toEqual([['enviada']]);
  });

  it.each(['lista', 'cards'] as const)(
    'na visão em %s, cada inscrição mostra a sua convocação e leva ao formulário dela',
    async (visao) => {
      cenario.listarConvocacoes.mockImplementation((id) => of(comConvocacoes(CONVOCACOES[id])));
      cenario.escolherVisao(visao);
      await cenario.carregar(INSCRICOES);
      await cenario.assentar();

      const cartoes = [...cenario.tela().querySelectorAll('.inscricao-lista-item, article.card')];
      const convites = cartoes.map((cartao) => [
        texto(cartao.querySelector('h2')),
        ...[...cartao.querySelectorAll('ptl-convites-da-inscricao a')].flatMap((link) => [
          texto(link),
          link.getAttribute('href'),
        ]),
      ]);
      expect(convites).toEqual([
        ['Auxílio estudantil 2026'],
        [
          'Bolsa de iniciação científica',
          'Preencher formulário da 1ª chamada, Física, licenciatura, Marabá, noturno',
          `/inscricao/p2/convocacoes/${CONVOCACAO.id}/formularios/HABILITACAO`,
        ],
        [
          'Morada estudantil',
          'Preencher formulário da 2ª chamada, Letras, licenciatura, Marabá, matutino',
          `/inscricao/p3/convocacoes/${OUTRA_CONVOCACAO.id}/formularios/HABILITACAO`,
        ],
        ['Auxílio transporte'],
      ]);
    },
  );

  describe('anúncio ao leitor de tela', () => {
    let respostas: Record<string, Subject<ApiResult<readonly ConvocacaoDaInscricaoDto[]>>>;
    let avisos: string[];

    beforeEach(async () => {
      respostas = { p2: new Subject(), p3: new Subject() };
      cenario.listarConvocacoes.mockImplementation((id) => respostas[id]);
      avisos = observarAvisos(cenario.tela());
      await cenario.carregar(INSCRICOES);
    });

    const responder = (id: string, convocacoes: readonly ConvocacaoDaInscricaoDto[]): void =>
      respostas[id].next(comConvocacoes(convocacoes));

    it('o convite que chega depois da lista é anunciado com o nome do processo', async () => {
      expect(cenario.itens()).toHaveLength(INSCRICOES.length);
      expect(avisos).toEqual([]);

      responder('p3', CONVOCACOES['p3']);
      await cenario.assentar();

      expect(avisos).toEqual([AVISO_DO_P3]);
    });

    const comPedidos = (convocacao: ConvocacaoDaInscricaoDto, itensAReenviar: number) => ({
      ...convocacao,
      formularios: [{ ...ABERTO, itensComPedidoDeReenvio: 3, itensAReenviar }],
    });

    it.each([
      ['1 item', [comPedidos(CONVOCACAO, 1)]],
      ['3 itens', [comPedidos(CONVOCACAO, 1), comPedidos(OUTRA_CONVOCACAO, 2)]],
    ])('diz também que a análise pediu o reenvio de %s', async (quantidade, convocacoes) => {
      responder('p2', convocacoes);
      await cenario.assentar();

      expect(avisos).toEqual([`${AVISO_DO_P2} A análise pediu o reenvio de ${quantidade}.`]);
    });

    it('com os pedidos já atendidos, anuncia só a convocação', async () => {
      responder('p2', [comPedidos(CONVOCACAO, 0)]);
      await cenario.assentar();

      expect(avisos).toEqual([AVISO_DO_P2]);
    });

    it('quem não foi convocado não ouve nada', async () => {
      responder('p2', []);
      responder('p3', []);
      await cenario.assentar();

      expect(avisos).toEqual([]);
    });

    it('dois convites que chegam juntos são anunciados no mesmo aviso', async () => {
      responder('p2', CONVOCACOES['p2']);
      responder('p3', CONVOCACOES['p3']);
      await cenario.assentar();

      expect(avisos).toEqual([`${AVISO_DO_P2} ${AVISO_DO_P3}`]);
    });

    it('o segundo convite, mais demorado, não repete o primeiro', async () => {
      responder('p2', CONVOCACOES['p2']);
      await cenario.assentar();
      responder('p3', CONVOCACOES['p3']);
      await cenario.assentar();

      expect(avisos).toEqual([AVISO_DO_P2, AVISO_DO_P3]);
    });

    it('trocar de visão mostra o convite de novo sem repetir o anúncio', async () => {
      responder('p2', CONVOCACOES['p2']);
      await cenario.assentar();
      cenario.escolherVisao('cards');
      await cenario.assentar();
      responder('p2', CONVOCACOES['p2']);
      await cenario.assentar();

      expect(cenario.tela().querySelectorAll('article.card li.convite')).toHaveLength(1);
      expect(avisos).toEqual([AVISO_DO_P2]);
    });
  });

  it('a falha das convocações não tira da tela as inscrições, as ações nem o comprovante', async () => {
    cenario.listarConvocacoes.mockImplementation(() => of(FALHA));
    await cenario.carregar(INSCRICOES);
    await cenario.assentar();

    expect(cenario.itens()).toHaveLength(INSCRICOES.length);
    expect(cenario.itens()[0].querySelector('[role="alert"]')).toBeNull();
    expect(cenario.itens()[1].querySelector('[role="alert"]')?.textContent).toContain(
      'Falha ao ler.',
    );
    expect(cenario.rotulosDe(cenario.itens()[1])).toContain('Ver comprovante');
  });
});
