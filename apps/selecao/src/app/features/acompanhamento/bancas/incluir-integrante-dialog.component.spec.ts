import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA } from '@uniplus/shared-core/http';

import { ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import { assentar, clicar, escolher, recusar, textoDe } from './dialogos.testing';
import {
  abrirDialogoDeInclusao,
  preencherInclusao,
  type DialogoDeInclusao,
} from './incluir-integrante-dialog.testing';
import { PESSOA_ESCOLHIVEL } from './portaria/portaria.testing';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/designacoes`;
const DESIGNACAO = '01960000-0000-7000-0000-0000000000d1';
const CRIADO = { status: 201, statusText: 'Created' };

const PEDIDO_ESPERADO = {
  pessoaDaPortariaId: PESSOA_ESCOLHIVEL.id,
  titularidade: 'TITULAR',
  funcao: 'PRESIDENCIA',
  vigenteDe: '2027-01-10T08:00:00-03:00',
  vigenteAte: null,
};

describe('IncluirIntegranteDialogComponent: inclusão da pessoa', () => {
  let fixture: DialogoDeInclusao;
  let http: HttpTestingController;
  let atualizacoes: number;

  async function montar(): Promise<void> {
    ({ fixture, http } = await abrirDialogoDeInclusao());
    fixture.componentInstance.atualizar.subscribe(() => atualizacoes++);
  }

  const campoDaPessoa = () =>
    (fixture.nativeElement as HTMLElement).querySelectorAll('select')[1] as HTMLSelectElement;
  const preencher = () => preencherInclusao(fixture);

  async function incluir(): Promise<TestRequest> {
    const texto = textoDe(fixture).includes('Repetir envio') ? 'Repetir envio' : 'Incluir pessoa';
    await clicar(fixture, texto);
    return http.expectOne(ROTA);
  }

  beforeEach(() => {
    atualizacoes = 0;
  });

  afterEach(() => http.verify());

  it('envia a inclusão com a pessoa da portaria, a vigência no fuso institucional e a chave de idempotência', async () => {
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
    expect(textoDe(fixture)).toContain('Escolha a pessoa.');
    expect(textoDe(fixture)).toContain('Escolha a titularidade.');
    expect(textoDe(fixture)).toContain(
      'Informe a data e a hora em que a designação começa a valer.',
    );
    expect(fixture.componentInstance.aberto()).toBe(true);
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
    expect(campoDaPessoa().value).toBe(PESSOA_ESCOLHIVEL.id);
  });

  it('põe a recusa do termo junto do campo da pessoa', async () => {
    await montar();
    await preencher();

    await clicar(fixture, 'Incluir pessoa');
    recusar(http.expectOne(ROTA), 422, ['uniplus.selecao.portaria.termo_recusado']);
    await assentar(fixture);

    expect(campoDaPessoa().getAttribute('aria-invalid')).toBe('true');
  });

  it('mostra a banca paralela junto da pessoa e no aviso', async () => {
    await montar();
    await preencher();
    await clicar(fixture, 'Incluir pessoa');
    const mensagem = 'A pessoa já atua na banca «Banca de Documentos», que faz a mesma análise.';
    recusar(http.expectOne(ROTA), 422, [
      { codigo: 'uniplus.selecao.banca.titular_em_banca_paralela', mensagem },
    ]);
    await assentar(fixture);

    const campo = campoDaPessoa();
    const descricao = campo.getAttribute('aria-describedby') ?? '';
    expect(
      descricao
        .split(' ')
        .some((id) => document.getElementById(id)?.textContent?.includes(mensagem)),
    ).toBe(true);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[data-recusa-geral]')?.textContent,
    ).toContain(mensagem);
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(
      (fixture.nativeElement as HTMLElement).querySelector('[data-recusa-geral]'),
    );
  });

  it.each([
    ['Pessoa', 'pessoa-2'],
    ['Titularidade', 'SUPLENTE'],
  ])('retira toda a recusa da banca paralela ao mudar %s', async (rotulo, valor) => {
    await montar();
    await preencher();
    await clicar(fixture, 'Incluir pessoa');
    const mensagem = 'A pessoa já atua em outra banca que faz a mesma análise.';
    recusar(http.expectOne(ROTA), 422, [
      { codigo: 'uniplus.selecao.banca.titular_em_banca_paralela', mensagem },
    ]);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain(mensagem);

    await escolher(fixture, rotulo, valor);

    expect(textoDe(fixture)).not.toContain(mensagem);
    expect(campoDaPessoa().getAttribute('aria-invalid')).not.toBe('true');
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-recusa-geral]')).toBeNull();
  });

  it('mantém o aviso de resposta incerta quando o formulário muda', async () => {
    await montar();
    await preencher();
    recusar(await incluir(), 503);
    await assentar(fixture);

    await escolher(fixture, 'Titularidade', 'SUPLENTE');

    expect(textoDe(fixture)).toContain('não sabemos se a operação foi feita');
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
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
});
