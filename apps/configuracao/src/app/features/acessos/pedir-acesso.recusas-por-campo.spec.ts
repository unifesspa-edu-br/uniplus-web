import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProblemValidationError } from '@uniplus/shared-core/http';
import {
  SELETOR_DO_CONTROLE,
  conferirRecusaDoCampo,
  recusaComCausas,
} from './pedir-acesso.campos.testing';
import { dublesDoPedirAcesso, montarPedirAcesso } from './pedir-acesso.page.testing';
import {
  CAUSAS_SEM_LUGAR_NA_TELA,
  MENSAGENS_DO_CAMPO,
  duasCausasDoCampo,
} from '../../shared/formulario/recusas.testing';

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

  it('mostra no campo todas as recusas dele e no alerta as causas sem lugar na tela', async () => {
    const causas = [...duasCausasDoCampo('Justificativa'), ...CAUSAS_SEM_LUGAR_NA_TELA];
    const host = await pedirComRecusa(422, causas);

    for (const mensagem of MENSAGENS_DO_CAMPO) {
      conferirRecusaDoCampo(host, 'justificativa', mensagem);
    }
    const alerta = host.querySelector('cfg-pedir-acesso-formulario ui-alert')?.textContent;
    for (const causa of CAUSAS_SEM_LUGAR_NA_TELA) expect(alerta).toContain(causa.message);
  });

  it('mostra no alerta, uma vez cada, as causas de campo que a tela não mostra', async () => {
    const causas = [
      { field: 'paraQuem', code: 'pedido.para_quem', message: 'Escolha para quem é o acesso.' },
      { field: 'escopo', code: 'pedido.escopo_invalido', message: 'A unidade não combina.' },
      { code: 'pedido.bloqueado', message: 'Os pedidos estão bloqueados.' },
    ];
    const host = await pedirComRecusa(422, causas);

    const alerta = host.querySelector('cfg-pedir-acesso-formulario ui-alert')?.textContent ?? '';
    for (const { message } of causas) expect(alerta.split(message)).toHaveLength(2);
  });
});
