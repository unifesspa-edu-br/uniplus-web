import { TestBed } from '@angular/core/testing';
import { abrirAcessoComRecusa, type ApiResult } from '@uniplus/shared-core/http';
import { ContencaoDoPerfilApi, SituacaoDoAnexoCodigo } from '@uniplus/shared-data/autorizacao';
import { Subject, firstValueFrom, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  campoPorRotulo,
  dialogoComTitulo,
  digitar,
} from '../../../shared/interacao-com-a-tela/interacao-com-a-tela.testing';
import { ok, recusa } from '../testes';
import { situacaoDoAnexo } from './enums-da-api.testing';
import {
  abrir,
  assentar,
  botao,
  documento,
  escolherArquivo,
  leitura,
  notificacoes,
  perfis,
  preencherARemocao,
  preencherOMotivo,
  presente,
  reiniciarDuplas,
  versoes,
  REMOCAO_DA_TELA,
} from './perfil-detalhe.testing';
import { perfilDoDetalhe, versaoPendente } from './perfis.testing';

const contencao = { suspender: vi.fn() };
const situacaoDoDocumento = situacaoDoAnexo(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO);
const COM_PENDENTE = ok(perfilDoDetalhe({ versaoPendente: versaoPendente() }));
const SEM_DOCUMENTO = ok(
  perfilDoDetalhe({ versaoPendente: versaoPendente({ situacaoDoDocumento }) }),
);
const outro = (versaoId = 'v7') =>
  ok(
    perfilDoDetalhe({
      id: 'p2',
      nome: 'Avaliador de recursos',
      versaoPendente: versaoPendente({ versaoId, situacaoDoDocumento }),
    }),
  );
const TITULO_DA_RECUSA = 'Recusa do primeiro perfil';
const RECUSA = recusa('uniplus.validacao', 422, TITULO_DA_RECUSA);

type Pagina = Awaited<ReturnType<typeof abrir>>;

async function abrirComDuplas(resposta: unknown = COM_PENDENTE): Promise<Pagina> {
  TestBed.overrideProvider(ContencaoDoPerfilApi, { useValue: contencao });
  const pagina = await abrir(resposta);
  document.body.appendChild(pagina.host);
  return pagina;
}

/** A mesma tela passa a outro perfil: o roteador só troca o parâmetro. */
async function trocar({ fixture }: Pagina): Promise<void> {
  leitura.mockReturnValue(of(outro()));
  fixture.componentRef.setInput('id', 'p2');
  await assentar(fixture);
  await assentar(fixture);
}

async function clicar({ fixture, host }: Pagina, rotulo: string): Promise<void> {
  presente(botao(host, rotulo)).click();
  await assentar(fixture);
}

const aberto = (host: HTMLElement, titulo: string) => dialogoComTitulo(host, titulo)?.open === true;

const formularioAberto = (host: HTMLElement) =>
  host.querySelector<HTMLDialogElement>('cfg-perfil-formulario dialog')?.open === true;

interface Acao {
  readonly nome: string;
  readonly titulo: string;
  readonly enviar: (pagina: Pagina) => Promise<void>;
  readonly api: () => ReturnType<typeof vi.fn>;
}

async function enviarContencao(pagina: Pagina): Promise<void> {
  await clicar(pagina, 'Suspender');
  const dialogo = presente(dialogoComTitulo(pagina.host, 'Suspender o perfil'));
  preencherOMotivo(dialogo, 'Incidente.');
  presente(dialogo.querySelector<HTMLButtonElement>('button.btn--danger')).click();
  await assentar(pagina.fixture);
}

async function enviarCancelamento(pagina: Pagina): Promise<void> {
  await clicar(pagina, 'Cancelar versão pendente');
  const dialogo = presente(dialogoComTitulo(pagina.host, 'Cancelar a versão pendente'));
  preencherOMotivo(dialogo, 'Proposta errada.');
  presente(dialogo.querySelector<HTMLButtonElement>('button.btn--danger')).click();
  await assentar(pagina.fixture);
}

