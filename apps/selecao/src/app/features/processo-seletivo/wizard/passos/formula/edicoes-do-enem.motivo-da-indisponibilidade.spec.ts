import axe from 'axe-core';
import { conferirIds, pararEdicao } from './motivo-da-indisponibilidade.testing';
import { HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ProblemI18nService } from '@uniplus/shared-core/http';
import { NotasDoEnemApi } from '@uniplus/shared-data/selecao';
import { of, Subject } from 'rxjs';
import { beforeEach, expect, it, vi } from 'vitest';
import { leiaute } from '../../../notas-do-enem/notas-do-enem.testing';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { TEXTO_DA_ACAO_EM_ANDAMENTO } from '../../shared/motivo-da-indisponibilidade/texto-da-acao-em-andamento';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { GravacaoDasEdicoes } from '../classificacao/gravacao-das-edicoes.service';
import { MOSTRAR_RECUSA_DO_PASSO } from '../../shared/recusas/mostrar-recusa-do-passo';
import { EdicoesDoEnemComponent } from './edicoes-do-enem.component';

let fixture: ComponentFixture<EdicoesDoEnemComponent>;
let store: ProcessoSeletivoStore;
let gravacao: GravacaoDasEdicoes;

const elemento = (seletor: string): HTMLElement =>
  (fixture.nativeElement as HTMLElement).querySelector(seletor) as HTMLElement;
const botoes = (): HTMLButtonElement[] => [
  ...['Acrescentar edição', 'Gravar edições do ENEM'].map(
    (texto) =>
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find(
        (botao) =>
          !botao.closest('ui-dialog') &&
          (botao.textContent?.includes(texto) ||
            (texto === 'Gravar edições do ENEM' &&
              botao.textContent?.includes('Gravando edições…'))),
      ) as HTMLButtonElement,
  ),
  ...Array.from(
    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('li button'),
  ).filter((botao) => botao.textContent?.includes('Remover')),
];

function verificarMotivo(botao: HTMLButtonElement, motivo: string): void {
  expect(botao.getAttribute('aria-disabled')).toBe('true');
  expect(botao.hasAttribute('disabled')).toBe(false);
  expect(botao.getAttribute('aria-describedby')).toBe(motivo);
}

function iniciarGravacao(): void {
  gravacao.gravando.set(true);
  fixture.detectChanges();
}

function leituraDosLeiautes() {
  return {
    listarLeiautes: vi.fn().mockReturnValue(
      of({
        ok: true,
        data: [leiaute('retorno', 'RETORNO', { primeiraEdicaoAtendida: 1990 })],
        status: 200,
        headers: new HttpHeaders(),
      }),
    ),
  };
}

function releituraDasEdicoes() {
  return {
    gravando: (gravar: () => Promise<unknown>) => gravar(),
    descartarLeiturasEmCurso: () => undefined,
  };
}

function configurarDependencias(): void {
  TestBed.configureTestingModule({
    providers: [
      ProcessoSeletivoStore,
      GravacaoDasEdicoes,
      { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: signal('um-id-da-pagina') },
      { provide: ReleituraDoSnapshot, useValue: releituraDasEdicoes() },
      { provide: NotasDoEnemApi, useValue: leituraDosLeiautes() },
      { provide: CadastroInicial, useValue: {} },
      { provide: MOSTRAR_RECUSA_DO_PASSO, useValue: () => undefined },
      { provide: ProblemI18nService, useValue: {} },
    ],
  });
}

beforeEach(() => {
  configurarDependencias();
  store = TestBed.inject(ProcessoSeletivoStore);
  gravacao = TestBed.inject(GravacaoDasEdicoes);
  store.patchObjectSection('classificacao', {
    baseadoEmEnem: true,
    edicoesEnem: ['2023', '2024'],
  });
  store.classificacao.baseadaEmEnemGravada.set(true);
  fixture = TestBed.createComponent(EdicoesDoEnemComponent);
  fixture.detectChanges();
});

