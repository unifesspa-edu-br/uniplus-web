import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProblemValidationError } from '@uniplus/shared-core/http';
import {
  SELETOR_DO_CONTROLE,
  conferirRecusaDoCampo,
  recusaComCausas,
} from './pedir-acesso.campos.testing';
import { dublesDoPedirAcesso, montarPedirAcesso } from './pedir-acesso.page.testing';

describe('PedirAcessoPage — recusas por campo', () => {
  const dubles = dublesDoPedirAcesso();
  const { api, notificacoes } = dubles;

  /** Preenche o formulário, envia e devolve a tela depois de a API recusar com as causas dadas. */
  async function pedirComRecusa(
    status: number,
    causas: readonly ProblemValidationError[],
    paraOutraPessoa = false,
    perfil = 'perfil-2',
  ): Promise<HTMLElement> {
    api.criar.mockReturnValue(of(recusaComCausas(status, causas)));
    const { fixture, digitar, enviar, campo, host } = await montarPedirAcesso(dubles);
    if (paraOutraPessoa) campo<HTMLInputElement>('input[value="outra"]').click();
    digitar(SELETOR_DO_CONTROLE.perfilId, perfil);
    if (perfil === 'perfil-1') digitar(SELETOR_DO_CONTROLE.unidadeId, 'unidade-1');
    if (paraOutraPessoa) {
      digitar(SELETOR_DO_CONTROLE.beneficiarioEmail, 'betina.teste@unifesspa.edu.br');
    }
    digitar(SELETOR_DO_CONTROLE.justificativa, 'Preciso deste acesso para trabalhar.');
    await enviar();
    await fixture.whenStable();
    return host;
  }

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('mostra no seletor de perfil a recusa de perfil inexistente (404 com errors[])', async () => {
    const host = await pedirComRecusa(404, [
      {
        field: 'perfilId',
        code: 'uniplus.nao_encontrado',
        message: 'O perfil informado não existe.',
      },
    ]);

    conferirRecusaDoCampo(host, 'perfilId', 'O perfil informado não existe.');
  });

  it('mostra juntas as recusas, cada uma no controle certo', async () => {
    const host = await pedirComRecusa(
      422,
      [
        { field: 'perfilId', code: 'obrigatorio', message: 'Informe o perfil.' },
        { field: 'justificativa', code: 'obrigatorio', message: 'Informe a justificativa.' },
        { field: 'beneficiarioEmail', code: 'obrigatorio', message: 'Informe o e-mail da pessoa.' },
      ],
      true,
    );

    conferirRecusaDoCampo(host, 'perfilId', 'Informe o perfil.');
    conferirRecusaDoCampo(host, 'justificativa', 'Informe a justificativa.');
    conferirRecusaDoCampo(host, 'beneficiarioEmail', 'Informe o e-mail da pessoa.');
    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
  });

  it('mostra junto do seletor de unidade a recusa do campo escopo', async () => {
    const host = await pedirComRecusa(
      422,
      [{ field: 'escopo', code: 'pedido.escopo_invalido', message: 'A unidade não combina.' }],
      false,
      'perfil-1',
    );

    conferirRecusaDoCampo(host, 'unidadeId', 'A unidade não combina.');
  });
});
