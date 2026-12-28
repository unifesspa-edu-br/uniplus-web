import { provideRouter } from '@angular/router';
import { HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { EstadoDaDesignacaoNaBancaCodigo } from '@uniplus/shared-data/selecao';
import { expect, it } from 'vitest';
import { BancasDoProcessoComponent } from './bancas-do-processo.component';
import { EnviosDasBancas } from './envios-das-bancas';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import {
  composicao,
  designacao,
  PROCESSO,
  processoComBancas,
  ROTA_DA_BANCA_DA_FASE,
  ROTA_DA_BANCA_DA_ETAPA,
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

it('recupera a confirmação após revalidar o acesso às bancas', async () => {
  const estado = signal('carregada');
  const concedidas: readonly string[] = [
    PERMISSAO.selecao.bancasConsultar,
    PERMISSAO.selecao.bancasDesignar,
  ];
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      ...provedoresDosDialogos(EMISSOR, [bancasDoProcessoDeTeste]),
      {
        provide: PermissoesService,
        useValue: {
          estado: () => estado(),
          temAlguma: (...codigos: string[]) =>
            codigos.some((codigo) => concedidas.includes(codigo)),
        },
      },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(BancasDoProcessoComponent);
  fixture.componentRef.setInput('processo', processoComBancas());
  fixture.detectChanges();
  responderAnalises(http);
  await assentar(fixture);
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
  const dialogo = fixture.nativeElement.querySelector(
    'sel-confirmar-composicao-dialog',
  ) as HTMLElement;
  Array.from(dialogo.querySelectorAll('button'))
    .find((botao) => botao.textContent?.includes('Confirmar composição'))
    ?.click();
  const primeiro = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes/confirmacao`);
  recusar(primeiro, 503);
  await assentar(fixture);
  http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
  await assentar(fixture);
  estado.set('carregando');
  await assentar(fixture);
  expect(fixture.nativeElement.querySelector('sel-banca-do-processo')).toBeNull();
  estado.set('carregada');
  responderAnalises(http);
  await assentar(fixture);
  await assentar(fixture);
  await clicar(fixture, 'Banca de homologação das inscrições');
  http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
  await assentar(fixture);
  await clicar(fixture, 'Confirmar composição');
  expect(textoDe(fixture)).toContain('Este é o envio anterior');
  await clicar(fixture, 'Repetir envio');
  const repetido = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes/confirmacao`);
  expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
  expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
    primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
  );
  expect(repetido.request.body).toEqual(primeiro.request.body);
  recusar(repetido, 503);
  await assentar(fixture);
  http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
  await assentar(fixture);
  fixture.componentRef.setInput('processo', { ...processoComBancas(), id: 'outro-processo' });
  responderAnalises(http, 'outro-processo');
  await assentar(fixture);
  await clicar(fixture, 'Banca de homologação das inscrições');
  const doOutro = ROTA_DA_BANCA_DA_FASE.replace(PROCESSO, 'outro-processo');
  http.expectOne(`${doOutro}/composicao`).flush(dados);
  await assentar(fixture);
  await clicar(fixture, 'Confirmar composição');
  expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
  fixture.componentRef.setInput('processo', processoComBancas());
  responderAnalises(http);
  await assentar(fixture);
  expect(TestBed.inject(EnviosDasBancas).daBanca(LOCAL_DA_FASE).confirmacao.retido()).toBeNull();
  http.verify();
});

it('isola as bancas e preserva envio ao renovar a sessão da mesma pessoa', async () => {
  const sessao = signal({ pessoa: 'primeira', token: 'original' });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      ...provedoresDosDialogos(EMISSOR, [bancasDoProcessoDeTeste]),
      {
        provide: CapacidadesNaBancaDoProcesso,
        useValue: {
          pessoaDaSessao: () => sessao().pessoa,
          capacidadesDe: () => ({ estado: 'lida', capacidades: {} }),
        },
      },
      {
        provide: PermissoesService,
        useValue: { estado: () => 'carregada', temAlguma: () => true },
      },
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
  const dialogo = fixture.nativeElement.querySelector(
    'sel-confirmar-composicao-dialog',
  ) as HTMLElement;
  Array.from(dialogo.querySelectorAll('button'))
    .find((b) => b.textContent?.includes('Confirmar composição'))
    ?.click();
  const primeiro = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes/confirmacao`);
  recusar(primeiro, 503);
  await assentar(fixture);
  http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
  await assentar(fixture);
  sessao.set({ pessoa: 'primeira', token: 'renovado' });
  await assentar(fixture);
  await assentar(fixture);
  await clicar(fixture, 'Banca de análise documental');
  http.expectOne(`${ROTA_DA_BANCA_DA_ETAPA}/composicao`).flush(dados);
  await assentar(fixture);
  const bancas = fixture.nativeElement.querySelectorAll(
    'sel-banca-do-processo',
  ) as NodeListOf<HTMLElement>;
  expect(bancas[0].textContent).toContain('Este é o envio anterior');
  Array.from(bancas[1].querySelectorAll('button'))
    .find((b) => b.textContent?.includes('Confirmar composição'))
    ?.click();
  await assentar(fixture);
  expect(bancas[1].textContent).not.toContain('Este é o envio anterior');
  const campo = bancas[1].querySelector(
    'sel-confirmar-composicao-dialog input',
  ) as HTMLInputElement;
  campo.value = 'Portaria 13/2027';
  campo.dispatchEvent(new Event('input'));
  await assentar(fixture);
  const segundoDialogo = bancas[1].querySelector('sel-confirmar-composicao-dialog') as HTMLElement;
  Array.from(segundoDialogo.querySelectorAll('button'))
    .find((b) => b.textContent?.includes('Confirmar composição'))
    ?.click();
  const segundo = http.expectOne(`${ROTA_DA_BANCA_DA_ETAPA}/designacoes/confirmacao`);
  expect(segundo.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
    primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
  );
  recusar(segundo, 503);
  await assentar(fixture);
  http.expectOne(`${ROTA_DA_BANCA_DA_ETAPA}/composicao`).flush(dados);
  await assentar(fixture);
  await clicar(fixture, 'Repetir envio');
  const repetido = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes/confirmacao`);
  expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
  expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
    primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
  );
  expect(repetido.request.body).toEqual(primeiro.request.body);
  recusar(repetido, 503);
  await assentar(fixture);
  http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
  await assentar(fixture);
  sessao.set({ pessoa: 'segunda', token: 'novo' });
  await assentar(fixture);
  expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
  http.verify();
});
