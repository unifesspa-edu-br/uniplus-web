import { HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import { SituacaoDaConvocacaoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';

import { FASE, PROCESSO } from '../bancas.testing';
import { botaoComTexto, provedoresDosDialogos, recusar } from '../dialogos.testing';
import { RESUMO, RESUMO_DA_ANALISE, assentarComPedidoAberto } from '../indicacao/indicacao.testing';
import { analise } from './distribuicao.testing';
import { PessoasQueEsperamIndicacaoComponent } from './pessoas-que-esperam-indicacao.component';

describe('PessoasQueEsperamIndicacaoComponent', () => {
  let fixture: ComponentFixture<PessoasQueEsperamIndicacaoComponent>;
  let http: HttpTestingController;
  const conta = signal('primeira');

  function montar(): void {
    conta.set('primeira');
    TestBed.configureTestingModule({
      providers: [
        ...provedoresDosDialogos(),
        { provide: UserContextService, useValue: { user: () => ({ id: conta() }) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PessoasQueEsperamIndicacaoComponent);
    fixture.componentRef.setInput('local', { processoId: PROCESSO, faseId: FASE });
    fixture.componentRef.setInput('analise', analise());
    fixture.detectChanges();
    TestBed.tick();
  }

  function responder(quantidade: number): void {
    const pedido = http.expectOne((req) => req.url === RESUMO);
    expect(pedido.request.params.keys()).toEqual(['analiseId']);
    pedido.flush({
      ...RESUMO_DA_ANALISE,
      situacoes: RESUMO_DA_ANALISE.situacoes.map((item) =>
        item.situacao.codigo === SituacaoDaConvocacaoCodigo.ESPERA_INDICACAO
          ? { ...item, quantidade }
          : item,
      ),
    });
  }

  function regiaoDeStatus(): HTMLElement {
    return (fixture.nativeElement as HTMLElement).querySelector('[role=status]') as HTMLElement;
  }

  afterEach(() => http.verify());

  it.each([
    [0, 'Nenhuma pessoa espera a indicação da banca'],
    [1, '1 pessoa espera a indicação da banca'],
    [12, '12 pessoas esperam a indicação da banca'],
  ])(
    'mostra %s pessoas e inclui o nome da análise para leitor de tela',
    async (quantidade, texto) => {
      montar();
      responder(quantidade);
      await assentarComPedidoAberto(fixture);
      const elemento = fixture.nativeElement as HTMLElement;
      expect(elemento.textContent).toContain(texto);
      expect(elemento.querySelector('.sr-only')?.textContent).toContain(analise().rotulo);
    },
  );

  it('informa enquanto lê', () => {
    montar();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role=status]')?.textContent,
    ).toContain('Lendo');
    responder(0);
  });

  it('anuncia a quantidade na mesma região que informou a leitura', async () => {
    montar();
    const regiao = regiaoDeStatus();
    expect(regiao.textContent).toContain('Lendo');
    responder(12);
    await assentarComPedidoAberto(fixture);
    expect(fixture.nativeElement.querySelectorAll('[role=status]')).toHaveLength(1);
    expect(regiaoDeStatus()).toBe(regiao);
    expect(regiao.textContent).toContain('12 pessoas esperam a indicação da banca');
    expect(regiao.textContent).toContain(analise().rotulo);
  });

  it('mantém a região na falha e anuncia nela o resultado da nova tentativa', async () => {
    montar();
    const regiao = regiaoDeStatus();
    recusar(
      http.expectOne((req) => req.url === RESUMO),
      403,
    );
    await assentarComPedidoAberto(fixture);
    expect(regiaoDeStatus()).toBe(regiao);
    expect(regiao.textContent?.trim()).toBe('');
    botaoComTexto(fixture, 'Tentar novamente').click();
    TestBed.tick();
    responder(12);
    await assentarComPedidoAberto(fixture);
    expect(regiaoDeStatus()).toBe(regiao);
    expect(regiao.textContent).toContain('12 pessoas esperam a indicação da banca');
    expect(regiao.textContent).toContain(analise().rotulo);
  });

  it('trata situação ausente como falha e aceita nova tentativa', async () => {
    montar();
    http.expectOne((req) => req.url === RESUMO).flush({ ...RESUMO_DA_ANALISE, situacoes: [] });
    await assentarComPedidoAberto(fixture);
    expect(fixture.nativeElement.textContent).toContain('Não foi possível ler');
    botaoComTexto(fixture, 'Tentar novamente').click();
    TestBed.tick();
    responder(1);
    await assentarComPedidoAberto(fixture);
    expect(fixture.nativeElement.textContent).toContain('1 pessoa espera');
  });

  it.each([403, 0])('permite nova tentativa após falha %s', async (status) => {
    montar();
    const pedido = http.expectOne((req) => req.url === RESUMO);
    if (status === 0) pedido.error(new ProgressEvent('error'));
    else recusar(pedido, status);
    await assentarComPedidoAberto(fixture);
    expect(fixture.nativeElement.textContent).toContain('Não foi possível ler');
    botaoComTexto(fixture, 'Tentar novamente').click();
    TestBed.tick();
    responder(12);
    await assentarComPedidoAberto(fixture);
    expect(fixture.nativeElement.textContent).toContain('12 pessoas esperam');
  });

  it('cancela a leitura anterior ao trocar de conta', async () => {
    montar();
    const anterior = http.expectOne((req) => req.url === RESUMO);
    conta.set('segunda');
    TestBed.tick();
    expect(anterior.cancelled).toBe(true);
    responder(1);
    await assentarComPedidoAberto(fixture);
    expect(fixture.nativeElement.textContent).toContain('1 pessoa espera');
  });

  it('deixa de mostrar a quantidade da conta anterior enquanto lê a nova', async () => {
    montar();
    responder(12);
    await assentarComPedidoAberto(fixture);
    conta.set('segunda');
    TestBed.tick();
    expect(fixture.nativeElement.textContent).not.toContain('12 pessoas esperam');
    responder(1);
    await assentarComPedidoAberto(fixture);
    expect(fixture.nativeElement.textContent).toContain('1 pessoa espera');
  });
});
