import { HttpTestingController } from '@angular/common/http/testing';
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

describe('IndeferirDialogComponent', () => {
  let fixture: ComponentFixture<IndeferirDialogComponent>;
  let http: HttpTestingController;

  async function montar(vazio = false): Promise<void> {
    TestBed.configureTestingModule({
      providers: [...provedoresDosDialogos(), ATO_DA_HOMOLOGACAO, EnviosDaDecisao],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(IndeferirDialogComponent);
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
      .flush(
        vazio ? [] : [{ id: 'm', descricao: 'Desfavorável', sentido: { codigo: 'DESFAVORAVEL' } }],
      );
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
      await clicar(fixture, 'Indeferir inscrição');
      recusar(http.expectOne(rota), 409, [`uniplus.selecao.ato_da_banca.${codigo}`]);
      await assentar(fixture);
      expect(emitida).toBe(true);
    },
  );

  it('avisa e impede o envio quando não há motivo desfavorável', async () => {
    await montar(true);
    expect(textoDe(fixture)).toContain(
      'Não há motivo cadastrado para este parecer na homologação das inscrições. Peça o cadastro do motivo à unidade responsável e tente de novo.',
    );
    const botao = fixture.nativeElement.querySelector('button.btn--primary') as HTMLButtonElement;
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    botao.click();
    http.expectNone(rota);
  });

  it('não mostra o aviso quando há motivo desfavorável', async () => {
    await montar();
    expect(textoDe(fixture)).not.toContain('Não há motivo cadastrado para este parecer');
  });

  it('envia texto aparado, chave e emite recibo, apagando o texto', async () => {
    await montar();
    expect(fixture.nativeElement.querySelector('textarea')).toBeTruthy();
    await escrever(fixture, 'Texto complementar', ' texto fictício ');
    let resultado: typeof recibo | undefined;
    fixture.componentInstance.decidido.subscribe((valor) => (resultado = valor));
    await clicar(fixture, 'Indeferir inscrição');
    const req = http.expectOne(rota);
    expect(req.request.body).toEqual({
      resultado: 'INDEFERIDA',
      motivoId: 'm',
      inscricaoIds: ['i'],
      textoComplementar: 'texto fictício',
    });
    expect(req.request.headers.get('Idempotency-Key')).toBeTruthy();
    const botao = fixture.nativeElement.querySelector(
      'button[aria-busy="true"]',
    ) as HTMLButtonElement;
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    botao.click();
    http.expectNone(rota);
    req.flush(recibo);
    await assentar(fixture);
    expect(resultado).toEqual(recibo);
    expect(fixture.componentInstance.aberto()).toBe(false);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
    const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement | null;
    expect(textarea).toBeTruthy();
    expect(textarea?.value).toBe('');
  });

  it('omite texto em branco', async () => {
    await montar();
    await escrever(fixture, 'Texto complementar', '   ');
    await clicar(fixture, 'Indeferir inscrição');
    const req = http.expectOne(rota);
    expect(req.request.body).toEqual({
      resultado: 'INDEFERIDA',
      motivoId: 'm',
      inscricaoIds: ['i'],
    });
    req.flush(recibo);
  });

  it('mostra todas as causas e focaliza a primeira recusa sem dados pessoais', async () => {
    await montar();
    await escrever(fixture, 'Texto complementar', 'texto fictício');
    await clicar(fixture, 'Indeferir inscrição');
    recusar(http.expectOne(rota), 422, [
      'uniplus.selecao.parecer_da_inscricao.motivo_nao_aceito',
      'uniplus.selecao.parecer_da_inscricao.parecer_repetido',
      'uniplus.selecao.parecer_da_inscricao.texto_invalido',
    ]);
    await assentar(fixture);
    expect(fixture.nativeElement.querySelectorAll('[aria-invalid="true"]').length).toBe(2);
    const aviso = fixture.nativeElement.querySelector('ui-recusa-no-dialogo').textContent as string;
    expect(aviso).toContain('O motivo escolhido');
    expect(aviso).toContain('A inscrição já tem este parecer');
    expect(aviso).toContain('O texto complementar passou');
    for (const dado of ['Pessoa Exemplo', '123-ficticio', 'texto fictício'])
      expect(aviso).not.toContain(dado);
    expect(document.activeElement?.hasAttribute('data-recusa-geral')).toBe(true);
  });

  it('repete corpo e chave após resposta incerta', async () => {
    await montar();
    await escrever(fixture, 'Texto complementar', 'texto fictício');
    await clicar(fixture, 'Indeferir inscrição');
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
