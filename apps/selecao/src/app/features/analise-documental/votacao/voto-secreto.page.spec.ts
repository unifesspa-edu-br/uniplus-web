import { RespostaDaConferenciaCodigo, SentidoDoMotivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  APURADA,
  APURADA_PARA_QUEM_CONDUZ,
  comParticipacao,
  TelaDaVotacao,
  VOTACAO_ABERTA,
} from './votacao.testing';

const COM_O_MEU_VOTO = comParticipacao({
  meuVoto: {
    sentido: { codigo: SentidoDoMotivoCodigo.FAVORAVEL, rotulo: 'Favorável' },
    marcacoes: [
      { chave: 'c1', texto: 'Comprovante', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
    ],
    observacao: 'Conferi o comprovante.',
  },
});

/** As partes da tela que falam da votação; o cadastro, fora delas, tem datas próprias. */
const PARTES_DA_VOTACAO = [
  'sel-situacao-da-votacao',
  'sel-resultado-da-votacao',
  'sel-encerramento-da-votacao',
  'sel-trabalho-da-votacao',
].join(', ');

const DATA_OU_HORA = /\d{1,2}\/\d{1,2}|\d{1,2}:\d{2}|\d{1,2}h\d{2}/;

describe('CadastroDaVotacaoPage: o voto é secreto', () => {
  let tela: TelaDaVotacao;

  beforeEach(() => {
    tela = new TelaDaVotacao();
  });

  afterEach(() => tela.desmontar());

  const integrantes = () => tela.todos('sel-situacao-da-votacao li').map((item) => item.outerHTML);

  it.each([
    ['aberta, com o meu voto', COM_O_MEU_VOTO],
    ['decidida, vista por quem integra a banca', APURADA],
    ['decidida, vista por quem conduz', APURADA_PARA_QUEM_CONDUZ],
  ])('votação %s: não mostra data nem hora de voto', async (_, votacao) => {
    await tela.abrirCom(votacao);

    const partes = tela.todos(PARTES_DA_VOTACAO).map((parte) => parte.textContent);
    expect(partes.join(' ')).not.toMatch(DATA_OU_HORA);
  });

  it('a lista dos integrantes é a mesma antes e depois dos votos', async () => {
    await tela.abrirCom({ ...VOTACAO_ABERTA, votosRegistrados: 0, faltam: 2 });
    const antes = integrantes();

    await tela.clicar('Atualizar votação');
    await tela.responderVotacao({ ...VOTACAO_ABERTA, votosRegistrados: 2, faltam: 0 });

    expect(antes).toHaveLength(VOTACAO_ABERTA.lugares.length);
    expect(integrantes()).toEqual(antes);
  });

  it('mostra cada observação só com o texto, na ordem em que a API a manda', async () => {
    const desfavoraveis = ['Falta a assinatura.', 'A renda não confere.'];
    await tela.abrirCom({
      ...APURADA_PARA_QUEM_CONDUZ,
      observacoes: { favoraveis: [], desfavoraveis },
    });

    const observacoes = tela.todos('sel-resultado-da-votacao li');
    expect(observacoes.map((item) => item.textContent)).toEqual(desfavoraveis);
  });

  it('quando falta o voto da presidência, repete o motivo da API sem dizer quem falta', async () => {
    const mensagem =
      'Com esta quantidade de votos, a votação ainda não pode ser encerrada. Aguarde os votos que faltam.';
    await tela.abrirCom(
      comParticipacao({
        conduz: true,
        impedimentosDoEncerramento: [
          { codigo: 'uniplus.selecao.banca.presidente_sem_voto', mensagem },
        ],
      }),
    );

    const secao = tela.um('sel-encerramento-da-votacao section');
    expect(secao.textContent).toContain(mensagem);
    expect(secao.textContent).not.toMatch(/presid/i);
    expect(secao.querySelector('button')).toBeNull();
  });
});
