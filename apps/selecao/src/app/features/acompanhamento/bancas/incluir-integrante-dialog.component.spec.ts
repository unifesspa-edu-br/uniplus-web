import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA } from '@uniplus/shared-core/http';

import { ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import {
  CONTA_ENCONTRADA,
  CPF_FICTICIO_COM_MASCARA,
  EMISSOR,
  assentar,
  clicar,
  recusar,
  textoDe,
} from './dialogos.testing';
import {
  ROTA_DA_CONSULTA,
  abrirDialogoDeInclusao,
  campoDoCpf as campoDoCpfDe,
  pedirConsulta,
  preencherInclusao,
  type DialogoDeInclusao,
} from './incluir-integrante-dialog.testing';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/designacoes`;
const DESIGNACAO = '01960000-0000-7000-0000-0000000000d1';
const CRIADO = { status: 201, statusText: 'Created' };

const PEDIDO_ESPERADO = {
  emissor: EMISSOR,
  contaId: CONTA_ENCONTRADA.contaId,
  nome: 'Fernanda Teste',
  titularidade: 'TITULAR',
  funcao: 'PRESIDENCIA',
  vigenteDe: '2027-01-10T08:00:00-03:00',
  vigenteAte: null,
};

describe('IncluirIntegranteDialogComponent: inclusão da pessoa', () => {
  let fixture: DialogoDeInclusao;
  let http: HttpTestingController;
  let atualizacoes: number;

  async function montar(emissor: string | null = EMISSOR): Promise<void> {
    ({ fixture, http } = await abrirDialogoDeInclusao(emissor));
    fixture.componentInstance.atualizar.subscribe(() => atualizacoes++);
  }

  const campoDoCpf = () => campoDoCpfDe(fixture);
  const preencher = () => preencherInclusao(fixture, http);

  async function incluir(): Promise<TestRequest> {
    const texto = textoDe(fixture).includes('Repetir envio') ? 'Repetir envio' : 'Incluir pessoa';
    await clicar(fixture, texto);
    return http.expectOne(ROTA);
  }

  beforeEach(() => {
    atualizacoes = 0;
  });

  afterEach(() => http.verify());

  it('envia a inclusão com o identificador e o nome da conta encontrada, o emissor, a vigência no fuso institucional e a chave de idempotência', async () => {
    await montar();
    await preencher();

    const req = await incluir();
    req.flush(DESIGNACAO, CRIADO);
    await assentar(fixture);

    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(req.request.body).toEqual(PEDIDO_ESPERADO);
    expect(fixture.componentInstance.aberto()).toBe(false);
    expect(atualizacoes).toBe(1);
  });

  it('não envia com campo obrigatório vazio e diz o que falta junto de cada campo', async () => {
    await montar();

    await clicar(fixture, 'Incluir pessoa');

    http.expectNone(ROTA);
    expect(textoDe(fixture)).toContain('Informe o CPF da pessoa.');
    expect(textoDe(fixture)).toContain('Escolha a titularidade.');
    expect(textoDe(fixture)).toContain(
      'Informe a data e a hora em que a designação começa a valer.',
    );
    expect(fixture.componentInstance.aberto()).toBe(true);
  });

  it('não envia enquanto a conta ainda está sendo consultada', async () => {
    await montar();
    await pedirConsulta(fixture);

    await clicar(fixture, 'Incluir pessoa');

    http.expectNone(ROTA);
    http.expectOne(ROTA_DA_CONSULTA).flush(CONTA_ENCONTRADA);
  });

  it('mostra a recusa de uma pessoa com inscrição no processo e mantém o que foi preenchido', async () => {
    await montar();
    await preencher();

    await clicar(fixture, 'Incluir pessoa');
    recusar(http.expectOne(ROTA), 422, [
      'uniplus.selecao.banca.impedida_por_inscricao_no_processo',
    ]);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('A pessoa tem inscrição enviada neste processo seletivo');
    expect(fixture.componentInstance.aberto()).toBe(true);
    expect(atualizacoes).toBe(1);
    expect(campoDoCpf().value).toBe(CPF_FICTICIO_COM_MASCARA);
  });

  it('põe a recusa da identificação junto do campo do CPF', async () => {
    await montar();
    await preencher();

    await clicar(fixture, 'Incluir pessoa');
    recusar(http.expectOne(ROTA), 422, ['uniplus.selecao.banca.identificacao_da_pessoa_invalida']);
    await assentar(fixture);

    expect(campoDoCpf().getAttribute('aria-invalid')).toBe('true');
    expect(textoDe(fixture)).toContain('Consulte a conta pelo CPF de novo');
  });

  it('pede a tentativa com a mesma chave quando não houve resposta, e diz que não sabe se foi feito', async () => {
    await montar();
    await preencher();

    const primeira = await incluir();
    recusar(primeira, 503);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('não sabemos se a operação foi feita');
    const segunda = await incluir();
    segunda.flush(DESIGNACAO, CRIADO);
    expect(segunda.request.headers.get('Idempotency-Key')).toBe(
      primeira.request.headers.get('Idempotency-Key'),
    );
  });

  it('trava o formulário depois de uma resposta incerta, para a repetição levar o mesmo pedido', async () => {
    await montar();
    await preencher();

    await clicar(fixture, 'Incluir pessoa');
    recusar(http.expectOne(ROTA), 503);
    await assentar(fixture);

    const travado = (fixture.nativeElement as HTMLElement).querySelector('fieldset');
    expect(travado?.disabled).toBe(true);
  });

  it('não envia data digitada pela metade e diz que ela está incompleta', async () => {
    await montar();
    await preencher();
    const campo = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'input[type="datetime-local"]',
    ) as HTMLInputElement;
    Object.defineProperty(campo, 'validity', { value: { badInput: true }, configurable: true });
    campo.dispatchEvent(new Event('input'));

    await clicar(fixture, 'Incluir pessoa');

    http.expectNone(ROTA);
    expect(textoDe(fixture)).toContain('Complete a data e a hora, ou apague o campo.');
  });

  it('mostra na tela a recusa por falta de permissão, sem levar à página de acesso negado', async () => {
    await montar();
    await preencher();

    await clicar(fixture, 'Incluir pessoa');
    const req = http.expectOne(ROTA);
    expect(req.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    recusar(req, 403, ['uniplus.auth.sem_permissao']);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Não foi possível concluir');
  });

  it('avisa que a conta não foi identificada e não envia', async () => {
    await montar(null);
    await preencher();

    await clicar(fixture, 'Incluir pessoa');

    http.expectNone(ROTA);
    expect(textoDe(fixture)).toContain('Não foi possível identificar a conta com que você entrou');
  });
});
