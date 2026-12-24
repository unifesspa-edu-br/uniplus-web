import { provideHttpClient, withInterceptors } from '@angular/common/http';
import type { TestRequest } from '@angular/common/http/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import axe from 'axe-core';
import { vi } from 'vitest';
import { AceitesPendentes, AuthService } from '@uniplus/shared-auth/bootstrap';
import { authErrorInterceptor } from '@uniplus/shared-auth/interceptors';

import { ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import {
  CONTA_ENCONTRADA,
  CPF_FICTICIO,
  EMISSOR,
  LOCAL_DA_FASE,
  assentar,
  clicar,
  escolher,
  escrever,
  provedoresDosDialogos,
  recusar,
} from './dialogos.testing';
import { IncluirIntegranteDialogComponent } from './incluir-integrante-dialog.component';

export const ROTA_DA_CONSULTA = `${ROTA_DA_BANCA_DA_FASE}/consulta-de-conta`;
export const CPF_DIGITADO = 'CPF da pessoa';

export type DialogoDeInclusao = ComponentFixture<IncluirIntegranteDialogComponent>;

export interface DialogoAberto {
  readonly fixture: DialogoDeInclusao;
  readonly http: HttpTestingController;
  /** O pedido de aceite do termo que o diálogo faz quando a consulta é recusada por aceite pendente. */
  readonly pedirAceite: ReturnType<typeof vi.fn>;
}

function configurarAmbiente(emissor: string | null, pedirAceite: DialogoAberto['pedirAceite']) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([authErrorInterceptor])),
      ...provedoresDosDialogos(emissor),
      { provide: AuthService, useValue: {} },
      { provide: AceitesPendentes, useValue: { solicitar: pedirAceite } },
    ],
  });
}

/** Abre o diálogo de inclusão na banca da fase, com a conta de quem designa dada. */
export async function abrirDialogoDeInclusao(
  emissor: string | null = EMISSOR,
): Promise<DialogoAberto> {
  const pedirAceite = vi.fn();
  configurarAmbiente(emissor, pedirAceite);
  const fixture = TestBed.createComponent(IncluirIntegranteDialogComponent);
  fixture.componentRef.setInput('local', LOCAL_DA_FASE);
  fixture.componentInstance.aberto.set(true);
  fixture.detectChanges();
  await assentar(fixture);
  return { fixture, http: TestBed.inject(HttpTestingController), pedirAceite };
}

export function campoDoCpf(fixture: DialogoDeInclusao): HTMLInputElement {
  return (fixture.nativeElement as HTMLElement).querySelector(
    'ui-cpf-input input',
  ) as HTMLInputElement;
}

export async function pedirConsulta(fixture: DialogoDeInclusao, cpf = CPF_FICTICIO): Promise<void> {
  await escrever(fixture, CPF_DIGITADO, cpf);
  await clicar(fixture, 'Consultar conta');
}

export async function consultarComSucesso(
  fixture: DialogoDeInclusao,
  http: HttpTestingController,
): Promise<void> {
  await pedirConsulta(fixture);
  http.expectOne(ROTA_DA_CONSULTA).flush(CONTA_ENCONTRADA);
  await assentar(fixture);
}

/** Consulta a conta e preenche o resto do formulário de inclusão. */
export async function preencherInclusao(
  fixture: DialogoDeInclusao,
  http: HttpTestingController,
): Promise<void> {
  await consultarComSucesso(fixture, http);
  await escolher(fixture, 'Titularidade', 'TITULAR');
  await escolher(fixture, 'Função na banca', 'PRESIDENCIA');
  await escrever(fixture, 'Início da vigência', '2027-01-10T08:00');
}

/** Consulta o CPF e responde a consulta com a recusa da API; `cabecalhos` são os da resposta. */
export async function consultarComRecusa(
  { fixture, http }: Pick<DialogoAberto, 'fixture' | 'http'>,
  status: number,
  codigos: readonly string[],
  cabecalhos: Readonly<Record<string, string>> = {},
): Promise<TestRequest> {
  await pedirConsulta(fixture);
  const req = http.expectOne(ROTA_DA_CONSULTA);
  recusar(req, status, codigos, cabecalhos);
  await assentar(fixture);
  return req;
}

export function botaoDeConsultar(fixture: DialogoDeInclusao): HTMLButtonElement | undefined {
  return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find(
    (item) => item.textContent?.includes('Consultar conta'),
  );
}

export function botaoDeIncluir(fixture: DialogoDeInclusao): HTMLButtonElement | undefined {
  return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find(
    (item) => item.textContent?.includes('Incluir pessoa'),
  );
}

/** Espia o console durante a consulta; quem chama confere depois com `semCpfNoNavegador`. */
export function espiarOConsole(): ReturnType<typeof vi.spyOn>[] {
  return [vi.spyOn(console, 'log'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'error')];
}

/** O CPF não está em armazenamento do navegador nem no que foi escrito no console. */
export function cpfForaDoNavegador(espioes: ReturnType<typeof vi.spyOn>[]): boolean {
  const guardado = [localStorage, sessionStorage].map((area) => JSON.stringify({ ...area }));
  const escrito = espioes.map((espiao) => JSON.stringify(espiao.mock.calls));
  return ![...guardado, ...escrito].some((texto) => texto.includes(CPF_FICTICIO));
}

export async function violacoesDeAcessibilidade(
  fixture: ComponentFixture<unknown>,
): Promise<unknown[]> {
  const resultado = await axe.run(fixture.nativeElement as HTMLElement, {
    rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
  });
  return resultado.violations;
}

/** A recusa como o contrato a descreve: o problema e, se houver, as causas por campo. */
export interface ProblemaDoContrato {
  readonly status: number;
  readonly code: string;
  readonly title: string;
  readonly detail: string;
  readonly errors?: readonly { field: string; code: string; message: string }[];
}

/** Consulta o CPF e responde a consulta com o problema no formato do contrato. */
export async function consultarComProblema(
  { fixture, http }: Pick<DialogoAberto, 'fixture' | 'http'>,
  problema: ProblemaDoContrato,
): Promise<void> {
  await pedirConsulta(fixture);
  http.expectOne(ROTA_DA_CONSULTA).flush(
    { type: 'about:blank', traceId: '', ...problema },
    {
      status: problema.status,
      statusText: 'Recusa',
      headers: { 'content-type': 'application/problem+json' },
    },
  );
  await assentar(fixture);
}
