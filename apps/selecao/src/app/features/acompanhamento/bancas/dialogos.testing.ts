import { provideHttpClient, withInterceptors, type HttpInterceptorFn } from '@angular/common/http';
import { provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { HttpTestingController } from '@angular/common/http/testing';
import { signal, type EnvironmentProviders, type Provider } from '@angular/core';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import {
  AceitesPendentes,
  PermissoesService,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  type ComposicaoDaBancaDto,
  type LocalDaBanca,
} from '@uniplus/shared-data/selecao';

import { EnviosDasBancas } from './envios-das-bancas';
import { CAPACIDADES_DO_TESTE } from '../../../acesso/capacidades-na-banca.testing';
import { BancaDoProcessoComponent } from './banca-do-processo.component';
import { BANCA_DA_FASE, FASE, PROCESSO, ROTA_DA_BANCA_DA_FASE } from './bancas.testing';

export const EMISSOR = 'http://localhost:8080/realms/unifesspa';

/** CPF fictício válido da persona do portal; nenhuma pessoa real. */
export const CPF_FICTICIO = '52998224725';
export const CPF_FICTICIO_COM_MASCARA = '529.982.247-25';

/** A conta que a consulta de conta devolve para o CPF fictício. */
export const CONTA_ENCONTRADA = {
  contaId: '6f1c2a7e-0000-4000-8000-000000000001',
  nomeParaExibicao: 'Fernanda Teste',
  cpf: CPF_FICTICIO,
};

export const LOCAL_DA_FASE: LocalDaBanca = {
  processoId: PROCESSO,
  faseId: FASE,
  etapaId: null,
  bancaId: BANCA_DA_FASE,
};

/** Nestes testes ninguém aceita termo: o pedido não abre nada e nenhum aceite é registrado. */
const SEM_ACEITE_DE_TERMO = { solicitar: () => undefined, aceitesRegistrados: signal(0) };

/** O que os diálogos da composição precisam do ambiente: a API simulada e a conta de quem designa. */
export function provedoresDosDialogos(
  emissor: string | null = EMISSOR,
  interceptores: readonly HttpInterceptorFn[] = [],
): (Provider | EnvironmentProviders)[] {
  return [
    EnviosDasBancas,
    CAPACIDADES_DO_TESTE,
    provideHttpClient(withInterceptors([apiResultInterceptor, ...interceptores])),
    provideHttpClientTesting(),
    { provide: SELECAO_BASE_PATH, useValue: '' },
    { provide: PUBLICACOES_BASE_PATH, useValue: '' },
    { provide: AceitesPendentes, useValue: SEM_ACEITE_DE_TERMO },
    { provide: UserContextService, useValue: { user: () => ({ emissor: emissor ?? undefined }) } },
  ];
}

export function textoDe(fixture: ComponentFixture<unknown>): string {
  return (fixture.nativeElement as HTMLElement).textContent ?? '';
}

export async function assentar(fixture: ComponentFixture<unknown>): Promise<void> {
  await fixture.whenStable();
  await new Promise((resolver) => setTimeout(resolver, 0));
  fixture.detectChanges();
}

function campoDoRotulo<T extends HTMLElement>(fixture: ComponentFixture<unknown>, rotulo: string) {
  const raiz = fixture.nativeElement as HTMLElement;
  const etiqueta = Array.from(raiz.querySelectorAll('label')).find((item) =>
    item.textContent?.trim().startsWith(rotulo),
  );
  const campo = etiqueta?.control ?? etiqueta?.querySelector('input,select');
  if (!campo) throw new Error(`Campo «${rotulo}» não encontrado`);
  return campo as T;
}

export async function escrever(
  fixture: ComponentFixture<unknown>,
  rotulo: string,
  valor: string,
): Promise<void> {
  const campo = campoDoRotulo<HTMLInputElement>(fixture, rotulo);
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
  await assentar(fixture);
}

export async function escolher(
  fixture: ComponentFixture<unknown>,
  rotulo: string,
  valor: string,
): Promise<void> {
  const campo = campoDoRotulo<HTMLSelectElement>(fixture, rotulo);
  campo.value = valor;
  campo.dispatchEvent(new Event('change'));
  await assentar(fixture);
}

export function botaoComTexto(
  fixture: ComponentFixture<unknown>,
  texto: string,
): HTMLButtonElement {
  const botao = Array.from(
    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
  ).find((item) => item.textContent?.trim().startsWith(texto));
  if (!botao) throw new Error(`Botão «${texto}» não encontrado`);
  return botao;
}

export async function clicar(fixture: ComponentFixture<unknown>, texto: string): Promise<void> {
  botaoComTexto(fixture, texto).click();
  await assentar(fixture);
}

function errosDaRecusa(
  codigos: readonly (string | { codigo: string; mensagem: string })[],
  field?: string,
) {
  return codigos.map((item) =>
    typeof item === 'string'
      ? { code: item, field, message: 'Mensagem da API' }
      : { code: item.codigo, field, message: item.mensagem },
  );
}

function corpoDaRecusa(
  status: number,
  codigos: readonly (string | { codigo: string; mensagem: string })[],
  field?: string,
) {
  const errors = errosDaRecusa(codigos, field);
  return {
    type: 'about:blank',
    title: 'Recusa',
    status,
    code: errors[0]?.code ?? 'uniplus.erro',
    traceId: '',
    errors,
  };
}

/** Responde a chamada com a recusa no formato da API, uma causa para cada código. */
export function recusar(
  req: TestRequest,
  status: number,
  codigos: readonly (string | { codigo: string; mensagem: string })[] = [],
  { campo, ...cabecalhos }: Readonly<Record<string, string>> & { readonly campo?: string } = {},
): void {
  const headers = { 'content-type': 'application/problem+json', ...cabecalhos };
  req.flush(corpoDaRecusa(status, codigos, campo), { status, statusText: 'Recusa', headers });
}

/** Os provedores de uma banca na tela, com as permissões que a conta tem agora. */
export function provedoresDaBanca(
  concedidas: () => readonly string[],
  interceptores: readonly HttpInterceptorFn[] = [],
): (Provider | EnvironmentProviders)[] {
  return [
    ...provedoresDosDialogos(EMISSOR, interceptores),
    {
      provide: PermissoesService,
      useValue: {
        temAlguma: (...codigos: string[]) => codigos.some((c) => concedidas().includes(c)),
      },
    },
  ];
}

async function bancaNaTelaComAComposicaoAberta(): Promise<
  ComponentFixture<BancaDoProcessoComponent>
> {
  const fixture = TestBed.createComponent(BancaDoProcessoComponent);
  fixture.componentRef.setInput('banca', { nome: 'Banca A', recorte: [], local: LOCAL_DA_FASE });
  fixture.componentRef.setInput('idBase', 'banca-a');
  fixture.componentRef.setInput('analiseId', 'a1');
  fixture.detectChanges();
  await clicar(fixture, 'Banca A');
  return fixture;
}

/** Monta a banca na tela, abre a composição e responde a leitura com a composição dada. */
export async function abrirBanca(
  http: HttpTestingController,
  composicaoLida: ComposicaoDaBancaDto | { title: string; status: number },
  status = 200,
): Promise<ComponentFixture<BancaDoProcessoComponent>> {
  const fixture = await bancaNaTelaComAComposicaoAberta();
  http
    .expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`)
    .flush(composicaoLida, { status, statusText: String(status) });
  await assentar(fixture);
  return fixture;
}
