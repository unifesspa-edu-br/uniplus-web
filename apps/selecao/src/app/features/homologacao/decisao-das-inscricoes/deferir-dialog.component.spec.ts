import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import {
  assentar,
  escolher,
  clicar,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from '../../acompanhamento/bancas/dialogos.testing';
import { DeferirDialogComponent } from './deferir-dialog.component';
import { EnviosDaDecisao } from './envios-da-decisao';

const rota = '/api/selecao/processos-seletivos/p/fases/f/bancas/b/decisoes-da-homologacao';
const recibo = { quantidadeDeDecisoes: 1, decididoEm: '2026-12-18T14:00:00Z' };

describe('DeferirDialogComponent', () => {
  let fixture: ComponentFixture<DeferirDialogComponent>;
  let http: HttpTestingController;

  async function montar(vazio = false): Promise<void> {
    TestBed.configureTestingModule({ providers: [...provedoresDosDialogos(), EnviosDaDecisao] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DeferirDialogComponent);
    fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    fixture.componentRef.setInput('inscricao', {
      id: 'i',
      numero: '123-ficticio',
      nome: 'Pessoa Exemplo',
    });
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url.endsWith('/motivos-de-decisao'))
      .flush(vazio ? [] : [{ id: 'm', descricao: 'Favorável', sentido: { codigo: 'FAVORAVEL' } }]);
    await assentar(fixture);
    if (!vazio) await escolher(fixture, 'Motivo', 'm');
  }

  afterEach(() => http.verify());

  it.each(['configuracao_mudou', 'designacao_mudou'])(
    'emite mudança de configuração: %s',
    async (codigo) => {
      await montar();
      let emitida = false;
      fixture.componentInstance.mudouAConfiguracao.subscribe(() => (emitida = true));
      await clicar(fixture, 'Deferir inscrição');
      recusar(http.expectOne(rota), 409, [`uniplus.selecao.ato_da_banca.${codigo}`]);
      await assentar(fixture);
      expect(emitida).toBe(true);
    },
  );

  it('avisa e impede o envio quando não há motivo favorável', async () => {
    await montar(true);
    expect(textoDe(fixture)).toContain(
      'Não há motivo cadastrado para este parecer na homologação das inscrições. Peça o cadastro do motivo à unidade responsável e tente de novo.',
    );
    const botao = fixture.nativeElement.querySelector('button.btn--primary') as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    botao.click();
    http.expectNone(rota);
  });

  it('não mostra o aviso quando há motivo favorável', async () => {
    await montar();
    expect(textoDe(fixture)).not.toContain('Não há motivo cadastrado para este parecer');
  });

  it('envia o parecer sem texto e emite o recibo', async () => {
    await montar();
    let resultado: typeof recibo | undefined;
    fixture.componentInstance.decidido.subscribe((valor) => (resultado = valor));
    await clicar(fixture, 'Deferir inscrição');
    const req = http.expectOne(rota);
    expect(req.request.body).toEqual({ resultado: 'DEFERIDA', motivoId: 'm', inscricaoIds: ['i'] });
    expect(req.request.headers.get('Idempotency-Key')).toBeTruthy();
    req.flush(recibo);
    await assentar(fixture);
    expect(resultado).toEqual(recibo);
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it('mostra as causas e marca o motivo recusado sem identificar a pessoa no aviso', async () => {
    await montar();
    await clicar(fixture, 'Deferir inscrição');
    recusar(http.expectOne(rota), 422, [
      'uniplus.selecao.parecer_da_inscricao.motivo_nao_aceito',
      'uniplus.selecao.parecer_da_inscricao.parecer_repetido',
    ]);
    await assentar(fixture);
    expect(fixture.nativeElement.querySelector('[aria-invalid="true"]')).toBeTruthy();
    const aviso = fixture.nativeElement.querySelector('sel-recusa-no-dialogo')
      .textContent as string;
    expect(aviso).toContain('O motivo escolhido');
    expect(aviso).toContain('A inscrição já tem este parecer');
    expect(aviso).not.toContain('Pessoa Exemplo');
    expect(aviso).not.toContain('123-ficticio');
    expect(aviso).not.toContain('texto fictício');
    expect(document.activeElement?.hasAttribute('data-recusa-geral')).toBe(true);
  });

  it('desabilita o envio enquanto aguarda e permite cancelar sem enviar', async () => {
    await montar();
    await clicar(fixture, 'Deferir inscrição');
    const req = http.expectOne(rota);
    const botao = fixture.nativeElement.querySelector(
      'button[aria-busy="true"]',
    ) as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    req.flush(recibo);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    await assentar(fixture);
    await clicar(fixture, 'Cancelar');
    http.expectNone(rota);
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it('repete o mesmo pedido e chave depois de resposta incerta', async () => {
    await montar();
    await clicar(fixture, 'Deferir inscrição');
    const primeira = http.expectOne(rota);
    recusar(primeira, 503);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Não sabemos se o parecer foi registrado');
    await clicar(fixture, 'Repetir envio');
    const segunda = http.expectOne(rota);
    expect(segunda.request.body).toEqual(primeira.request.body);
    expect(segunda.request.headers.get('Idempotency-Key')).toBe(
      primeira.request.headers.get('Idempotency-Key'),
    );
    segunda.flush(recibo);
  });
});