async function enviarRemocao(pagina: Pagina): Promise<void> {
  await clicar(pagina, 'Remover permissões');
  const dialogo = presente(dialogoComTitulo(pagina.host, 'Remover permissões'));
  preencherARemocao(dialogo, REMOCAO_DA_TELA);
  presente(dialogo.querySelector<HTMLButtonElement>('button.btn--danger')).click();
  await assentar(pagina.fixture);
}

const ACOES: readonly Acao[] = [
  {
    nome: 'contenção',
    titulo: 'Suspender o perfil',
    enviar: enviarContencao,
    api: () => contencao.suspender,
  },
  {
    nome: 'cancelamento',
    titulo: 'Cancelar a versão pendente',
    enviar: enviarCancelamento,
    api: () => versoes.cancelar,
  },
  {
    nome: 'remoção',
    titulo: 'Remover permissões',
    enviar: enviarRemocao,
    api: () => perfis.remover,
  },
];

async function proporSemResponder(pagina: Pagina) {
  const resposta = new Subject<unknown>();
  versoes.propor.mockReturnValue(resposta);
  await clicar(pagina, 'Propor nova versão');
  const formulario = presente(pagina.host.querySelector('cfg-perfil-formulario'));
  digitar(campoPorRotulo(formulario, 'Nome'), 'Nome digitado no primeiro perfil');
  digitar(campoPorRotulo(formulario, 'Protocolo do documento'), 'P-9/2026');
  await escolherArquivo(pagina.fixture, 'cfg-perfil-formulario');
  await clicar(pagina, 'Enviar proposta');
  expect(versoes.propor).toHaveBeenCalledTimes(1);
  return responderEm(pagina, resposta);
}

function responderEm({ fixture }: Pagina, resposta: Subject<unknown>) {
  return async (valor: unknown) => {
    resposta.next(valor);
    resposta.complete();
    await assentar(fixture);
    await assentar(fixture);
  };
}

const livre = () => (document.activeElement as HTMLElement | null)?.blur();

