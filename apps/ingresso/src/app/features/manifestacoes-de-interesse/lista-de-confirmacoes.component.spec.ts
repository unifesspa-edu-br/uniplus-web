import { afterEach, describe, expect, it } from 'vitest';
import type { ManifestacaoDaChamadaDto } from '@uniplus/shared-data/selecao';
import {
  CONSULTAR,
  CODIGO_DE_PRAZO_NAO_ENCONTRADO,
  abrir,
  leituraDoPrazo,
  recusar,
  rotaDaLista,
  type Previsao,
  type TelaDaManifestacao,
} from './manifestacao-de-interesse.testing';

const CONFIRMADA_EM = '2027-02-11T13:30:00+00:00';
const curso = (nome: string | null) => ({
  ofertaCursoId: '01960000-0000-7000-8000-000000000100',
  nome,
});

describe('lista de quem confirmou o interesse', () => {
  let tela: TelaDaManifestacao;

  afterEach(() => tela.api.verify());

  async function listar(
    itens: readonly ManifestacaoDaChamadaDto[],
    previsao: Previsao = 'CONFIRMA_A_CADA_CHAMADA',
  ) {
    tela = await abrir({ permissoes: [CONSULTAR], previsao });
    await recusar(tela, leituraDoPrazo(tela), 404, CODIGO_DE_PRAZO_NAO_ENCONTRADO);
    await tela.responder(rotaDaLista(), itens);
  }

  const cabecalhos = () =>
    [...tela.host.querySelectorAll('thead th')].map((th) => th.textContent?.trim());
  const celulas = () =>
    [...tela.host.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.children].map((celula) => celula.textContent?.trim()),
    );

  it('mostra inscrição, curso e data e hora de Belém', async () => {
    await listar([
      {
        id: '01960000-0000-7000-8000-000000000001',
        numeroInscricao: '2027-000001',
        curso: curso('Curso Fictício'),
        confirmadaEm: CONFIRMADA_EM,
      },
      {
        id: '01960000-0000-7000-8000-000000000002',
        numeroInscricao: '2027-000002',
        curso: curso(null),
        confirmadaEm: CONFIRMADA_EM,
      },
    ]);

    expect(cabecalhos()).toEqual(['Inscrição', 'Curso', 'Confirmada em (horário de Belém)']);
    expect(celulas()[0]).toEqual(['2027-000001', 'Curso Fictício', '11/02/2027 às 10:30']);
    expect(celulas()[1][1]).toBe('Não informado');
  });

  it('omite dados internos ausentes e informa que o curso não veio', async () => {
    await listar([{ id: '01960000-0000-7000-8000-000000000001', numeroInscricao: '2027-000001' }]);

    expect(cabecalhos()).toEqual(['Inscrição', 'Curso']);
    expect(celulas()).toEqual([['2027-000001', 'Não informado']]);
  });

  it('informa quando o curso é nulo', async () => {
    await listar([{ id: '00000000-0000-4000-8000-000000000001', curso: null }]);

    expect(cabecalhos()).toEqual(['Curso']);
    expect(celulas()).toEqual([['Não informado']]);
  });

  it('mostra o curso não informado quando ele falta em todas as linhas', async () => {
    await listar([
      { id: '01960000-0000-7000-8000-000000000001' },
      { id: '01960000-0000-7000-8000-000000000002' },
    ]);

    expect(cabecalhos()).toEqual(['Curso']);
    expect(celulas()).toEqual([['Não informado'], ['Não informado']]);
  });

  it('tem mensagem própria quando ninguém confirmou', async () => {
    await listar([]);

    expect(tela.texto()).toContain('Ainda não há confirmação de interesse nesta chamada');
  });

  it('explica por que a lista não indica quem já foi convocado', async () => {
    await listar([], 'UMA_VEZ');

    expect(tela.texto()).toContain('não indica quem já foi convocado');
    expect(tela.texto()).toContain('quem já tinha sido convocado não confirma');
    expect(tela.texto()).toContain('foi convocado depois continua na lista');
  });

  it('a cada chamada, não diz que quem já foi convocado deixa de confirmar', async () => {
    await listar([]);

    expect(tela.texto()).not.toContain('quem já tinha sido convocado não confirma');
  });

  it.each([
    [403, 'uniplus.auth.forbidden'],
    [404, 'uniplus.selecao.manifestacao_de_interesse.prazo_nao_encontrado'],
  ])('com a consulta recusada (%i), não mostra linhas', async (status, codigo) => {
    tela = await abrir({ permissoes: [CONSULTAR] });
    await recusar(tela, leituraDoPrazo(tela), 404, CODIGO_DE_PRAZO_NAO_ENCONTRADO);
    const pedido = tela.api.expectOne((p) => p.url === rotaDaLista());
    await recusar(tela, pedido, status, codigo);

    expect(tela.host.querySelector('table')).toBeNull();
    expect(tela.texto()).not.toContain('Ainda não há confirmação');
  });
});
