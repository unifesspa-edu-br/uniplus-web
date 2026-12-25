import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { assentar, clicar, escrever, textoDe } from '../dialogos.testing';
import { PessoasDaPortariaComponent } from './pessoas-da-portaria.component';
import {
  PORTARIA,
  ROTA_DA_PORTARIA,
  armazenamentoSimulado,
  pessoaDaPortaria,
  provedoresDaInclusao,
} from './portaria.testing';
import { PROCESSO } from '../bancas.testing';

const ROTA_DA_PESSOA = `${ROTA_DA_PORTARIA}/pessoas/pessoa-1`;

describe('PessoasDaPortariaComponent', () => {
  let fixture: ComponentFixture<PessoasDaPortariaComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: provedoresDaInclusao(armazenamentoSimulado()),
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function responderDetalhe(pessoas = [pessoaDaPortaria()]): Promise<void> {
    TestBed.tick();
    http.expectOne(ROTA_DA_PORTARIA).flush({ ...PORTARIA, pessoas });
    await assentar(fixture);
  }

  async function montar(pessoas = [pessoaDaPortaria()]): Promise<void> {
    fixture = TestBed.createComponent(PessoasDaPortariaComponent);
    fixture.componentRef.setInput('processoId', PROCESSO);
    fixture.componentRef.setInput('portaria', PORTARIA);
    fixture.detectChanges();
    await responderDetalhe(pessoas);
  }

  /** Clica sem esperar a estabilidade: a releitura que a ação pede fica pendente. */
  async function agir(rotulo: string): Promise<void> {
    const botoes = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
    botoes.find((botao) => botao.textContent?.trim().startsWith(rotulo))?.click();
    fixture.detectChanges();
    TestBed.tick();
    await new Promise((resolver) => setTimeout(resolver, 0));
  }

  it('muda o contato da pessoa e relê a portaria', async () => {
    await montar();
    await clicar(fixture, 'Alterar contato');
    expect(textoDe(fixture)).toContain('vale para todas as portarias desta pessoa');

    await escrever(fixture, 'E-mail de contato', 'novo@exemplo.test');
    await agir('Salvar contato');

    const pedido = http.expectOne(`${ROTA_DA_PESSOA}/contato`);
    expect(pedido.request.body).toEqual({ telefone: '94999990000', email: 'novo@exemplo.test' });
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await new Promise((resolver) => setTimeout(resolver, 0));
    fixture.detectChanges();
    await responderDetalhe();
    expect(fixture.nativeElement.querySelector('sel-contato-da-pessoa-dialog')).toBeNull();
  });

  it('não oferece mudança a quem foi retirado', async () => {
    await montar([pessoaDaPortaria({ retiradaEm: '2026-12-20T12:00:00Z' })]);

    expect(textoDe(fixture)).toContain('Retirada da portaria');
    expect(textoDe(fixture)).not.toContain('Alterar contato');
  });
});
