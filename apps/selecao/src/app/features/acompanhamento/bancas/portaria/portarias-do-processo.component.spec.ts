import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { FASE, PROCESSO } from '../bancas.testing';
import { assentar, provedoresDaBanca, textoDe } from '../dialogos.testing';
import {
  PORTARIA_ID,
  ROTA_DAS_PORTARIAS,
  ROTA_DA_PORTARIA,
  armazenamentoSimulado,
  provedoresDaInclusao,
} from './portaria.testing';
import { PortariasDoProcessoComponent } from './portarias-do-processo.component';

const PORTARIA = {
  id: PORTARIA_ID,
  numero: '12/2027',
  data: '2026-12-01',
  analises: [{ analiseId: 'a1', faseId: 'f1', etapaId: null, nome: 'Heteroidentificação' }],
  quantidadeDePessoas: 1,
  numeroEDataPodemMudar: true,
};

const PESSOA = {
  id: 'pessoa-1',
  nome: 'Fernanda Teste',
  telefone: '94999990000',
  email: 'fernanda@exemplo.test',
  situacaoDoTermo: { codigo: 'RECUSADO', rotulo: 'Recusado' },
  motivoDaRecusaDoTermo: { codigo: 'ILEGIVEL', rotulo: 'Arquivo ilegível' },
  podeSerEscolhida: false,
  retiradaEm: null,
  bancas: [{ bancaId: 'b1', nome: 'Banca A' }],
};

describe('PortariasDoProcessoComponent', () => {
  let fixture: ComponentFixture<PortariasDoProcessoComponent>;
  let http: HttpTestingController;
  let concedidas: readonly string[];

  beforeEach(() => {
    concedidas = [PERMISSAO.selecao.bancasDesignar];
    TestBed.configureTestingModule({
      providers: [
        ...provedoresDaInclusao(armazenamentoSimulado()),
        ...provedoresDaBanca(() => concedidas),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function montar(portarias: readonly unknown[] = [PORTARIA]): Promise<void> {
    fixture = TestBed.createComponent(PortariasDoProcessoComponent);
    fixture.componentRef.setInput('processoId', PROCESSO);
    fixture.componentRef.setInput('analises', [{ fase: { id: FASE } }]);
    fixture.detectChanges();
    TestBed.tick();
    http.expectOne(ROTA_DAS_PORTARIAS).flush(portarias);
    await assentar(fixture);
  }

  async function abrirPessoas(): Promise<void> {
    fixture.nativeElement.querySelector('[aria-expanded]').click();
    fixture.detectChanges();
    TestBed.tick();
    http.expectOne(ROTA_DA_PORTARIA).flush({ ...PORTARIA, pessoas: [PESSOA] });
    await assentar(fixture);
  }

  it('lista as portarias e só lê as pessoas de quem é aberta', async () => {
    await montar();

    expect(textoDe(fixture)).toContain('Portaria 12/2027, de 01/12/2026');
    http.expectNone(ROTA_DA_PORTARIA);
    await abrirPessoas();

    expect(textoDe(fixture)).toContain('Fernanda Teste');
    expect(textoDe(fixture)).toContain('Recusado: Arquivo ilegível');
    expect(textoDe(fixture)).toContain('Banca A');
    const resultado = await axe.run(fixture.nativeElement, {
      rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    });
    expect(resultado.violations).toEqual([]);
  });

  it('avisa quando não há portaria', async () => {
    await montar([]);

    expect(textoDe(fixture)).toContain('Nenhuma portaria cadastrada neste processo.');
  });

  it('para quem só consulta, não oferece cadastrar nem ver as pessoas', async () => {
    concedidas = [PERMISSAO.selecao.bancasConsultar];
    await montar();

    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });
});
