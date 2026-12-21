import { HttpHeaders } from '@angular/common/http';
import { signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk, ProblemI18nService, type ApiResult } from '@uniplus/shared-core/http';
import {
  NotasDoEnemApi,
  ProcessosSeletivosApi,
  PublicacaoDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { of, Subject } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { DecisaoDoCursoComponent } from './decisao-do-curso.component';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';
import { umConflito, umCurso } from './conflito-do-retorno.testing';
import type { EscopoDoEnem } from './escopo-do-enem';

const escopo = { processoId: 'processo', etapaId: 'etapa', edicao: '2025' };
const antiga = 'Justificativa antiga';
const enviada = 'Justificativa enviada';
const retornada = 'Justificativa retornada no registro';
const consultada = 'Justificativa consultada';
const decisao = {
  id: '1',
  numeroDaLinha: 12,
  decididoPorNome: 'Pessoa fictícia',
  decididoEm: '2026-01-01',
};
const conflito = umConflito({
  cursos: [umCurso({ decisaoVigente: { ...decisao, justificativa: antiga } })],
});
const cabecalhos = new HttpHeaders();
const consultar = vi.fn();
const registrar = vi.fn();
let notas: NotasDoEnemDoProcesso;
let fixture: ReturnType<typeof TestBed.createComponent<DecisaoDoCursoComponent>>;
let resposta: Subject<ApiResult<readonly (typeof conflito)[]>>;

function atualizar(): void {
  const leitura = notas.conflitosDaEdicao.leitura();
  if (leitura.estado !== 'lido') throw new Error('Consulta ausente');
  fixture.componentRef.setInput('conflito', leitura.dados[0]);
  fixture.componentRef.setInput('curso', leitura.dados[0].cursos[0]);
  fixture.detectChanges();
}

async function iniciar(): Promise<void> {
  const campo = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
  campo.value = enviada;
  campo.dispatchEvent(new Event('input'));
  fixture.nativeElement.querySelector('button').click();
  await Promise.resolve();
  fixture.detectChanges();
}

function texto(): string {
  return fixture.nativeElement.textContent as string;
}
function status(): HTMLElement {
  return fixture.nativeElement.querySelector('[role=status]') as HTMLElement;
}
async function concluir(): Promise<void> {
  for (let etapa = 0; etapa < 8; etapa++) await Promise.resolve();
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

function configurarDependencias(): void {
  TestBed.configureTestingModule({
    providers: [
      NotasDoEnemDoProcesso,
      {
        provide: NotasDoEnemApi,
        useValue: { listarConflitos: consultar, decidirConflito: registrar },
      },
      { provide: ProcessosSeletivosApi, useValue: {} },
      { provide: PublicacaoDoProcessoApi, useValue: {} },
      { provide: ProblemI18nService, useValue: { resolve: () => ({ title: 'Falha' }) } },
      {
        provide: CapacidadesNaBancaDoProcesso,
        useValue: {
          capacidadesDe: () => ({ estado: 'lida', capacidades: { consultarRetornoDoInep: true } }),
        },
      },
    ],
  });
}

async function prepararConsulta(): Promise<void> {
  notas = TestBed.inject(NotasDoEnemDoProcesso);
  notas.processoId.set(escopo.processoId);
  (notas as unknown as { escopoLido: WritableSignal<EscopoDoEnem> }).escopoLido.set({
    situacao: 'pronto',
    etapa: { id: 'etapa', nome: 'Etapa' },
    edicoes: ['2025'],
  });
  await notas.conflitosDaEdicao.escolher('2025');
  Object.defineProperty(notas, 'escolhidoDeRetorno', { value: signal(escopo) });
  consultar.mockReturnValue(resposta);
}

beforeEach(async () => {
  resposta = new Subject();
  consultar.mockReset().mockReturnValue(of(apiOk([conflito], 200, cabecalhos)));
  registrar
    .mockReset()
    .mockReturnValue(of(apiOk({ ...decisao, justificativa: retornada }, 200, cabecalhos)));
  configurarDependencias();
  await prepararConsulta();
  fixture = TestBed.createComponent(DecisaoDoCursoComponent);
  fixture.componentRef.setInput('escopo', escopo);
  fixture.componentRef.setInput('prefixoDoId', 'teste');
  fixture.componentRef.setInput('podeResolver', true);
  atualizar();
  document.body.append(fixture.nativeElement);
});

afterEach(() => {
  fixture.nativeElement.remove();
  vi.restoreAllMocks();
});

it('oculta a decisão antiga durante a consulta', async () => {
  await iniciar();
  expect(texto()).not.toContain('Decisão vigente');
  expect(texto()).not.toContain(antiga);
  expect(status().textContent).toContain(
    'Decisão registrada: linha 12. A tela ainda não mostra a consulta atualizada.',
  );
});

function verificarObjetos(anterior: ReturnType<typeof notas.conflitosDaEdicao.leitura>): void {
  const leitura = notas.conflitosDaEdicao.leitura();
  if (anterior.estado !== 'lido' || leitura.estado !== 'lido') throw new Error('Consulta ausente');
  expect(leitura.dados).toBe(anterior.dados);
  expect(leitura.dados[0]).toBe(anterior.dados[0]);
}

async function consultarNovamente(): Promise<void> {
  const novo = umConflito({
    cursos: [umCurso({ decisaoVigente: { ...decisao, justificativa: consultada } })],
  });
  consultar.mockReturnValue(of(apiOk([novo], 200, cabecalhos)));
  await notas.conflitosDaEdicao.ler();
  atualizar();
}

it('preserva os objetos na falha e mostra a justificativa da nova consulta', async () => {
  const anterior = notas.conflitosDaEdicao.leitura();
  await iniciar();
  resposta.next(
    apiFailure({ type: '', title: '', status: 503, code: '', traceId: '' }, 503, cabecalhos),
  );
  await concluir();
  verificarObjetos(anterior);
  expect(texto()).not.toContain(antiga);
  expect(document.activeElement).toBe(status());
  await consultarNovamente();
  expect(texto()).toContain(consultada);
  expect(texto()).not.toContain(retornada);
  expect(texto()).not.toContain(enviada);
});

it('encerra a pendência quando a consulta traz outra decisão', async () => {
  await iniciar();
  const novo = umConflito({
    cursos: [umCurso({ decisaoVigente: { ...decisao, numeroDaLinha: 13 } })],
  });
  resposta.next(apiOk([novo], 200, cabecalhos));
  await concluir();
  atualizar();
  expect(texto()).toContain('Decisão vigente: linha 13');
  expect(texto()).not.toContain('A tela ainda não mostra a consulta atualizada.');
});

it('foca o status quando a consulta não traz decisão nem linha concorrente', async () => {
  await iniciar();
  const novo = umConflito({ cursos: [umCurso({ decisaoVigente: null, valoresDasLinhas: [] })] });
  resposta.next(apiOk([novo], 200, cabecalhos));
  await Promise.resolve();
  atualizar();
  await concluir();
  expect(status().textContent).toContain('Decisão registrada: linha 12.');
  expect(document.activeElement).toBe(status());
});

it('ignora a resposta quando o escopo mudou', async () => {
  const post = new Subject<ReturnType<typeof apiOk<typeof decisao>>>();
  registrar.mockReturnValue(post);
  await iniciar();
  (notas.escolhidoDeRetorno as WritableSignal<typeof escopo>).set({ ...escopo, edicao: '2024' });
  post.next(apiOk(decisao, 200, cabecalhos));
  await concluir();
  expect(fixture.nativeElement.querySelector('[role=status]')).toBeNull();
});

it('não expõe a justificativa no console, título, endereço ou status', async () => {
  const metodos = (['log', 'warn', 'error', 'info', 'debug'] as const).map((metodo) =>
    vi.spyOn(console, metodo),
  );
  await iniciar();
  for (const metodo of metodos) expect(JSON.stringify(metodo.mock.calls)).not.toContain(enviada);
  expect(document.title).not.toContain(enviada);
  expect(decodeURIComponent(location.href)).not.toContain(enviada);
  verificarTextosProtegidos([status().textContent ?? '']);
});

function verificarPendencia(): void {
  fixture.detectChanges();
  expect(texto()).not.toContain(antiga);
  expect(status().textContent).toContain('A tela ainda não mostra a consulta atualizada.');
}

async function responderConsultaAnterior(): Promise<void> {
  const anterior = new Subject<ApiResult<readonly (typeof conflito)[]>>();
  consultar.mockReturnValueOnce(anterior);
  const leitura = notas.conflitosDaEdicao.ler();
  const post = new Subject<ReturnType<typeof apiOk<typeof decisao>>>();
  registrar.mockReturnValue(post);
  await iniciar();
  post.next(apiOk(decisao, 200, cabecalhos));
  await Promise.resolve();
  await Promise.resolve();
  anterior.next(apiOk([conflito], 200, cabecalhos));
  await leitura;
  verificarPendencia();
}

it('aguarda a última consulta depois do aceite', async () => {
  const anterior = notas.conflitosDaEdicao.leitura();
  await responderConsultaAnterior();
  verificarObjetos(anterior);
  const ultima = new Subject<ApiResult<readonly (typeof conflito)[]>>();
  consultar.mockReturnValueOnce(ultima);
  const leitura = notas.conflitosDaEdicao.ler();
  resposta.next(apiOk([conflito], 200, cabecalhos));
  await concluir();
  verificarObjetos(anterior);
  verificarPendencia();
  const novo = umConflito({
    cursos: [umCurso({ decisaoVigente: { ...decisao, justificativa: consultada } })],
  });
  ultima.next(apiOk([novo], 200, cabecalhos));
  await leitura;
  atualizar();
  expect(texto()).toContain(consultada);
  expect(texto()).not.toContain('A tela ainda não mostra a consulta atualizada.');
});

function verificarTextosProtegidos(valores: readonly string[]): void {
  for (const valor of valores) {
    expect(valor).not.toContain(antiga);
    expect(valor).not.toContain(enviada);
  }
}

it('protege as justificativas na recusa e na falha da consulta', async () => {
  const metodos = (['log', 'warn', 'error', 'info', 'debug'] as const).map((metodo) =>
    vi.spyOn(console, metodo),
  );
  registrar.mockReturnValue(
    of(
      apiFailure(
        {
          type: '',
          title: 'Serviço indisponível',
          detail: 'Tente novamente mais tarde.',
          status: 503,
          code: '',
          traceId: '',
        },
        503,
        cabecalhos,
      ),
    ),
  );
  await iniciar();
  resposta.next(
    apiFailure(
      {
        type: '',
        title: 'Serviço indisponível',
        detail: 'Tente novamente mais tarde.',
        status: 503,
        code: 'servico_indisponivel',
        traceId: '',
      },
      503,
      cabecalhos,
    ),
  );
  await concluir();
  const leitura = notas.conflitosDaEdicao.leitura();
  if (leitura.estado !== 'lido' || !('falhaDaReleitura' in leitura))
    throw new Error('Falha ausente');
  const alerta = fixture.nativeElement.querySelector('sel-alerta-de-recusa') as HTMLElement;
  expect(alerta).not.toBeNull();
  verificarTextosProtegidos([
    alerta.textContent ?? '',
    leitura.falhaDaReleitura,
    fixture.nativeElement.querySelector('[role=status]')?.textContent ?? '',
    JSON.stringify(metodos.map((metodo) => metodo.mock.calls)),
    document.title,
    decodeURIComponent(location.href),
  ]);
});
