import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { FileUploadComponent } from '@uniplus/shared-ui/components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { assentar, clicar, recusar, textoDe } from '../dialogos.testing';
import {
  ENVIO_DO_TERMO,
  LOCAL_DA_PORTARIA,
  ROTA_DA_PORTARIA,
  ROTA_DO_TERMO,
  armazenamentoSimulado,
  pdf,
  pessoaDaPortaria,
  provedoresDaInclusao,
} from './portaria.testing';
import { TermoDaPessoaDialogComponent } from './termo-da-pessoa-dialog.component';

const TEXTO_SEM_RESPOSTA =
  'Não recebemos a resposta do servidor ao registrar o arquivo do termo. O arquivo continua escolhido. Tente de novo: ele não é registrado duas vezes.';
const ROTA_DO_TERMO_DA_PESSOA = `${ROTA_DA_PORTARIA}/pessoas/pessoa-1/termo`;

describe('TermoDaPessoaDialogComponent', () => {
  let fixture: ComponentFixture<TermoDaPessoaDialogComponent>;
  let http: HttpTestingController;
  let armazenamento: ReturnType<typeof armazenamentoSimulado>;
  let fechar: ReturnType<typeof vi.fn<() => void>>;
  let atualizar: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(async () => {
    armazenamento = armazenamentoSimulado();
    TestBed.configureTestingModule({ providers: provedoresDaInclusao(armazenamento) });
    http = TestBed.inject(HttpTestingController);
    fechar = vi.fn<() => void>();
    atualizar = vi.fn<() => void>();
    fixture = TestBed.createComponent(TermoDaPessoaDialogComponent);
    fixture.componentRef.setInput('portaria', LOCAL_DA_PORTARIA);
    fixture.componentRef.setInput('pessoa', pessoaDaPortaria());
    fixture.componentInstance.fechar.subscribe(fechar);
    fixture.componentInstance.atualizar.subscribe(atualizar);
    fixture.detectChanges();
    await assentar(fixture);
  });

  afterEach(() => http.verify());

  const elemento = <T extends HTMLElement>(seletor: string): T | null =>
    fixture.nativeElement.querySelector(seletor);

  async function escolherTermo(): Promise<void> {
    fixture.debugElement
      .query(By.directive(FileUploadComponent))
      .triggerEventHandler('selectedFileChange', pdf());
    await assentar(fixture);
    elemento<HTMLInputElement>('input[type="checkbox"]')?.click();
    await assentar(fixture);
  }

  async function enviarSemResposta(): Promise<TestRequest> {
    await clicar(fixture, 'Enviar termo');
    const pedido = http.expectOne(ROTA_DO_TERMO);
    recusar(pedido, 503);
    await assentar(fixture);
    return pedido;
  }

  it('recusa do envio da pessoa, outro PDF e registro sem resposta: mostra a falta de resposta do arquivo', async () => {
    await escolherTermo();
    await clicar(fixture, 'Enviar termo');
    http.expectOne(ROTA_DO_TERMO).flush(ENVIO_DO_TERMO);
    await assentar(fixture);
    recusar(http.expectOne(ROTA_DO_TERMO_DA_PESSOA), 422, [
      {
        codigo: 'uniplus.selecao.portaria.termo_invalido',
        mensagem: 'A API recusou o termo.',
      },
    ]);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('A API recusou o termo.');

    await escolherTermo();
    await clicar(fixture, 'Enviar termo');
    recusar(http.expectOne(ROTA_DO_TERMO), 503);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain(TEXTO_SEM_RESPOSTA);
    expect(textoDe(fixture)).not.toContain('A API recusou o termo.');
  });

  it('sem resposta ao registrar o termo avisa, mantém arquivo e conferência e repete com a mesma chave', async () => {
    await escolherTermo();
    const primeiro = await enviarSemResposta();

    expect(textoDe(fixture)).toContain(TEXTO_SEM_RESPOSTA);
    expect(textoDe(fixture)).not.toContain('atualize a composição da banca');
    expect(elemento<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(true);
    expect(textoDe(fixture)).toContain('termo.pdf');
    expect(elemento('[role="alert"]')?.textContent).toContain(TEXTO_SEM_RESPOSTA);
    expect(document.activeElement).toBe(elemento('[data-recusa-geral]'));

    await clicar(fixture, 'Enviar termo');
    const segundo = http.expectOne(ROTA_DO_TERMO);
    expect(segundo.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    segundo.flush(ENVIO_DO_TERMO);
    await assentar(fixture);

    expect(armazenamento.enviar).toHaveBeenCalledOnce();
    const pedido = http.expectOne(ROTA_DO_TERMO_DA_PESSOA);
    expect(pedido.request.body).toEqual({ id: ENVIO_DO_TERMO.termoId, eTag: '"abc"' });
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    expect(atualizar).toHaveBeenCalledOnce();
    expect(fechar).toHaveBeenCalledOnce();
  });
});
