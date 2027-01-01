import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { FileUploadComponent } from '@uniplus/shared-ui/components';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import {
  assentar,
  clicar,
  escrever,
  provedoresDaBanca,
  recusar,
  textoDe,
} from '../dialogos.testing';
import { PessoasDaPortariaComponent } from './pessoas-da-portaria.component';
import {
  ENVIO_DO_TERMO,
  PORTARIA,
  ROTA_DA_PORTARIA,
  ROTA_DO_TERMO,
  armazenamentoSimulado,
  pdf,
  pessoaDaPortaria,
  provedoresDaInclusao,
} from './portaria.testing';
import { PROCESSO } from '../bancas.testing';

const ROTA_DA_PESSOA = `${ROTA_DA_PORTARIA}/pessoas/pessoa-1`;

describe('PessoasDaPortariaComponent', () => {
  let fixture: ComponentFixture<PessoasDaPortariaComponent>;
  let http: HttpTestingController;
  let concedidas: readonly string[];
  const VERIFICADA = pessoaDaPortaria({
    situacaoDoTermo: { codigo: 'VERIFICADO', rotulo: 'Verificado' },
    motivoDaRecusaDoTermo: null,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ...provedoresDaInclusao(armazenamentoSimulado()),
        ...provedoresDaBanca(() => concedidas),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    concedidas = [PERMISSAO.selecao.bancasDesignar];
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
  async function agir(rotulo: string, dentroDe = ':host'): Promise<void> {
    const raiz = fixture.nativeElement as HTMLElement;
    const escopo = dentroDe === ':host' ? raiz : (raiz.querySelector(dentroDe) as HTMLElement);
    const botoes = [...escopo.querySelectorAll('button')];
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

  it('envia outro termo a quem teve o anterior recusado', async () => {
    await montar();
    await clicar(fixture, 'Enviar termo');
    expect(textoDe(fixture)).toContain('foi recusado: Sem assinatura');

    fixture.debugElement
      .query(By.directive(FileUploadComponent))
      .triggerEventHandler('selectedFileChange', pdf());
    await assentar(fixture);
    fixture.nativeElement.querySelector('input[type="checkbox"]').click();
    await agir('Enviar termo', 'sel-termo-da-pessoa-dialog');
    http.expectOne(ROTA_DO_TERMO).flush(ENVIO_DO_TERMO);
    await new Promise((resolver) => setTimeout(resolver, 0));

    const pedido = http.expectOne(`${ROTA_DA_PESSOA}/termo`);
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body).toEqual({ id: ENVIO_DO_TERMO.termoId, eTag: '"abc"' });
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await new Promise((resolver) => setTimeout(resolver, 0));
    fixture.detectChanges();
    await responderDetalhe();
  });

  it('retira a pessoa depois da confirmação e devolve o foco à lista', async () => {
    await montar();
    document.body.appendChild(fixture.nativeElement);
    await clicar(fixture, 'Retirar');
    await agir('Retirar da portaria', 'sel-retirar-pessoa-dialog');

    const pedido = http.expectOne(ROTA_DA_PESSOA);
    expect(pedido.request.method).toBe('DELETE');
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await new Promise((resolver) => setTimeout(resolver, 0));
    fixture.detectChanges();
    await responderDetalhe([]);
    await new Promise((resolver) => setTimeout(resolver, 0));

    expect(textoDe(fixture)).toContain('Nenhuma pessoa nesta portaria.');
    expect(document.activeElement?.textContent).toContain('Incluir pessoa');
    fixture.nativeElement.remove();
  });

  it('mostra as bancas que impedem a retirada', async () => {
    await montar();
    await clicar(fixture, 'Retirar');
    await agir('Retirar da portaria', 'sel-retirar-pessoa-dialog');
    recusar(http.expectOne(ROTA_DA_PESSOA), 422, [
      {
        codigo: 'uniplus.selecao.portaria.pessoa_em_banca_nao_encerrada',
        mensagem: 'A pessoa integra a Banca de Documentos.',
      },
      {
        codigo: 'uniplus.selecao.portaria.pessoa_em_banca_nao_encerrada',
        mensagem: 'A pessoa integra a Banca de Entrevistas.',
      },
    ]);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Banca de Documentos');
    expect(textoDe(fixture)).toContain('Banca de Entrevistas');
  });

  it('relê a portaria quando a pessoa mudou durante a retirada', async () => {
    await montar();
    await clicar(fixture, 'Retirar');
    await agir('Retirar da portaria', 'sel-retirar-pessoa-dialog');

    recusar(http.expectOne(ROTA_DA_PESSOA), 409, ['uniplus.concorrencia.conflito']);
    await new Promise((resolver) => setTimeout(resolver, 0));

    await responderDetalhe();
    expect(fixture.nativeElement.querySelector('sel-retirar-pessoa-dialog')).not.toBeNull();
  });

  it('abre o termo verificado em nova aba para quem consulta documento sensível', async () => {
    concedidas = [...concedidas, PERMISSAO.selecao.documentosSensiveisConsultar];
    const aba = { opener: null, location: { href: '' }, close: vi.fn() };
    const abrir = vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
    onTestFinished(() => abrir.mockRestore());
    await montar([VERIFICADA]);

    await agir('Abrir termo');
    http
      .expectOne(`${ROTA_DA_PESSOA}/termo`)
      .flush({ url: 'https://armazenamento.exemplo.test/ler', expiraEm: '2999-01-01T00:00:00Z' });
    await assentar(fixture);

    expect(aba.location.href).toBe('https://armazenamento.exemplo.test/ler');
    expect(fixture.nativeElement.innerHTML).not.toContain('armazenamento.exemplo.test');
  });

  it('não oferece o PDF sem a permissão de documento sensível', async () => {
    await montar([VERIFICADA]);

    expect(textoDe(fixture)).not.toContain('Abrir termo');
  });

  it('não oferece mudança a quem foi retirado', async () => {
    await montar([pessoaDaPortaria({ retiradaEm: '2026-12-20T12:00:00Z' })]);

    expect(textoDe(fixture)).toContain('Retirada da portaria');
    expect(textoDe(fixture)).not.toContain('Alterar contato');
  });
});
