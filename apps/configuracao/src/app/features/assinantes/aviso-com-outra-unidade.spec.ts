import { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { MockInstance, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BETINA,
  CEPS,
  CTIC,
  LIA,
  PaginaDeAssinantes,
  URL_DAS_UNIDADES,
  abrirAssinantes,
  perfilNaUnidade,
  recusa,
  urlDoAssinante,
} from './assinantes.testing';

const URL_DE_BETINA = urlDoAssinante(BETINA.id);
const CODIGO = 'uniplus.configuracao.cadastro_de_assinantes';
const CONTATOS = { id: BETINA.id, email: 'betina@exemplo.invalid', telefone: '94991234567' };
const DESTINO = {
  id: CEPS,
  sigla: 'CEPS',
  nome: 'Unidade CEPS',
  vigenciaInicio: '2020-01-01',
  vigenciaFim: null,
};

describe('Desfecho que chega com outra unidade na tela', () => {
  let pagina: PaginaDeAssinantes;
  let sucesso: MockInstance;
  let recusado: MockInstance;

  beforeEach(async () => {
    pagina = await abrirAssinantes({
      perfis: [perfilNaUnidade(CTIC, 'CTIC'), perfilNaUnidade(CEPS, 'CEPS')],
    });
    sucesso = vi.spyOn(TestBed.inject(NotificationService), 'success');
    recusado = vi.spyOn(TestBed.inject(NotificationService), 'warning');
    await pagina.escolher(CTIC);
    await pagina.responder([BETINA, LIA]);
  });

  afterEach(() => {
    pagina.http.verify();
    pagina.raiz.remove();
    TestBed.resetTestingModule();
  });

  const botao = (rotulo: string): string => `button[aria-label="${rotulo}"]`;

  async function irParaOCeps(): Promise<void> {
    await pagina.escolher(CEPS);
    await pagina.responder([], CEPS);
  }

  it.each([
    ['Desativar Betina Neves', `${URL_DE_BETINA}/desativacao`, 'assinante desativado.'],
    ['Reativar Lia Campos', `${urlDoAssinante(LIA.id)}/reativacao`, 'assinante reativado.'],
    ['Remover Betina Neves', URL_DE_BETINA, 'assinante removido.'],
  ])('%s: o aviso de sucesso diz a unidade', async (acao, url, inicio) => {
    await pagina.clicar(botao(acao));
    await pagina.clicar('[data-testid="confirm-dialog-confirm"]');
    const envio = pagina.http.expectOne(url);
    await irParaOCeps();
    envio.flush(BETINA);
    await pagina.propagar();

    expect(sucesso.mock.lastCall?.[0]).toContain(`Unidade CTIC: ${inicio}`);
  });

  async function enviarAlteracao(): Promise<TestRequest> {
    await pagina.clicar(botao('Editar Betina Neves'));
    pagina.http.expectOne(URL_DE_BETINA).flush(BETINA);
    await pagina.propagar();
    pagina.http.expectOne(`${URL_DE_BETINA}/contatos`).flush(CONTATOS);
    await pagina.propagar();
    await pagina.preencherAlteracao('nome', 'Betina Lima');
    await pagina.clicar(pagina.salvarAlteracao);
    const envio = pagina.http.expectOne(URL_DE_BETINA);
    await irParaOCeps();
    return envio;
  }

  it('a alteração diz a unidade no sucesso', async () => {
    (await enviarAlteracao()).flush(BETINA);
    await pagina.propagar();

    expect(sucesso).toHaveBeenCalledWith('Unidade CTIC: assinante alterado');
  });

  it('a alteração diz a unidade na recusa', async () => {
    (await enviarAlteracao()).flush(
      ...recusa(412, `${CODIGO}.precondicao_falhou`, 'O cadastro mudou'),
    );
    await pagina.propagar();

    expect(recusado).toHaveBeenCalledWith('Unidade CTIC: o cadastro mudou');
  });

  async function enviarTransferencia(): Promise<TestRequest> {
    await pagina.clicar(botao('Transferir Betina Neves'));
    pagina.http.expectOne((pedido) => pedido.url.startsWith(URL_DAS_UNIDADES)).flush([DESTINO]);
    await pagina.propagar();
    pagina.elemento<HTMLInputElement>('cfg-transferencia-de-assinante input').click();
    await pagina.propagar();
    pagina
      .elemento('cfg-transferencia-de-assinante [role="option"]')
      .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await pagina.propagar();
    await pagina.clicar('[data-testid="transferencia-confirmar"]');
    const envio = pagina.http.expectOne(`${URL_DE_BETINA}/transferencia`);
    await irParaOCeps();
    return envio;
  }

  it('a transferência diz a unidade no sucesso', async () => {
    (await enviarTransferencia()).flush(BETINA);
    await pagina.propagar();

    expect(sucesso).toHaveBeenCalledWith('Unidade CTIC: assinante transferido.');
  });

  it('a recusa do destino, sem diálogo para mostrá-la, avisa com a unidade', async () => {
    (await enviarTransferencia()).flush(
      ...recusa(422, `${CODIGO}.unidade_nao_ativa`, 'A unidade não está em vigor'),
    );
    await pagina.propagar();

    expect(recusado).toHaveBeenCalledWith('Unidade CTIC: a unidade não está em vigor');
  });
});
