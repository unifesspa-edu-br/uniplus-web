import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok, pedido } from './testes';
import {
  SELETOR_DO_CONTROLE as CAMPO,
  conferirRecusaDoCampo,
  recusaComCausas,
} from './pedir-acesso.campos.testing';
import { dublesDoPedirAcesso, montarPedirAcesso } from './pedir-acesso.page.testing';

const JUSTIFICATIVA = 'Atendo a comissão do processo seletivo.';

/** O e-mail do beneficiário e a unidade só vão ao pedido quando valem; nenhum campo vai nulo ou vazio. */
function semNuloNemVazio(corpo: object): void {
  for (const valor of Object.values(corpo)) {
    expect(valor).not.toBeNull();
    expect(valor).not.toBeUndefined();
    expect(valor).not.toBe('');
  }
}

describe('PedirAcessoPage — e-mail do beneficiário e unidade', () => {
  const dubles = dublesDoPedirAcesso();
  const { api } = dubles;

  /** Abre a página, escolhe o perfil (e a outra pessoa, se for o caso) e preenche a justificativa. */
  async function abrirPreenchida(perfil: string, paraOutraPessoa = false) {
    const pagina = await montarPedirAcesso(dubles);
    if (paraOutraPessoa) pagina.campo<HTMLInputElement>('input[value="outra"]').click();
    pagina.digitar(CAMPO.perfilId, perfil);
    pagina.digitar(CAMPO.justificativa, JUSTIFICATIVA);
    return pagina;
  }

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('pedido para outra pessoa sem e-mail não é enviado e a mensagem fica no campo', async () => {
    const { host, enviar } = await abrirPreenchida('perfil-2', true);

    await enviar();

    expect(api.criar).not.toHaveBeenCalled();
    conferirRecusaDoCampo(host, 'beneficiarioEmail', 'Informe um e-mail válido.');
  });

  it('perfil de unidade sem unidade não é enviado e a mensagem fica no campo', async () => {
    const { host, enviar } = await abrirPreenchida('perfil-1');

    await enviar();

    expect(api.criar).not.toHaveBeenCalled();
    conferirRecusaDoCampo(host, 'unidadeId', 'Selecione a unidade.');
  });

  it('a recusa 422 de unidadeId aparece no campo da unidade', async () => {
    api.criar.mockReturnValue(
      of(
        recusaComCausas(422, [
          {
            field: 'unidadeId',
            code: 'uniplus.validacao.obrigatorio',
            message: 'Informe a unidade.',
          },
        ]),
      ),
    );
    const { host, enviar, digitar } = await abrirPreenchida('perfil-1');
    digitar(CAMPO.unidadeId, 'unidade-1');

    await enviar();

    conferirRecusaDoCampo(host, 'unidadeId', 'Informe a unidade.');
  });

  it('a recusa 422 de beneficiarioEmail aparece no campo do e-mail', async () => {
    api.criar.mockReturnValue(
      of(
        recusaComCausas(422, [
          {
            field: 'beneficiarioEmail',
            code: 'uniplus.validacao.obrigatorio',
            message: 'Informe o e-mail da pessoa.',
          },
        ]),
      ),
    );
    const { host, enviar, digitar } = await abrirPreenchida('perfil-2', true);
    digitar(CAMPO.beneficiarioEmail, 'betina.teste@unifesspa.edu.br');

    await enviar();

    conferirRecusaDoCampo(host, 'beneficiarioEmail', 'Informe o e-mail da pessoa.');
  });

  it('o pedido próprio na unidade leva a unidade e não leva e-mail do beneficiário', async () => {
    api.criar.mockReturnValue(of(ok(pedido({ id: 'novo' }))));
    const { enviar, digitar } = await abrirPreenchida('perfil-1');
    digitar(CAMPO.unidadeId, 'unidade-1');

    await enviar();

    const corpo = api.criar.mock.calls[0]?.[0];
    expect(corpo).toMatchObject({ unidadeId: 'unidade-1' });
    expect(corpo).not.toHaveProperty('beneficiarioEmail');
    semNuloNemVazio(corpo);
  });

  it('o pedido do perfil institucional para outra pessoa leva o e-mail e não leva unidade', async () => {
    api.criar.mockReturnValue(of(ok(pedido({ id: 'novo' }))));
    const { enviar, digitar } = await abrirPreenchida('perfil-2', true);
    digitar(CAMPO.beneficiarioEmail, 'betina.teste@unifesspa.edu.br');

    await enviar();

    const corpo = api.criar.mock.calls[0]?.[0];
    expect(corpo).toMatchObject({ beneficiarioEmail: 'betina.teste@unifesspa.edu.br' });
    expect(corpo).not.toHaveProperty('unidadeId');
    semNuloNemVazio(corpo);
  });
});