it('informa o motivo da edição parada em todos os botões', () => {
  pararEdicao(store, fixture);
  expect(botoes()).toHaveLength(4);
  botoes().forEach((botao) => verificarMotivo(botao, 'um-id-da-pagina'));
});

function preencherAno(): void {
  const campo = elemento('#f-edicao-enem') as HTMLInputElement;
  campo.value = '2025';
  campo.dispatchEvent(new Event('input'));
  fixture.detectChanges();
}

function clicarSemDisabled(botao: HTMLButtonElement): void {
  expect(botao.hasAttribute('disabled')).toBe(false);
  botao.click();
  fixture.detectChanges();
}

it('não acrescenta edição quando a edição está parada', () => {
  preencherAno();
  pararEdicao(store, fixture);
  clicarSemDisabled(botoes()[0]);
  expect(store.draft().classificacao.edicoesEnem).toEqual(['2023', '2024']);
});

it('não remove edição quando a edição está parada', () => {
  pararEdicao(store, fixture);
  clicarSemDisabled(botoes()[2]);
  expect(store.draft().classificacao.edicoesEnem).toEqual(['2023', '2024']);
});

it('não abre a confirmação quando a edição está parada', () => {
  pararEdicao(store, fixture);
  clicarSemDisabled(botoes()[1]);
  expect(elemento('ui-dialog').querySelector('dialog')?.hasAttribute('open')).toBe(false);
});

it('informa a gravação em andamento em todos os botões', () => {
  iniciarGravacao();
  botoes().forEach((botao) => verificarMotivo(botao, 'edicoes-gravando'));
});

it('apresenta o texto acessível somente durante a gravação', () => {
  expect((fixture.nativeElement as HTMLElement).querySelector('#edicoes-gravando')).toBeNull();
  iniciarGravacao();
  const motivo = elemento('#edicoes-gravando');
  expect(motivo).toBeTruthy();
  expect(motivo.textContent?.trim()).toBe(TEXTO_DA_ACAO_EM_ANDAMENTO);
  expect(motivo.parentElement?.closest('.sr-only')).not.toBeNull();
  gravacao.gravando.set(false);
  fixture.detectChanges();
  expect((fixture.nativeElement as HTMLElement).querySelector('#edicoes-gravando')).toBeNull();
  botoes().forEach((botao) => expect(botao.hasAttribute('aria-disabled')).toBe(false));
});

function carregarLeiautesSemResposta(): void {
  vi.mocked(TestBed.inject(NotasDoEnemApi).listarLeiautes).mockReturnValue(new Subject());
  fixture = TestBed.createComponent(EdicoesDoEnemComponent);
  fixture.detectChanges();
}

it('informa o catálogo enquanto os leiautes carregam', () => {
  carregarLeiautesSemResposta();
  verificarMotivo(botoes()[0], 'edicoes-catalogo');
});

it('recusa o acréscimo enquanto os leiautes carregam', () => {
  carregarLeiautesSemResposta();
  preencherAno();
  clicarSemDisabled(botoes()[0]);
  expect(store.draft().classificacao.edicoesEnem).toEqual(['2023', '2024']);
});

function falharLeituraDosLeiautes(): void {
  vi.mocked(TestBed.inject(NotasDoEnemApi).listarLeiautes).mockReturnValue(
    of({
      ok: false,
      status: 500,
      problem: { type: 'about:blank', title: 'Erro', status: 500, code: 'erro', traceId: '' },
      headers: new HttpHeaders(),
    }),
  );
  fixture = TestBed.createComponent(EdicoesDoEnemComponent);
  fixture.detectChanges();
}

it('informa a falha dos leiautes e recusa o acréscimo', () => {
  falharLeituraDosLeiautes();
  preencherAno();
  const botao = botoes()[0];
  clicarSemDisabled(botao);
  expect(store.draft().classificacao.edicoesEnem).toEqual(['2023', '2024']);
  verificarMotivo(botao, 'edicoes-catalogo');
  expect(elemento('#edicoes-catalogo').textContent).toContain(
    'Não foi possível carregar os leiautes de retorno.',
  );
});

