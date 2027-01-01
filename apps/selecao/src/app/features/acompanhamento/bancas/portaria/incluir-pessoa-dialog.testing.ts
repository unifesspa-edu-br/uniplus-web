import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FileUploadComponent } from '@uniplus/shared-ui/components';
import { vi } from 'vitest';

import { CPF_FICTICIO_COM_MASCARA, assentar, clicar, escrever } from '../dialogos.testing';
import { IncluirPessoaDialogComponent } from './incluir-pessoa-dialog.component';
import {
  ENVIO_DO_TERMO,
  LOCAL_DA_PORTARIA,
  ROTA_DA_CONTA,
  ROTA_DAS_PESSOAS,
  ROTA_DO_TERMO,
  armazenamentoSimulado,
  contaParaPortaria,
  pdf,
  provedoresDaInclusao,
} from './portaria.testing';

export const PREFIXO = 'uniplus.selecao.portaria.';

export class PreparacaoDaInclusao {
  readonly armazenamento = armazenamentoSimulado();
  readonly atualizar = vi.fn<() => void>();
  readonly http: HttpTestingController;
  readonly fixture;

  constructor() {
    TestBed.configureTestingModule({ providers: provedoresDaInclusao(this.armazenamento) });
    this.http = TestBed.inject(HttpTestingController);
    this.fixture = TestBed.createComponent(IncluirPessoaDialogComponent);
    this.fixture.componentRef.setInput('portaria', LOCAL_DA_PORTARIA);
    this.fixture.componentRef.setInput('numeroDaPortaria', '12/2027');
    this.fixture.componentInstance.atualizar.subscribe(this.atualizar);
  }

  elemento = <T extends HTMLElement>(seletor: string): T | null =>
    this.fixture.nativeElement.querySelector(seletor);
  abrir = async (): Promise<void> => {
    this.fixture.componentInstance.aberto.set(true);
    await assentar(this.fixture);
  };
  consultar = async (extra = {}, cpf = CPF_FICTICIO_COM_MASCARA): Promise<void> => {
    await escrever(this.fixture, 'CPF da pessoa', cpf);
    await clicar(this.fixture, 'Consultar conta');
    this.http.expectOne(ROTA_DA_CONTA).flush(contaParaPortaria(extra));
    await assentar(this.fixture);
  };
  anexar = async (): Promise<void> => {
    this.fixture.debugElement
      .query(By.directive(FileUploadComponent))
      .triggerEventHandler('selectedFileChange', pdf());
    await assentar(this.fixture);
  };
  preencher = async (): Promise<void> => {
    await escrever(this.fixture, 'Telefone com DDD', '(94) 99999-0000');
    await escrever(this.fixture, 'E-mail de contato', 'fernanda@exemplo.test');
    await this.anexar();
    this.elemento<HTMLInputElement>('input[type="checkbox"]')?.click();
    await assentar(this.fixture);
  };
  darEndereco = async (): Promise<void> => {
    this.http.expectOne(ROTA_DO_TERMO).flush(ENVIO_DO_TERMO);
    await assentar(this.fixture);
  };
  incluirComTermo = async (): Promise<TestRequest> => {
    await clicar(this.fixture, 'Incluir');
    await this.darEndereco();
    return this.http.expectOne(ROTA_DAS_PESSOAS);
  };
  prontaParaIncluir = async (): Promise<void> => {
    await this.consultar();
    await this.preencher();
  };
}
