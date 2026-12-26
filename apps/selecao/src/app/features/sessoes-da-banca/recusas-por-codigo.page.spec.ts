import { TestBed } from '@angular/core/testing';
import type { HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ACOES,
  BANCA,
  ENDERECO,
  URL_DA_BANCA,
  assentar,
  clicar,
  marcar,
  montar,
  preencher,
  recusar,
  responder,
  sessaoPorVideo,
  sessaoPresencial,
  type Montagem,
} from './sessoes-da-banca.testing';

const DIALOGO = 'dialog[open]';
const S = 'uniplus.selecao.sessao_da_banca';
const CONFIGURACAO_MUDOU = 'uniplus.selecao.ato_da_banca.configuracao_mudou';

const NADA: readonly string[] = [];
const LISTAS: readonly string[] = ['convocacoes-sem-sessao', 'sessoes'];
const TUDO: readonly string[] = ['convocacoes-sem-sessao', 'resumo-das-sessoes', 'sessoes'];

type Acao = 'agendar' | 'agendarPorVideo' | 'alterar' | 'alterarPorVideo' | 'incluir';
/** Onde o texto do servidor aparece: rótulo do campo, a pessoa, o conjunto delas ou o aviso geral. */
type Lugar = 'geral' | 'pessoa' | 'pessoas' | { readonly rotulo: string };

interface Recusa {
  readonly codigo: string;
  readonly status: number;
  readonly acao: Acao;
  readonly campo?: string;
  readonly lugar: Lugar;
  readonly texto: string;
  readonly rele: readonly string[];
}

const RECUSAS: readonly Recusa[] = [
  {
    codigo: `${S}.nao_encontrada`,
    status: 404,
    acao: 'alterar',
    lugar: 'geral',
    texto: 'Sessão não encontrada nesta banca.',
    rele: TUDO,
  },
  {
    codigo: `${S}.precondicao_requerida`,
    status: 428,
    acao: 'incluir',
    lugar: 'geral',
    texto: 'Atualize a agenda e tente de novo.',
    rele: NADA,
  },
  {
    codigo: `${S}.ja_iniciada`,
    status: 409,
    acao: 'alterar',
    lugar: 'geral',
    texto: 'Esta sessão está em andamento.',
    rele: TUDO,
  },
  {
    codigo: `${S}.ja_iniciada`,
    status: 409,
    acao: 'incluir',
    lugar: 'geral',
    texto: 'Esta sessão já começou.',
    rele: TUDO,
  },
  {
    codigo: `${S}.sem_alteracao`,
    status: 422,
    acao: 'alterar',
    lugar: 'geral',
    texto: 'A sessão já está como informado. Altere ao menos um dado.',
    rele: NADA,
  },
  {
    codigo: `${S}.periodo_invalido`,
    status: 422,
    acao: 'agendar',
    campo: 'termino',
    lugar: { rotulo: 'Término' },
    texto: 'Informe um término posterior ao início.',
    rele: NADA,
  },
  {
    codigo: `${S}.antes_do_dia_permitido`,
    status: 422,
    acao: 'agendar',
    campo: 'inicio',
    lugar: { rotulo: 'Início' },
    texto: 'A sessão só pode começar a partir de 03/02/2027.',
    rele: NADA,
  },
  {
    codigo: `${S}.forma_nao_declarada`,
    status: 422,
    acao: 'agendar',
    lugar: 'geral',
    texto: 'Esta banca não declara a forma da sessão na configuração publicada.',
    rele: NADA,
  },
  {
    codigo: `${S}.acesso_invalido`,
    status: 422,
    acao: 'agendar',
    campo: 'local',
    lugar: { rotulo: 'Local' },
    texto: 'Informe o local com até 200 caracteres válidos.',
    rele: NADA,
  },
  {
    codigo: `${S}.acesso_invalido`,
    status: 422,
    acao: 'alterarPorVideo',
    campo: 'linkDaEntrevista',
    lugar: { rotulo: 'Link da entrevista' },
    texto: 'Informe um link que comece com https://.',
    rele: NADA,
  },
  {
    codigo: `${S}.links_da_mesma_sala`,
    status: 422,
    acao: 'agendarPorVideo',
    campo: 'linkDaDiscussao',
    lugar: { rotulo: 'Link da discussão' },
    texto: 'Informe links de salas diferentes para a entrevista e para a discussão.',
    rele: NADA,
  },
  {
    codigo: `${S}.participante_fora_da_chamada`,
    status: 422,
    acao: 'agendar',
    campo: 'participantes[0].convocacaoId',
    lugar: 'pessoa',
    texto: 'Informe uma convocação desta chamada que tenha sido encaminhada a esta banca.',
    rele: NADA,
  },
  {
    codigo: `${S}.videoconferencia_com_varias_pessoas`,
    status: 422,
    acao: 'incluir',
    campo: 'participantes',
    lugar: 'pessoas',
    texto: 'Esta sala já é de outra pessoa.',
    rele: NADA,
  },
  {
    codigo: `${S}.participante_indisponivel`,
    status: 422,
    acao: 'incluir',
    campo: 'participantes[0].participacaoAnteriorId',
    lugar: 'pessoa',
    texto: 'Esta convocação já está nesta sessão. Retire-a do pedido.',
    rele: NADA,
  },
  {
    codigo: CONFIGURACAO_MUDOU,
    status: 409,
    acao: 'agendar',
    lugar: 'geral',
    texto: 'A configuração do processo mudou depois que o acesso foi conferido.',
    rele: TUDO,
  },
];