it('informa a classificação não gravada no botão de gravar', () => {
  store.classificacao.baseadaEmEnemGravada.set(false);
  fixture.detectChanges();
  verificarMotivo(botoes()[1], 'edicoes-indisponivel');
});

it('prioriza a edição parada sobre a gravação em andamento', () => {
  pararEdicao(store, fixture);
  iniciarGravacao();
  botoes().forEach((botao) => verificarMotivo(botao, 'um-id-da-pagina'));
});

it('desabilita os campos durante a edição parada e a gravação', () => {
  pararEdicao(store, fixture);
  ['#f-edicao-enem', '#f-maximo-edicoes'].forEach((id) =>
    expect((elemento(id) as HTMLInputElement).disabled).toBe(true),
  );
  store.salvando.set(false);
  iniciarGravacao();
  ['#f-edicao-enem', '#f-maximo-edicoes'].forEach((id) =>
    expect((elemento(id) as HTMLInputElement).disabled).toBe(true),
  );
});

it('associa o grupo ao motivo ativo e remove a associação quando disponível', () => {
  const grupo = elemento('fieldset.form-section');
  expect(grupo.getAttribute('aria-describedby')).toBeNull();
  pararEdicao(store, fixture);
  expect(grupo.getAttribute('aria-describedby')).toBe('um-id-da-pagina');
  store.salvando.set(false);
  iniciarGravacao();
  expect(grupo.getAttribute('aria-describedby')).toBe('edicoes-gravando');
  gravacao.gravando.set(false);
  fixture.detectChanges();
  expect(grupo.getAttribute('aria-describedby')).toBeNull();
});

it('mantém ids únicos e referências existentes com duas edições e edição parada', () => {
  const motivo = document.createElement('span');
  motivo.id = 'um-id-da-pagina';
  document.body.appendChild(motivo);
  document.body.appendChild(fixture.nativeElement);
  pararEdicao(store, fixture);
  const raiz = fixture.nativeElement as HTMLElement;
  try {
    expect(elemento('fieldset.form-section').getAttribute('aria-describedby')).toBe(motivo.id);
    conferirIds(raiz);
  } finally {
    motivo.remove();
    raiz.remove();
  }
});

it('não marca botões como indisponíveis sem razão ativa', () => {
  botoes().forEach((botao) => expect(botao.hasAttribute('aria-disabled')).toBe(false));
});

function botaoDaConfirmacao(): HTMLButtonElement {
  return Array.from(elemento('ui-dialog').querySelectorAll('button')).find(
    (botao) => botao.textContent?.trim() === 'Gravar edições',
  ) as HTMLButtonElement;
}

it('fecha a confirmação quando a edição para antes de gravar', () => {
  const gravar = vi.spyOn(gravacao, 'gravar');
  clicarSemDisabled(botoes()[1]);
  pararEdicao(store, fixture);
  clicarSemDisabled(botaoDaConfirmacao());
  expect(elemento('ui-dialog').querySelector('dialog')?.hasAttribute('open')).toBe(false);
  expect(gravar).not.toHaveBeenCalled();
  verificarMotivo(botoes()[1], 'um-id-da-pagina');
});

it('após remover, leva o foco para o ano da edição', async () => {
  document.body.appendChild(fixture.nativeElement);
  clicarSemDisabled(botoes()[2]);
  await fixture.whenStable();
  expect(document.activeElement).toBe(elemento('#f-edicao-enem'));
  (fixture.nativeElement as HTMLElement).remove();
});

it('não apresenta violações de acessibilidade na indisponibilidade', async () => {
  iniciarGravacao();
  const raiz = fixture.nativeElement as HTMLElement;
  document.body.appendChild(raiz);
  try {
    const resultado = await axe.run(raiz, { rules: { region: { enabled: false } } });
    expect(resultado.violations).toEqual([]);
  } finally {
    raiz.remove();
  }
});
