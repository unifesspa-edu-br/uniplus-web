import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA } from '@uniplus/shared-core/http';

import { ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import {
  EMISSOR,
  LOCAL_DA_FASE,
  assentar,
  clicar,
  escolher,
  escrever,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from './dialogos.testing';
import { IncluirIntegranteDialogComponent } from './incluir-integrante-dialog.component';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/designacoes`;

describe('IncluirIntegranteDialogComponent', () => {
  let fixture: ComponentFixture<IncluirIntegranteDialogComponent>;
  let http: HttpTestingController;
  let atualizacoes: number;

  async function montar(emissor: string | null = EMISSOR): Promise<void> {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos(emissor) });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(IncluirIntegranteDialogComponent);
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    fixture.componentInstance.atualizar.subscribe(() => atualizacoes++);
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    await assentar(fixture);
  }

  async function preencher(): Promise<void> {
    await escrever(fixture, 'Identificador da conta no Uni+', ' conta-ficticia-0001 ');
    await escrever(fixture, 'Nome para exibição', 'Betina Teste');
    await escolher(fixture, 'Titularidade', 'TITULAR');
    await escolher(fixture, 'Função na banca', 'PRESIDENCIA');
    await escrever(fixture, 'Início da vigência', '2027-01-10T08:00');
  }

  beforeEach(() => {
    atualizacoes = 0;
  });

  afterEach(() => http.verify());

  it('envia a inclusão com o emissor do acesso, a vigência no fuso institucional e a chave de idempotência', async () => {
    await montar();
    await preencher();

    await clicar(fixture, 'Incluir pessoa');
    const req = http.expectOne(ROTA);
    req.flush('01960000-0000-7000-0000-0000000000d1', { status: 201, statusText: 'Created' });
    await assentar(fixture);

    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(req.request.body).toEqual({
      emissor: EMISSOR,
      contaId: 'conta-ficticia-0001',
      nome: 'Betina Teste',
      titularidade: 'TITULAR',
      funcao: 'PRESIDENCIA',
      vigenteDe: '2027-01-10T08:00:00-03:00',
      vigenteAte: null,
    });
    expect(fixture.componentInstance.aberto()).toBe(false);
    expect(atualizacoes).toBe(1);
  });

  it('não envia com campo obrigatório vazio e diz o que falta junto de cada campo', async () => {
    await montar();

    await clicar(fixture, 'Incluir pessoa');

    http.expectNone(ROTA);
    expect(textoDe(fixture)).toContain('Informe o identificador da conta da pessoa no Uni+.');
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
    const campo = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input');
    expect(campo?.value).toBe(' conta-ficticia-0001 ');
  });

  it('põe a recusa da identificação junto do campo da conta', async () => {
    await montar();
    await preencher();

    await clicar(fixture, 'Incluir pessoa');
    recusar(http.expectOne(ROTA), 422, ['uniplus.selecao.banca.identificacao_da_pessoa_invalida']);
    await assentar(fixture);

    const campo = (fixture.nativeElement as HTMLElement).querySelector('input');
    expect(campo?.getAttribute('aria-invalid')).toBe('true');
    expect(textoDe(fixture)).toContain('Informe o identificador da conta no Uni+ com até 255');
  });

  it('pede a tentativa com a mesma chave quando não houve resposta, e diz que não sabe se foi feito', async () => {
    await montar();
    await preencher();

    await clicar(fixture, 'Incluir pessoa');
    const primeira = http.expectOne(ROTA);
    recusar(primeira, 503);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('não sabemos se a operação foi feita');
    await clicar(fixture, 'Incluir pessoa');
    const segunda = http.expectOne(ROTA);
    segunda.flush('01960000-0000-7000-0000-0000000000d1', { status: 201, statusText: 'Created' });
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