describe('PerfilDetalhePage: troca de perfil', () => {
  beforeEach(reiniciarDuplas);

  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it.each(ACOES)(
    'o diálogo de $nome fecha e nada segue para o outro perfil',
    async ({ titulo, enviar, api }) => {
      api().mockReturnValue(of(recusa('uniplus.client.network_error', 0)));
      const pagina = await abrirComDuplas();
      await enviar(pagina);
      expect(aberto(pagina.host, titulo)).toBe(true);

      await trocar(pagina);

      expect(aberto(pagina.host, titulo)).toBe(false);
      expect(api()).toHaveBeenCalledTimes(1);
    },
  );

  describe.each(ACOES)('$nome respondida depois da troca', ({ enviar, api }) => {
    it.each([
      ['aceita', ok({})],
      ['recusada', RECUSA],
    ])('%s, não avisa, não relê nem mostra recusa', async (_, valor) => {
      const resposta = new Subject<unknown>();
      api().mockReturnValue(resposta);
      const pagina = await abrirComDuplas();
      await enviar(pagina);
      expect(api()).toHaveBeenCalledTimes(1);
      await trocar(pagina);
      const leiturasFeitas = leitura.mock.calls.length;

      await responderEm(pagina, resposta)(valor);

      expect(notificacoes.success).not.toHaveBeenCalled();
      expect(leitura).toHaveBeenCalledTimes(leiturasFeitas);
      expect(pagina.host.textContent).not.toContain(TITULO_DA_RECUSA);
    });
  });

  it('o formulário de nova versão fecha e a proposta não vai para nenhum perfil', async () => {
    const pagina = await abrirComDuplas(ok(perfilDoDetalhe()));
    await clicar(pagina, 'Propor nova versão');
    expect(formularioAberto(pagina.host)).toBe(true);

    await trocar(pagina);

    expect(formularioAberto(pagina.host)).toBe(false);
    expect(versoes.propor).not.toHaveBeenCalled();
  });

  it.each([
    ['aceita', ok({}), true],
    ['aceita sem o documento seguir', ok({ urlDeEnvio: 'https://armazenamento.test' }), false],
    ['recusada', RECUSA, true],
  ])('a proposta %s depois da troca não avisa nem relê', async (_, valor, documentoSegue) => {
    documento.enviar.mockResolvedValue(
      documentoSegue ? { ok: true } : { ok: false, mensagem: 'Falha do primeiro perfil' },
    );
    const pagina = await abrirComDuplas(ok(perfilDoDetalhe()));
    const responder = await proporSemResponder(pagina);
    await trocar(pagina);
    const leiturasFeitas = leitura.mock.calls.length;

    await responder(valor);

    expect(notificacoes.success).not.toHaveBeenCalled();
    expect(leitura).toHaveBeenCalledTimes(leiturasFeitas);
    expect(pagina.host.textContent).not.toContain('Falha do primeiro perfil');
    expect(formularioAberto(pagina.host)).toBe(false);
  });

  it('o envio do documento respondido depois da troca não mostra a falha nem relê', async () => {
    let responder: (valor: unknown) => void = () => undefined;
    documento.reenviar.mockReturnValue(new Promise((resolver) => (responder = resolver)));
    const pagina = await abrirComDuplas(SEM_DOCUMENTO);
    await escolherArquivo(pagina.fixture, 'cfg-versao-pendente');
    expect(documento.reenviar).toHaveBeenCalledTimes(1);
    await trocar(pagina);
    const leiturasFeitas = leitura.mock.calls.length;

    responder({ ok: false, mensagem: 'Falha do primeiro perfil' });
    await assentar(pagina.fixture);

    expect(pagina.host.textContent).not.toContain('Falha do primeiro perfil');
    expect(leitura).toHaveBeenCalledTimes(leiturasFeitas);
  });

  it.each(['aceito', 'recusado'])(
    'o documento do anterior, %s depois da troca, não abre nem aparece',
    async (desfecho) => {
      const aba = { close: vi.fn(), opener: null, location: { href: '' } };
      vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
      const acesso = new Subject<ApiResult<{ url: string }>>();
      documento.abrir.mockImplementation((_perfil, _versao, aindaVale: () => boolean) =>
        abrirAcessoComRecusa(
          () => firstValueFrom(acesso),
          aindaVale,
          (p) => p.title,
        ),
      );
      const pagina = await abrirComDuplas(ok(perfilDoDetalhe()));
      presente(pagina.host.querySelector<HTMLButtonElement>('cfg-versao-em-vigor button')).click();
      await trocar(pagina);

      acesso.next(desfecho === 'aceito' ? ok({ url: 'https://armazenamento.test' }) : RECUSA);
      await assentar(pagina.fixture);

      expect(aba.close).toHaveBeenCalled();
      expect(aba.location.href).toBe('');
      expect(pagina.host.textContent).not.toContain(TITULO_DA_RECUSA);
    },
  );

  it('a recusa já à vista de abrir o documento sai na troca', async () => {
    documento.abrir.mockResolvedValue({ recusa: 'Falha do primeiro perfil' });
    const pagina = await abrirComDuplas(ok(perfilDoDetalhe()));
    presente(pagina.host.querySelector<HTMLButtonElement>('cfg-versao-em-vigor button')).click();
    await assentar(pagina.fixture);
    expect(pagina.host.textContent).toContain('Falha do primeiro perfil');

    await trocar(pagina);

    expect(pagina.host.textContent).not.toContain('Falha do primeiro perfil');
  });

  async function suspenderSemResponder() {
    const resposta = new Subject<unknown>();
    contencao.suspender.mockReturnValue(resposta);
    const pagina = await abrirComDuplas();
    await enviarContencao(pagina);
    return { pagina, responder: responderEm(pagina, resposta) };
  }

  it('a resposta do anterior não move o foco de quem está no novo', async () => {
    const { pagina, responder } = await suspenderSemResponder();
    await trocar(pagina);
    livre();

    await responder(ok({}));

    expect(document.activeElement).toBe(document.body);
  });

  it('sem trocar, o foco volta ao título quando a ação termina', async () => {
    const { pagina, responder } = await suspenderSemResponder();
    livre();

    await responder(ok({}));

    expect(document.activeElement).toBe(pagina.host.querySelector('h1'));
  });
});
