import { HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import {
  NotasDoEnemApi,
  TipoDeOcorrenciaDoLoteCodigo,
  type ConflitoDoRetornoDoInepDto,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import type { Leitura } from '../leitura';
import { umConflito, umCurso } from './conflito-do-retorno.testing';
import { HistoricoDeImportacoesComponent } from './historico-de-importacoes.component';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';
import { PedidosComChave } from './pedidos-com-chave';

const escopo = { processoId: 'processo', etapaId: 'etapa', edicao: '2025' };
const vigente = {
  id: '1',
  numeroDaLinha: 12,
  decididoPorNome: 'Pessoa de Teste',
  decididoEm: '2027-01-01T12:00:00',
};
const conflito = umConflito();
const lote = {
  arquivoHash: 'abcdef123456',
  leiauteVersao: 'v1',
  id: conflito.loteId,
  importadoEm: '2027-01-01T12:00:00',
  importadoPorNome: null,
  totalDeInscritosAtualizados: 0,
  totalDeInscritosAusentes: 0,
  totalDeLinhasSemInscrito: 0,
  totalDeInscritosEmConflito: 1,
  ausentes: null,
  ocorrencias: [
    {
      tipo: { codigo: TipoDeOcorrenciaDoLoteCodigo.CONFLITO, rotulo: 'Conflito' },
      inscricaoId: conflito.candidato.inscricaoId,
      numeroDeInscricao: conflito.candidato.numeroDeInscricao,
      numerosDasLinhas: [12],
      nomeDoCandidato: null,
      cpfMascarado: null,
      sexo: null,
      ofertas: null,
    },
  ],
};
const sucesso = <T>(dados: T) => apiOk(dados, 200, new HttpHeaders());

function criarNotas() {
  const capacidades = signal({
    ...SEM_CAPACIDADES,
    consultarRetornoDoInep: true,
    resolverConflitoDoInep: true,
  });
  const leitura = signal<
    | Leitura<readonly ConflitoDoRetornoDoInepDto[]>
    | { estado: 'lido'; dados: readonly ConflitoDoRetornoDoInepDto[]; falhaDaReleitura: string }
  >({
    estado: 'lido',
    dados: [conflito],
  });
  const relendo = signal(false);
  const ler = vi.fn(async () => {
    leitura.set({
      estado: 'lido',
      dados: [
        umConflito({
          situacao: { vigente: true, pendente: false, editavel: true },
          cursos: [umCurso({ decisaoVigente: vigente })],
        }),
      ],
    });
  });
  return {
    capacidades,
    conflitosDaEdicao: { leitura, relendo, ler },
    escolhidoDeRetorno: () => escopo,
    edicaoDeRetorno: () => '2025',
    lotes: () => ({ estado: 'lido', dados: [lote] }),
    relendoLotes: signal(false),
    pedidosDeDecisao: new PedidosComChave(),
  };
}

function preparar() {
  const notas = criarNotas();
  const api = {
    obterLote: vi.fn(() => of(sucesso(lote))),
    decidirConflito: vi.fn(() => of(sucesso(vigente))),
  };
  TestBed.configureTestingModule({
    imports: [HistoricoDeImportacoesComponent],
    providers: [
      { provide: NotasDoEnemDoProcesso, useValue: notas },
      { provide: NotasDoEnemApi, useValue: api },
    ],
  });
  const fixture = TestBed.createComponent(HistoricoDeImportacoesComponent);
  fixture.detectChanges();
  document.body.append(fixture.nativeElement);
  return {
    fixture,
    raiz: fixture.nativeElement as HTMLElement,
    capacidades: notas.capacidades,
    leitura: notas.conflitosDaEdicao.leitura,
    relendo: notas.conflitosDaEdicao.relendo,
    ler: notas.conflitosDaEdicao.ler,
    api,
  };
}
async function abrir(tela: ReturnType<typeof preparar>) {
  tela.raiz.querySelector<HTMLButtonElement>('button[data-importacao]')?.click();
  await tela.fixture.whenStable();
  tela.fixture.detectChanges();
}
function comparar(tela: ReturnType<typeof preparar>) {
  tela.raiz.querySelector<HTMLButtonElement>('sel-lote-de-notas tbody button')?.click();
  tela.fixture.detectChanges();
}
function limpar(tela: ReturnType<typeof preparar>) {
  tela.fixture.destroy();
  tela.raiz.remove();
}
describe('conflitos no histórico', () => {
  it('identifica a contagem no cabeçalho e nos cartões', () => {
    const tela = preparar();
    const rotulo = 'Faltaram à prova de alguma área';
    expect(
      [...tela.raiz.querySelectorAll('th')].some((th) => th.textContent?.trim() === rotulo),
    ).toBe(true);
    expect(tela.raiz.querySelector(`td[data-label="${rotulo}"]`)?.textContent?.trim()).toBe('0');
    limpar(tela);
  });
  it('passa os conflitos e o escopo e respeita a capacidade de decisão', async () => {
    const tela = preparar();
    await abrir(tela);
    expect(tela.raiz.textContent).toContain('Pendente de decisão');
    comparar(tela);
    expect(tela.raiz.querySelector('textarea')).not.toBeNull();
    tela.capacidades.update((valor) => ({ ...valor, resolverConflitoDoInep: false }));
    tela.fixture.detectChanges();
    expect(tela.raiz.querySelector('textarea')).toBeNull();
    limpar(tela);
  });
  it('não mostra conflitos sem capacidade de consulta', async () => {
    const tela = preparar();
    tela.capacidades.update((valor) => ({ ...valor, consultarRetornoDoInep: false }));
    await abrir(tela);
    expect(tela.raiz.textContent).not.toContain('Pendente de decisão');
    expect(tela.ler).not.toHaveBeenCalled();
    limpar(tela);
  });
  it('mantém a falha durante a tentativa e permite reler', async () => {
    const tela = preparar();
    tela.leitura.set({ estado: 'falha', mensagem: 'Erro de teste' });
    await abrir(tela);
    expect(tela.raiz.querySelector('[role=alert]')?.textContent).toContain('Erro de teste');
    tela.relendo.set(true);
    tela.fixture.detectChanges();
    expect(tela.raiz.querySelector('[role=alert]')).not.toBeNull();
    tela.relendo.set(false);
    tela.fixture.detectChanges();
    [...tela.raiz.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Tentar de novo'))
      ?.click();
    expect(tela.ler).toHaveBeenCalledOnce();
    limpar(tela);
  });
  it('preserva o rascunho e permite recuperar uma releitura que falhou', async () => {
    const tela = preparar();
    await abrir(tela);
    comparar(tela);
    const escolha = tela.raiz.querySelector<HTMLInputElement>('input[type=radio]');
    escolha?.click();
    const campo = tela.raiz.querySelector('textarea') as HTMLTextAreaElement;
    campo.value = 'Justificativa preservada';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    tela.leitura.set({ estado: 'lido', dados: [conflito], falhaDaReleitura: 'Erro de releitura' });
    tela.fixture.detectChanges();
    expect(tela.raiz.querySelector('textarea')?.value).toBe('Justificativa preservada');
    expect(tela.raiz.querySelector<HTMLInputElement>('input[type=radio]')?.checked).toBe(true);
    expect(tela.raiz.textContent).toContain('Erro de releitura');
    [...tela.raiz.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Tentar de novo'))
      ?.click();
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    expect(tela.ler).toHaveBeenCalledOnce();
    expect(tela.raiz.textContent).not.toContain('Erro de releitura');
    limpar(tela);
  });
  it('atualiza o detalhe e foca a decisão vigente após registrar', async () => {
    const tela = preparar();
    await abrir(tela);
    comparar(tela);
    const campo = tela.raiz.querySelector<HTMLTextAreaElement>('textarea');
    if (!campo) throw new Error('Justificativa ausente');
    campo.value = 'Justificativa de teste';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    tela.raiz.querySelector<HTMLButtonElement>('sel-decisao-do-curso button')?.click();
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    await tela.fixture.whenStable();
    const texto = 'Justificativa de teste';
    expect(JSON.stringify(localStorage)).not.toContain(texto);
    expect(JSON.stringify(sessionStorage)).not.toContain(texto);
    expect(
      [...document.querySelectorAll('[href], [id]')].every(
        (el) => !el.getAttribute('href')?.includes(texto) && !el.id.includes(texto),
      ),
    ).toBe(true);
    expect(tela.api.decidirConflito).toHaveBeenCalledOnce();
    expect(tela.ler).toHaveBeenCalledOnce();
    expect(tela.raiz.textContent).toContain('Decidido');
    expect(document.activeElement?.textContent).toContain('Decisão vigente');
    limpar(tela);
  });
});

it('troca a decisão vigente após a releitura', async () => {
  const tela = preparar();
  const valoresDasLinhas = [
    { numeroDaLinha: 12, valorNaPrecisao: 500, eliminada: false },
    { numeroDaLinha: 13, valorNaPrecisao: 600, eliminada: false },
  ];
  const comDecisao = (numeroDaLinha: number) =>
    umConflito({
      cursos: [umCurso({ valoresDasLinhas, decisaoVigente: { ...vigente, numeroDaLinha } })],
    });
  tela.leitura.set({ estado: 'lido', dados: [comDecisao(12)] });
  tela.ler.mockImplementation(async () => {
    tela.leitura.set({ estado: 'lido', dados: [comDecisao(13)] });
  });
  await abrir(tela);
  comparar(tela);
  const radios = tela.raiz.querySelectorAll<HTMLInputElement>('input[type=radio]');
  radios[1].click();
  const campo = tela.raiz.querySelector('textarea') as HTMLTextAreaElement;
  campo.value = 'Nova justificativa';
  campo.dispatchEvent(new Event('input', { bubbles: true }));
  tela.raiz.querySelector<HTMLButtonElement>('sel-decisao-do-curso button')?.click();
  await tela.fixture.whenStable();
  tela.fixture.detectChanges();
  expect(tela.api.decidirConflito).toHaveBeenCalledOnce();
  expect(tela.ler).toHaveBeenCalledOnce();
  expect(tela.raiz.textContent).toContain('Decisão vigente: linha 13');
  expect(tela.raiz.textContent).toContain('Trocar a decisão para a linha 13');
  limpar(tela);
});
