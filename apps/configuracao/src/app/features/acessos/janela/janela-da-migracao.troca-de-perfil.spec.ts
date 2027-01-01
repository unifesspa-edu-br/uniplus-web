import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SituacaoDaConcessaoNaRevisaoCodigo } from '@uniplus/shared-data/autorizacao';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { Subject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ok, recusa } from '../testes';
import { itemDaJanela, janelaDeMigracao, PERFIL } from './janela.testing';
import {
  URL_DA_JANELA,
  abrirJanela,
  api,
  botao,
  escolher,
  linhaDe,
  notificacoes,
  presente,
  type PaginaDaJanela,
} from './pagina-da-janela.testing';

const OUTRO_PERFIL = '01960000-0000-7000-0000-0000000000d2';

const naSituacao = (concessaoId: string, codigo: SituacaoDaConcessaoNaRevisaoCodigo) =>
  itemDaJanela({ concessaoId, situacao: { codigo, rotulo: codigo } });

const janelaCom = (
  perfilId: string,
  concessaoId: string,
  codigo: SituacaoDaConcessaoNaRevisaoCodigo,
  decisoesEnviadas = true,
) => janelaDeMigracao({ perfilId, decisoesEnviadas, itens: [naSituacao(concessaoId, codigo)] });

const { RETIDA, AGUARDANDO_PROTECAO_DE_DADOS, AGUARDANDO_DECISOES } =
  SituacaoDaConcessaoNaRevisaoCodigo;

const semResposta = () => of(recusa('uniplus.internal.unexpected', 503, 'Servidor indisponível'));

