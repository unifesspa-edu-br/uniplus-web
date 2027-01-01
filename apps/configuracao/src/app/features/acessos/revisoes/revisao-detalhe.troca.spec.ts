import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ok, recusaPeloInterceptor } from '../testes';
import {
  abrirRevisao,
  api,
  assentar,
  botao,
  item,
  leituras,
  linha,
  notificacoes,
  pessoa,
  revisao,
  type PaginaDaRevisao,
} from './revisao.testing';

const OUTRA = '01960000-0000-7000-0000-0000000000a2';
const ITEM_DA_OUTRA = item({ id: 'i9', beneficiario: pessoa('conta-paulo', 'Paulo Teste') });
const FALHA_DO_SERVIDOR = 'Registro de acesso indisponível';

const dialogoAberto = () =>
  document.body.querySelector<HTMLDialogElement>('cfg-motivo-dialog dialog')?.open === true;

/** A mesma tela passa a outra revisão: o roteador só troca o parâmetro. */
async function trocar({ fixture }: PaginaDaRevisao): Promise<void> {
  leituras.mockImplementation(() => of(ok(revisao({ id: OUTRA, itens: [ITEM_DA_OUTRA] }))));
  fixture.componentRef.setInput('id', OUTRA);
  await assentar();
  await assentar();
}

async function pedirRevogacao(host: HTMLElement): Promise<void> {
  botao(linha(host, 'i1'), 'Revogar').click();
  await assentar();
  const campo = host.querySelector<HTMLTextAreaElement>('cfg-motivo-dialog textarea');
  if (campo === null) throw new Error('campo do motivo ausente');
  campo.value = 'Mudou de setor.';
  campo.dispatchEvent(new Event('input'));
}

/** Manda revogar o item e deixa o envio sem resposta até o teste responder. */
async function revogarSemResponder() {
  const resposta = new Subject<unknown>();
  api.revogar.mockReturnValue(resposta);
  const pagina = await abrirRevisao();
  await pedirRevogacao(pagina.host);
  botao(pagina.host, 'Revogar acesso').click();
  await assentar();
  const responder = async (valor: unknown) => {
    resposta.next(valor);
    resposta.complete();
    await assentar();
  };
  return { ...pagina, responder };
}

const livre = () => (document.activeElement as HTMLElement | null)?.blur();

describe('RevisaoDetalhePage: troca de revisão', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('o diálogo da revogação fecha e o item da anterior não segue para a nova', async () => {
    const pagina = await abrirRevisao();
    await pedirRevogacao(pagina.host);
    expect(dialogoAberto()).toBe(true);

    await trocar(pagina);

    expect(dialogoAberto()).toBe(false);
    expect(api.revogar).not.toHaveBeenCalled();
  });

  it.each([
    ['aceita', ok({})],
    ['recusada por concorrência', recusaPeloInterceptor('conflito', 409, 'Item já decidido')],
    ['sem desfecho', recusaPeloInterceptor('falha', 503, FALHA_DO_SERVIDOR)],
  ])('a decisão da anterior, %s depois da troca, não avisa nem mexe na nova', async (_, valor) => {
    const pagina = await revogarSemResponder();
    await trocar(pagina);
    const leiturasFeitas = leituras.mock.calls.length;

    await pagina.responder(valor);

    expect(notificacoes.success).not.toHaveBeenCalled();
    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(leituras).toHaveBeenCalledTimes(leiturasFeitas);
    expect(pagina.host.querySelector('ui-alert')).toBeNull();
    expect(linha(pagina.host, 'i9')).toBeDefined();
  });

  it('o aviso de recusa da anterior sai da tela na troca', async () => {
    api.confirmar.mockReturnValue(of(recusaPeloInterceptor('conflito', 409, 'Item já decidido')));
    const pagina = await abrirRevisao();
    botao(linha(pagina.host, 'i1'), 'Confirmar').click();
    await assentar();
    expect(pagina.host.textContent).toContain('Decisão concorrente');

    await trocar(pagina);

    expect(pagina.host.textContent).not.toContain('Decisão concorrente');
  });

  it('a falha sem desfecho da anterior não esconde nem avisa na nova', async () => {
    api.confirmar.mockReturnValue(of(recusaPeloInterceptor('falha', 503, FALHA_DO_SERVIDOR)));
    const pagina = await abrirRevisao();
    leituras.mockReturnValue(new Subject<unknown>());
    botao(linha(pagina.host, 'i1'), 'Confirmar').click();
    await assentar();
    expect(pagina.host.textContent).toContain(FALHA_DO_SERVIDOR);

    await trocar(pagina);

    expect(pagina.host.querySelector('ui-alert')).toBeNull();
    expect(linha(pagina.host, 'i9')).toBeDefined();
  });

  it('a resposta da anterior não move o foco de quem está na nova', async () => {
    const pagina = await revogarSemResponder();
    await trocar(pagina);
    livre();

    await pagina.responder(ok({}));

    expect(document.activeElement).toBe(document.body);
  });

  it('sem trocar, o foco volta ao título quando a decisão termina', async () => {
    const pagina = await revogarSemResponder();
    livre();

    await pagina.responder(ok({}));

    expect(document.activeElement).toBe(pagina.host.querySelector('h1'));
  });
});