/** O nome do teste leva só o fim do código: o código inteiro sai cortado. */
function comNome<T extends { readonly codigo: string }>(recusas: readonly T[]) {
  return recusas.map((recusa) => ({ ...recusa, nome: recusa.codigo.split('.').at(-1) }));
}

/** Nestas, a tela fecha o diálogo e troca o texto do servidor pelo aviso próprio. */
const MUDANCAS_DE_OUTRA_PESSOA = [
  { codigo: `${S}.precondicao_falhou`, status: 412, acao: 'alterar' },
  { codigo: `${S}.participacao_mudou`, status: 409, acao: 'incluir' },
  { codigo: `${S}.participacao_mudou`, status: 409, acao: 'agendar' },
] as const;

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

async function abrirAgendamento(numero: string, rotuloDoAcesso: string): Promise<Montagem> {
  const montagem = await montar();
  await responder(montagem);
  await marcar(montagem.tela, numero);
  await clicar(montagem.tela, 'Agendar sessão');
  preencher(montagem.tela, 'Início', '2027-02-03T09:00');
  preencher(montagem.tela, 'Término', '2027-02-03T09:30');
  preencher(montagem.tela, rotuloDoAcesso, 'https://sala.exemplo.invalid/a');
  await clicar(montagem.tela, 'Agendar sessão', DIALOGO);
  return montagem;
}

async function alterar(sessao = sessaoPresencial({ acoes: ACOES })): Promise<Montagem> {
  const montagem = await montar();
  await responder(montagem, { sessoes: [sessao] });
  await clicar(montagem.tela, 'Alterar');
  await clicar(montagem.tela, 'Salvar alteração', DIALOGO);
  return montagem;
}

async function incluir(): Promise<Montagem> {
  const montagem = await montar();
  await responder(montagem, { sessoes: [sessaoPresencial({ acoes: ACOES })] });
  await marcar(montagem.tela, '20270000111');
  await clicar(montagem.tela, 'Incluir pessoas');
  await clicar(montagem.tela, 'Incluir', DIALOGO);
  return montagem;
}

const ENVIOS: Record<Acao, () => Promise<Montagem>> = {
  agendar: () => abrirAgendamento('20270000111', 'Local'),
  agendarPorVideo: () => abrirAgendamento('20270000333', 'Link da entrevista'),
  alterar: () => alterar(),
  alterarPorVideo: () => alterar(sessaoPorVideo({ acoes: ACOES })),
  incluir,
};

interface Devolvida {
  readonly codigo: string;
  readonly status: number;
  readonly acao: Acao;
  readonly campo?: string;
  readonly texto: string;
}