describe('revisão das concessões ao trocar de perfil', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    document.body.innerHTML = '';
  });

  async function trocarDePerfil(
    pagina: PaginaDaJanela,
    concessaoId: string,
    codigo: SituacaoDaConcessaoNaRevisaoCodigo,
    decisoesEnviadas = true,
  ): Promise<void> {
    pagina.fixture.componentRef.setInput('id', OUTRO_PERFIL);
    await pagina.assentar();
    pagina.http
      .expectOne(URL_DA_JANELA.replace(PERFIL, OUTRO_PERFIL))
      .flush(janelaCom(OUTRO_PERFIL, concessaoId, codigo, decisoesEnviadas));
    await pagina.assentar();
  }

  const dialogoAberto = (host: HTMLElement) => host.querySelector('dialog[open]');

  async function confirmarNoDialogo(pagina: PaginaDaJanela): Promise<void> {
    const dialogo = presente(dialogoAberto(pagina.host));
    const caixa = presente(dialogo.querySelector<HTMLInputElement>('input[type="checkbox"]'));
    if (!caixa.checked) caixa.click();
    await pagina.assentar();
    presente(dialogo.querySelector<HTMLButtonElement>('.btn--danger')).click();
    await pagina.assentar();
  }

  async function clicar(pagina: PaginaDaJanela, raiz: ParentNode, texto: string): Promise<void> {
    presente(botao(raiz, texto)).click();
    await pagina.assentar();
  }

  const recusarRetida = async (pagina: PaginaDaJanela) => {
    await clicar(pagina, linhaDe(pagina.host, 'c1'), 'Recusar');
    await confirmarNoDialogo(pagina);
  };

  const recusarNaEtapa = async (pagina: PaginaDaJanela) => {
    escolher(linhaDe(pagina.host, 'c1'), 'Recusar');
    await pagina.assentar();
    await clicar(pagina, pagina.host, 'Enviar as decisões');
    await confirmarNoDialogo(pagina);
  };

  const PARTES = [
    {
      parte: 'retida',
      codigo: RETIDA,
      enviadas: true,
      chamada: api.decidirRetida,
      recusar: recusarRetida,
    },
    {
      parte: 'lote',
      codigo: AGUARDANDO_DECISOES,
      enviadas: false,
      chamada: api.enviarLote,
      recusar: recusarNaEtapa,
    },
    {
      parte: 'proteção de dados',
      codigo: AGUARDANDO_PROTECAO_DE_DADOS,
      enviadas: true,
      chamada: api.decidirProtecaoDeDados,
      recusar: recusarNaEtapa,
    },
  ];

  it.each(PARTES)(
    'o diálogo sem resposta fecha e nada segue para o outro perfil: %s',
    async ({ codigo, enviadas, chamada, recusar }) => {
      chamada.mockReturnValue(semResposta());
      const pagina = await abrirJanela(janelaCom(PERFIL, 'c1', codigo, enviadas));
      await recusar(pagina);
      expect(dialogoAberto(pagina.host)).not.toBeNull();

      await trocarDePerfil(pagina, 'c1', codigo, enviadas);

      expect(dialogoAberto(pagina.host)).toBeNull();
      expect(pagina.host.textContent).not.toContain('Servidor indisponível');
      expect(linhaDe(pagina.host, 'c1').querySelector('input:checked')).toBeNull();
      expect(chamada).toHaveBeenCalledTimes(1);
    },
  );

  it.each(PARTES)(
    'sem trocar, a repetição mantém perfil, corpo e chave: %s',
    async ({ codigo, enviadas, chamada, recusar }) => {
      chamada.mockReturnValue(semResposta());
      const pagina = await abrirJanela(janelaCom(PERFIL, 'c1', codigo, enviadas));
      await recusar(pagina);

      await confirmarNoDialogo(pagina);

      const [primeira, segunda] = chamada.mock.calls;
      expect(segunda.slice(0, -1)).toEqual(primeira.slice(0, -1));
      expect(segunda.at(-1).get(IDEMPOTENCY_KEY_TOKEN)).toBe(
        primeira.at(-1).get(IDEMPOTENCY_KEY_TOKEN),
      );
    },
  );

  const motivoDoEncerramento = (host: HTMLElement) =>
    presente(host.querySelector<HTMLTextAreaElement>('cfg-encerramento-da-janela textarea'));
  const caixaDoEncerramento = (host: HTMLElement) =>
    presente(host.querySelector<HTMLInputElement>('cfg-encerramento-da-janela input'));

  it('o motivo e a confirmação do encerramento não aparecem no outro perfil', async () => {
    api.encerrar.mockReturnValue(semResposta());
    const pagina = await abrirJanela(janelaCom(PERFIL, 'c1', RETIDA));
    motivoDoEncerramento(pagina.host).value = 'Motivo do primeiro perfil';
    motivoDoEncerramento(pagina.host).dispatchEvent(new Event('input'));
    caixaDoEncerramento(pagina.host).click();
    await clicar(pagina, pagina.host, 'Encerrar a revisão das concessões');

    await trocarDePerfil(pagina, 'c1', RETIDA);

    expect(motivoDoEncerramento(pagina.host).value).toBe('');
    expect(caixaDoEncerramento(pagina.host).checked).toBe(false);
    expect(pagina.host.textContent).not.toContain('Servidor indisponível');
    await clicar(pagina, pagina.host, 'Encerrar a revisão das concessões');
    expect(api.encerrar).toHaveBeenCalledTimes(1);
  });

  it.each(['aceita', 'recusada'])(
    'a decisão do perfil anterior, %s depois da troca, não avisa nem relê',
    async (desfecho) => {
      const resposta = new Subject<unknown>();
      api.decidirRetida.mockReturnValue(resposta);
      const pagina = await abrirJanela(janelaCom(PERFIL, 'c1', RETIDA));
      await recusarRetida(pagina);
      await trocarDePerfil(pagina, 'c1', RETIDA);

      resposta.next(
        desfecho === 'aceita'
          ? ok(janelaCom(PERFIL, 'c1', RETIDA))
          : recusa('uniplus.x', 422, 'Recusa do perfil anterior'),
      );
      resposta.complete();
      await pagina.assentar();

      expect(notificacoes.success).not.toHaveBeenCalled();
      expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
      expect(pagina.host.textContent).not.toContain('Recusa do perfil anterior');
    },
  );

  async function aprovarSemResponder() {
    const resposta = new Subject<unknown>();
    api.decidirRetida.mockReturnValue(resposta);
    const pagina = await abrirJanela(janelaCom(PERFIL, 'c1', RETIDA));
    await clicar(pagina, linhaDe(pagina.host, 'c1'), 'Aprovar');
    const responder = async () => {
      resposta.next(ok(janelaCom(PERFIL, 'c1', RETIDA)));
      resposta.complete();
      await pagina.assentar();
    };
    return { pagina, responder };
  }

  const livre = () => (document.activeElement as HTMLElement | null)?.blur();
  const emOutroElemento = () => document.body.appendChild(document.createElement('button')).focus();

  it.each([
    ['livre', livre],
    ['em outro elemento', emOutroElemento],
  ])(
    'a resposta do perfil anterior não move o foco de quem está no novo, com o foco %s',
    async (_onde, posicionar) => {
      const { pagina, responder } = await aprovarSemResponder();
      await trocarDePerfil(pagina, 'c1', RETIDA);
      posicionar();
      const antes = document.activeElement;

      await responder();

      expect(document.activeElement).toBe(antes);
    },
  );

  it('sem trocar, o foco volta ao título quando a decisão termina', async () => {
    const { pagina, responder } = await aprovarSemResponder();
    livre();

    await responder();
    await pagina.responder(janelaCom(PERFIL, 'c1', RETIDA));

    expect(document.activeElement).toBe(pagina.host.querySelector('h1'));
  });
});
