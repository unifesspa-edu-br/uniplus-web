import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  CPF_FICTICIO_COM_MASCARA,
  assentar,
  clicar,
  escrever,
  recusar,
  textoDe,
} from '../dialogos.testing';
import { PreparacaoDaInclusao, PREFIXO } from './incluir-pessoa-dialog.testing';
import { ROTA_DA_CONTA, ROTA_DAS_PESSOAS } from './portaria.testing';

function conferirRecusaDoCpf(apoio: PreparacaoDaInclusao, esperado: string): void {
  const cpf = apoio.elemento<HTMLInputElement>('input[id$="-cpf"]');
  if (!cpf) throw new Error('Campo de CPF não encontrado');
  const descricao = document.getElementById(cpf.getAttribute('aria-describedby') ?? '');
  expect(cpf.getAttribute('aria-invalid')).toBe('true');
  expect(descricao?.textContent?.trim()).toBe(esperado);
}

describe('IncluirPessoaDialogComponent: recusas da conta', () => {
  let apoio: PreparacaoDaInclusao;

  beforeEach(async () => {
    apoio = new PreparacaoDaInclusao();
    await apoio.abrir();
  });
  afterEach(() => apoio.http.verify());

  it.each([
    [
      'uniplus.selecao.banca.conta_nao_encontrada',
      'Peça à pessoa que acesse o Uni+ e tente novamente. Se ela já acessou e a conta continuar indisponível, procure o suporte institucional.',
      'Peça à pessoa que acesse o Uni+ e tente novamente. Se ela já acessou e a conta continuar indisponível, procure o suporte institucional.',
    ],
    [
      `${PREFIXO}pessoa_sem_conta`,
      'O CPF informado não tem uma conta ativa e única.',
      'O CPF informado não tem uma conta ativa e única no Uni+. Peça à pessoa que acesse o Uni+ e tente novamente.',
    ],
    [
      `${PREFIXO}conta_sem_email_institucional`,
      'A conta não tem e-mail institucional e por isso não recebe perfil.',
      'A conta não tem e-mail institucional da Unifesspa. Peça à pessoa que use uma conta com esse e-mail.',
    ],
  ])('mostra a recusa %s junto ao CPF sem incluir a pessoa', async (codigo, mensagem, esperado) => {
    const { fixture, http, atualizar } = apoio;
    await escrever(fixture, 'CPF da pessoa', CPF_FICTICIO_COM_MASCARA);
    await clicar(fixture, 'Consultar conta');
    recusar(http.expectOne(ROTA_DA_CONTA), 422, [{ codigo, mensagem }]);
    await assentar(fixture);
    conferirRecusaDoCpf(apoio, esperado);
    expect(textoDe(fixture)).not.toMatch(/[\w.+-]+@[\w.-]+/);
    await clicar(fixture, 'Incluir');
    http.expectNone(ROTA_DAS_PESSOAS);
    expect(atualizar).not.toHaveBeenCalled();
  });

  it.each([
    [
      'pessoa_sem_conta',
      'O CPF informado não tem uma conta ativa e única no Uni+. Peça à pessoa que acesse o Uni+ e tente novamente.',
    ],
    [
      'conta_sem_email_institucional',
      'A conta não tem e-mail institucional da Unifesspa. Peça à pessoa que use uma conta com esse e-mail.',
    ],
  ])('mostra a recusa %s da inclusão junto ao CPF', async (codigo, esperado) => {
    const { fixture, atualizar } = apoio;
    await apoio.prontaParaIncluir();
    recusar(await apoio.incluirComTermo(), 422, [
      { codigo: `${PREFIXO}${codigo}`, mensagem: 'conta@exemplo.test' },
    ]);
    await assentar(fixture);
    conferirRecusaDoCpf(apoio, esperado);
    expect(fixture.componentInstance.aberto()).toBe(true);
    expect(textoDe(fixture)).not.toContain('conta@exemplo.test');
    expect(atualizar).not.toHaveBeenCalled();
  });
});
