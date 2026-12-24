import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import {
  assentar,
  escolher,
  clicar,
  escrever,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from '../../acompanhamento/bancas/dialogos.testing';
import { IndeferirDialogComponent } from './indeferir-dialog.component';
import { EnviosDaDecisao } from './envios-da-decisao';
import { ATO_DA_HOMOLOGACAO } from './ato-da-homologacao';

const rota = '/api/selecao/processos-seletivos/p/fases/f/bancas/b/decisoes-da-homologacao';
const recibo = { quantidadeDeDecisoes: 1, decididoEm: '2026-12-18T14:00:00Z' };
const inscricao = (id: string) => ({ id, numero: id, referencia: id, nome: null });

describe('envio incerto do indeferimento', () => {
  let fixture: ComponentFixture<IndeferirDialogComponent>;
  let http: HttpTestingController;

  async function abrir(id: string): Promise<void> {
    fixture.componentRef.setInput('inscricao', inscricao(id));
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    http
      .match((r) => r.url.endsWith('/motivos-de-decisao'))
      .forEach((r) =>
        r.flush([{ id: 'm', descricao: 'Desfavorável', sentido: { codigo: 'DESFAVORAVEL' } }]),
      );
    await assentar(fixture);
  }

  async function preparar(): Promise<TestRequest> {
    configurar();
    await abrir('A');
    await escolher(fixture, 'Motivo', 'm');
    await escrever(fixture, 'Texto complementar', 'Complemento');
    await clicar(fixture, 'Indeferir inscrição');
    const primeira = http.expectOne(rota);
    recusar(primeira, 503);
    await assentar(fixture);
    await clicar(fixture, 'Cancelar');
    await abrir('B');
    return primeira;
  }

  function configurar(): void {
    TestBed.configureTestingModule({
      providers: [...provedoresDosDialogos(), ATO_DA_HOMOLOGACAO, EnviosDaDecisao],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(IndeferirDialogComponent);
    fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
  }

  async function repetir(primeira: TestRequest): Promise<TestRequest> {
    expect(textoDe(fixture)).toContain('Este é o envio anterior, sem confirmação (inscrição A).');
    expect((document.querySelector('textarea') as HTMLTextAreaElement).value).toBe('Complemento');
    await clicar(fixture, 'Repetir envio');
    const segunda = http.expectOne(rota);
    expect(segunda.request.body).toEqual(primeira.request.body);
    expect(segunda.request.body.textoComplementar).toBe('Complemento');
    expect(segunda.request.headers.get('Idempotency-Key')).toBe(
      primeira.request.headers.get('Idempotency-Key'),
    );
    return segunda;
  }

  afterEach(() => http.verify());

  it('restaura o pedido ao criar outro diálogo', async () => {
    const primeira = await preparar();
    fixture.destroy();
    fixture = TestBed.createComponent(IndeferirDialogComponent);
    fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    await abrir('B');
    const segunda = await repetir(primeira);
    expect(segunda.request.url).toBe(primeira.request.url);
    segunda.flush(recibo);
    await assentar(fixture);
  });

  it('descarta o pedido antes de criar outro diálogo', async () => {
    const primeira = await preparar();
    fixture.destroy();
    TestBed.inject(EnviosDaDecisao).descartar();
    fixture = TestBed.createComponent(IndeferirDialogComponent);
    fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    await abrir('B');
    expect(textoDe(fixture)).not.toContain('envio anterior');
    expect(textoDe(fixture)).toContain('Indeferir inscrição');
    await verificarNovaChave(primeira);
  });

  async function verificarNovaChave(primeira: TestRequest): Promise<void> {
    await escolher(fixture, 'Motivo', 'm');
    await clicar(fixture, 'Indeferir inscrição');
    const novo = http.expectOne(rota);
    expect(novo.request.headers.get('Idempotency-Key')).not.toBe(
      primeira.request.headers.get('Idempotency-Key'),
    );
    novo.flush(recibo);
  }

  it('ignora a resposta após destruir o diálogo', async () => {
    const primeira = await preparar();
    const segunda = await repetir(primeira);
    let emitido = false;
    fixture.componentInstance.decidido.subscribe(() => (emitido = true));
    fixture.destroy();
    segunda.flush(recibo);
    await Promise.resolve();
    expect(emitido).toBe(false);
  });

  it('mantém a inscrição após recusa conclusiva e limpa ao reabrir', async () => {
    const segunda = await repetir(await preparar());
    recusar(segunda, 409);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('inscrição A');
    await clicar(fixture, 'Cancelar');
    await abrir('B');
    expect(textoDe(fixture)).toContain('inscrição B');
    expect(textoDe(fixture)).not.toContain('envio anterior');
    expect(textoDe(fixture)).toContain('Indeferir inscrição');
  });

  it('emite o recibo e limpa ao reabrir após aceitação', async () => {
    const primeira = await preparar();
    let resultado: typeof recibo | undefined;
    fixture.componentInstance.decidido.subscribe((valor) => (resultado = valor));
    const segunda = await repetir(primeira);
    segunda.flush(recibo);
    await assentar(fixture);
    expect(resultado).toEqual(recibo);
    expect(fixture.componentInstance.aberto()).toBe(false);
    await abrir('B');
    expect(textoDe(fixture)).toContain('inscrição B');
    expect(textoDe(fixture)).not.toContain('envio anterior');
  });
});