/** Como a API responde: a causa com campo vai também em `errors[]`. */
async function recusado({ codigo, status, acao, campo, texto }: Devolvida): Promise<Montagem> {
  const montagem = await ENVIOS[acao]();
  const errors = campo ? [{ field: campo, code: codigo, message: texto }] : undefined;
  const gravacao = montagem.http.expectOne((req) => req.method === 'POST');
  recusar(gravacao, status, { code: codigo, detail: texto, errors });
  await assentar(montagem.tela);
  return montagem;
}

function leiturasPedidas(http: HttpTestingController): string[] {
  return http
    .match((req) => req.method === 'GET')
    .map(({ request }) => request.url.replace(`${URL_DA_BANCA}/`, ''))
    .sort();
}

function textoDe(seletor: string): string {
  const elementos = Array.from(document.querySelectorAll(`${DIALOGO} ${seletor}`));
  return elementos.map((elemento) => elemento.textContent?.trim()).join(' ');
}

function erroDoCampo(rotulo: string): string {
  const campos = Array.from(document.querySelectorAll(`${DIALOGO} label.field`));
  const campo = campos.find((candidato) => candidato.textContent?.trim().startsWith(rotulo));
  return campo?.querySelector('.field__error')?.textContent ?? '';
}

function textoNoLugar(lugar: Lugar): string {
  if (lugar === 'geral') return textoDe('[data-recusa-geral]');
  if (lugar === 'pessoa') return textoDe('sel-pessoas-do-envio li .field__error');
  if (lugar === 'pessoas') return textoDe('sel-pessoas-do-envio > .field__error');
  return erroDoCampo(lugar.rotulo);
}

describe('agenda das sessões: cada recusa que a API devolve', () => {
  it.each(comNome(RECUSAS))('$nome ($status, $acao) aparece em $lugar', async (recusa) => {
    const montagem = await recusado(recusa);

    expect(textoNoLugar(recusa.lugar)).toContain(recusa.texto);
    expect(textoNoLugar('geral')).toContain(recusa.texto);
    expect(leiturasPedidas(montagem.http)).toEqual(recusa.rele);
  });

  it.each(comNome(MUDANCAS_DE_OUTRA_PESSOA))(
    '$nome ($status, $acao) fecha o diálogo, avisa e relê as listas',
    async (recusa) => {
      const montagem = await recusado({ ...recusa, texto: 'Texto do servidor.' });

      expect(document.querySelector(DIALOGO)).toBeNull();
      expect(document.querySelector('[data-mudou]')?.textContent).toContain(
        'O seu pedido não foi salvo. As listas foram lidas de novo: confira antes de repetir.',
      );
      expect(leiturasPedidas(montagem.http)).toEqual(LISTAS);
    },
  );
});

describe('agenda das sessões: recusas fora da lista de códigos da agenda', () => {
  it('mostra a recusa da chamada junto da chamada do agendamento', async () => {
    const texto = 'Informe a chamada da sessão.';

    await recusado({
      codigo: 'uniplus.validacao.obrigatorio',
      status: 422,
      acao: 'agendar',
      campo: 'chamadaId',
      texto,
    });

    expect(textoDe('[id^="sel-agendar-"] > .field__error')).toBe(texto);
  });

  it('na sala não encontrada, avisa na página e relê só as sessões', async () => {
    vi.spyOn(window, 'open').mockReturnValue({ close: vi.fn() } as unknown as Window);
    const montagem = await montar(ENDERECO, [{ ...BANCA, podeAbrirLinks: true }]);
    await responder(montagem, { sessoes: [sessaoPorVideo()] });
    await clicar(montagem.tela, 'Abrir a sala da entrevista');

    const texto = 'Sessão não encontrada nesta banca.';
    const links = montagem.http.expectOne((req) => req.url === `${URL_DA_BANCA}/sessoes/s2/links`);
    recusar(links, 404, { code: `${S}.nao_encontrada`, detail: texto });
    await assentar(montagem.tela);

    expect(document.querySelector('[data-mudou]')?.textContent).toContain(
      'A sessão não foi encontrada',
    );
    expect(leiturasPedidas(montagem.http)).toEqual(['sessoes']);
  });
});
