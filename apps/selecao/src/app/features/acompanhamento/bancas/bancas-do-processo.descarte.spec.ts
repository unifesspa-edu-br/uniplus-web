import { provideRouter } from '@angular/router';
import { HttpHeaders } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiOk } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import {
  ComposicaoDasBancasApi,
  EstadoDaDesignacaoNaBancaCodigo,
} from '@uniplus/shared-data/selecao';
import { Subject } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { ConfirmarComposicaoDialogComponent } from './confirmar-composicao-dialog.component';
import { BancasDoProcessoComponent } from './bancas-do-processo.component';
import { EnviosDasBancas } from './envios-das-bancas';
import {
  composicao,
  designacao,
  processoComBancas,
  PRESIDENCIA,
  VICE,
  ROTA_DA_BANCA_DA_FASE,
  responderAnalises,
} from './bancas.testing';
import {
  assentar,
  clicar,
  escrever,
  EMISSOR,
  provedoresDosDialogos,
  recusar,
  textoDe,
  LOCAL_DA_FASE,
} from './dialogos.testing';
import { bancasDoProcessoDeTeste } from './bancas-cadastradas.testing';
import { enviar } from './bancas-do-processo.envio-incerto.testing';

it('não conclui o diálogo novo quando a resposta chega depois do descarte', async () => {
  const estado = signal('carregada');
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      ...provedoresDosDialogos(EMISSOR, [bancasDoProcessoDeTeste]),
      { provide: PermissoesService, useValue: { estado: () => estado(), temAlguma: () => true } },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(BancasDoProcessoComponent);
  fixture.componentRef.setInput('processo', processoComBancas());
  fixture.detectChanges();
  responderAnalises(http);
  await assentar(fixture);
  const dados = composicao([
    designacao({
      designacaoId: 'a',
      estado: { codigo: EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM, rotulo: 'Em montagem' },
      portaria: null,
    }),
  ]);
  await assentar(fixture);
  await clicar(fixture, 'Banca de homologação das inscrições');
  http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
  await assentar(fixture);
  await clicar(fixture, 'Confirmar composição');
  await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
  const dialogo = fixture.nativeElement.querySelector(
    'sel-confirmar-composicao-dialog',
  ) as HTMLElement;
  Array.from(dialogo.querySelectorAll('button'))
    .find((botao) => botao.textContent?.includes('Confirmar composição'))
    ?.click();
  const anterior = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes/confirmacao`);
  estado.set('carregando');
  await assentar(fixture);
  TestBed.inject(EnviosDasBancas).descartar();
  estado.set('carregada');
  responderAnalises(http);
  await assentar(fixture);
  await assentar(fixture);
  await clicar(fixture, 'Banca de homologação das inscrições');
  http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
  await assentar(fixture);
  await clicar(fixture, 'Confirmar composição');
  anterior.flush(null, { status: 204, statusText: 'No Content' });
  await assentar(fixture);
  expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
  expect(
    fixture.nativeElement.querySelector('sel-confirmar-composicao-dialog input'),
  ).not.toBeNull();
  http.verify();
});

it('repete o encerramento da substituição após revalidar o acesso', async () => {
  const estado = signal('carregada');
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      ...provedoresDosDialogos(EMISSOR, [bancasDoProcessoDeTeste]),
      { provide: PermissoesService, useValue: { estado: () => estado(), temAlguma: () => true } },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(BancasDoProcessoComponent);
  fixture.componentRef.setInput('processo', processoComBancas());
  fixture.detectChanges();
  responderAnalises(http);
  await assentar(fixture);
  const dados = composicao(
    [designacao({ designacaoId: 'a', ...PRESIDENCIA }), designacao({ designacaoId: 'b', ...VICE })],
    [
      {
        id: 's1',
        designacaoSubstituidaId: 'a',
        designacaoSubstitutaId: 'b',
        iniciadaEm: '2027-02-01T11:00:00Z',
        encerradaEm: '2027-03-01T11:00:00Z',
        registradaEm: '2027-01-20T11:00:00Z',
      },
    ],
  );
  const leitura = `${ROTA_DA_BANCA_DA_FASE}/composicao`;
  const rota = `${ROTA_DA_BANCA_DA_FASE}/substituicoes/s1/antecipacao-do-fim`;
  await assentar(fixture);
  await clicar(fixture, 'Banca de homologação das inscrições');
  http.expectOne(leitura).flush(dados);
  await assentar(fixture);
  await clicar(fixture, 'Encerrar antes do prazo');
  await clicar(fixture, 'Encerrar substituição');
  const primeiro = http.expectOne(rota);
  recusar(primeiro, 503);
  await assentar(fixture);
  http.expectOne(leitura).flush(dados);
  await assentar(fixture);
  estado.set('carregando');
  await assentar(fixture);
  estado.set('carregada');
  responderAnalises(http);
  await assentar(fixture);
  await assentar(fixture);
  await clicar(fixture, 'Banca de homologação das inscrições');
  http.expectOne(leitura).flush(dados);
  await assentar(fixture);
  await clicar(fixture, 'Encerrar antes do prazo');
  await clicar(fixture, 'Encerrar substituição');
  const repetido = http.expectOne(rota);
  expect(primeiro.request.headers.get('Idempotency-Key')).toBeTruthy();
  expect(repetido.request.headers.get('Idempotency-Key')).toBe(
    primeiro.request.headers.get('Idempotency-Key'),
  );
  expect(repetido.request.body).toBeNull();
  expect(repetido.request.body).toEqual(primeiro.request.body);
  recusar(repetido, 503);
  await assentar(fixture);
  http.expectOne(leitura).flush(dados);
  await assentar(fixture);
  http.verify();
});

it('ignora a resposta anterior ao trocar o processo com o diálogo montado', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      ...provedoresDosDialogos(EMISSOR, [bancasDoProcessoDeTeste]),
      {
        provide: PermissoesService,
        useValue: { estado: () => 'carregada', temAlguma: () => true },
      },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const api = TestBed.inject(ComposicaoDasBancasApi);
  const resposta = new Subject<
    Awaited<
      ReturnType<typeof api.confirmarComposicao> extends import('rxjs').Observable<infer T>
        ? T
        : never
    >
  >();
  const confirmar = vi.spyOn(api, 'confirmarComposicao').mockReturnValueOnce(resposta);
  const notificar = vi.spyOn(TestBed.inject(NotificationService), 'success');
  const fixture = TestBed.createComponent(BancasDoProcessoComponent);
  const processo = processoComBancas();
  const outro = { ...processo, id: 'outro-processo' };
  fixture.componentRef.setInput('processo', processo);
  fixture.detectChanges();
  responderAnalises(http);
  await assentar(fixture);
  const dados = composicao([
    designacao({
      designacaoId: 'a',
      estado: {
        codigo: EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM,
        rotulo: 'Em montagem',
      },
      portaria: null,
    }),
  ]);
  await assentar(fixture);
  await clicar(fixture, 'Banca de homologação das inscrições');
  http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
  await assentar(fixture);
  await clicar(fixture, 'Confirmar composição');
  await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
  let elemento = fixture.debugElement.query(By.directive(ConfirmarComposicaoDialogComponent));
  const dialogo = elemento.componentInstance as ConfirmarComposicaoDialogComponent;
  const atualizar = vi.fn();
  dialogo.atualizar.subscribe(atualizar);
  Array.from((elemento.nativeElement as HTMLElement).querySelectorAll('button'))
    .find((botao) => botao.textContent?.includes('Confirmar composição'))
    ?.click();
  await assentar(fixture);
  const chaveAnterior = confirmar.mock.calls[0][2]?.get(IDEMPOTENCY_KEY_TOKEN);
  fixture.componentRef.setInput('processo', outro);
  responderAnalises(http, outro.id);
  await assentar(fixture);
  // As bancas do outro processo são consultadas: a janela do anterior sai da tela com as dele.
  expect(fixture.debugElement.query(By.directive(ConfirmarComposicaoDialogComponent))).toBeNull();
  resposta.next(apiOk(undefined, 204, new HttpHeaders()));
  resposta.complete();
  await assentar(fixture);
  expect(notificar).not.toHaveBeenCalled();
  expect(atualizar).not.toHaveBeenCalled();
  expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
  await clicar(fixture, 'Banca de homologação das inscrições');
  const leituraDoOutro = `${ROTA_DA_BANCA_DA_FASE.replace(processo.id, outro.id)}/composicao`;
  http.expectOne(leituraDoOutro).flush(dados);
  await assentar(fixture);
  await clicar(fixture, 'Confirmar composição');
  elemento = fixture.debugElement.query(By.directive(ConfirmarComposicaoDialogComponent));
  await escrever(fixture, 'Número da portaria', 'Portaria 13/2027');
  enviar(fixture, 'sel-confirmar-composicao-dialog', 'Confirmar composição');
  const novo = http.expectOne(
    (pedido) =>
      pedido.url.includes('outro-processo') && pedido.url.endsWith('/designacoes/confirmacao'),
  );
  expect(chaveAnterior).toBeTruthy();
  expect(novo.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(chaveAnterior);
  recusar(novo, 503);
  await assentar(fixture);
  http
    .expectOne(
      (pedido) => pedido.url.includes('outro-processo') && pedido.url.endsWith('/composicao'),
    )
    .flush(dados);
  await assentar(fixture);
  fixture.componentRef.setInput('processo', processo);
  responderAnalises(http);
  await assentar(fixture);
  expect(TestBed.inject(EnviosDasBancas).daBanca(LOCAL_DA_FASE).confirmacao.retido()).toBeNull();
  http.verify();
});
