import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { BUSCA_DE_CEP, BUSCA_DE_MUNICIPIOS } from '@uniplus/shared-ui/components';
import { FORMULARIO_DE_INSCRICAO_MOCK } from '../formulario/inscricao-do-candidato.testing';
import { EnvioDoRecurso } from './envio-do-recurso';
import { FormularioDoRecursoComponent } from './formulario-do-recurso.component';
import { LeituraDoRecurso } from './leitura-do-recurso';
import { RecursoPage } from './recurso.page';

describe('página do recurso', () => {
  it('mostra resultado, prazo e impedimento sem mostrar formulário no modo de consulta', async () => {
    const leitura = {
      carregar: vi.fn(),
      estado: signal('pronto'),
      modo: signal('soLeitura'),
      resultado: signal({ tipoNome: 'Classificação' }),
      fimDoPrazo: signal('antes de 12h00 (horário de Belém)'),
      partida: signal(null),
      versaoGravada: signal<{ numero: number } | null>({ numero: 2 }),
      identificacao: signal({ processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' }),
      avisoDeSoLeitura: signal('O prazo terminou.'),
      falha: signal(null),
    };
    await TestBed.configureTestingModule({ imports: [RecursoPage], providers: [provideRouter([])] })
      .overrideComponent(RecursoPage, {
        set: {
          providers: [
            { provide: LeituraDoRecurso, useValue: leitura },
            { provide: EnvioDoRecurso, useValue: { recusas: signal(null) } },
          ],
        },
      })
      .compileComponents();
    const tela = TestBed.createComponent(RecursoPage);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('prazoId', 'prazo');
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Classificação');
    expect(elemento.textContent).toContain('horário de Belém');
    expect(elemento.textContent).toContain('O prazo terminou.');
    expect(elemento.querySelector('insc-formulario-do-candidato')).toBeNull();
    const link = elemento.querySelector<HTMLAnchorElement>('ptl-recurso-enviado a');
    expect(link?.textContent).toContain('Ver comprovante e versões enviadas');
    expect(link?.getAttribute('href')).toBe('/inscricao/processo/recursos/prazo/versoes/2');
    expect(leitura.carregar).toHaveBeenCalledWith({
      processoSeletivoId: 'processo',
      prazoDeRecursoId: 'prazo',
    });
    leitura.versaoGravada.set(null);
    tela.detectChanges();
    expect(elemento.querySelector('ptl-recurso-enviado a')).toBeNull();
  });
});

it('mostra a versão carregada e seu comprovante sem apagar o texto', async () => {
  const conflito = signal(true);
  const leitura = {
    partida: signal({
      formulario: FORMULARIO_DE_INSCRICAO_MOCK,
      inicial: { respostas: {}, grupos: {} },
      municipiosGravados: {},
      termosAceitos: [],
      decisoesMarcadas: [],
    }),
    decisoesJaContestadas: signal([]),
    decisoesMarcaveis: signal([]),
    modo: signal('alterar'),
    documentos: signal(null),
    identificacao: signal({ processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' }),
    versaoGravada: signal({ numero: 3, enviadaEm: '2026-12-20T15:30:00Z' }),
  };
  const envio = {
    recibo: signal(null),
    recusas: signal(null),
    enviando: signal(false),
    relendo: signal(false),
    edicaoBloqueada: signal(false),
    conflito,
    falhaDaLeitura: signal(false),
    carregarUltimaVersao: vi.fn(async () => {
      conflito.set(false);
      return true;
    }),
  };
  await TestBed.configureTestingModule({
    imports: [FormularioDoRecursoComponent],
    providers: [
      provideRouter([]),
      { provide: LeituraDoRecurso, useValue: leitura },
      { provide: EnvioDoRecurso, useValue: envio },
      { provide: RecursosDaInscricaoApi, useValue: {} },
      { provide: BUSCA_DE_CEP, useValue: vi.fn() },
      { provide: BUSCA_DE_MUNICIPIOS, useValue: vi.fn() },
    ],
  }).compileComponents();
  const tela = TestBed.createComponent(FormularioDoRecursoComponent);
  tela.detectChanges();
  const elemento = tela.nativeElement as HTMLElement;
  const campo = elemento.querySelector<HTMLInputElement>('input');
  if (!campo) throw new Error('O campo não apareceu.');
  campo.value = 'Texto preservado';
  campo.dispatchEvent(new Event('input'));
  [...elemento.querySelectorAll('button')]
    .find((b) => b.textContent?.includes('Carregar a última versão'))
    ?.click();
  await tela.whenStable();
  tela.detectChanges();
  expect(campo.value).toBe('Texto preservado');
  expect(elemento.textContent).toContain('versão mais nova enviada');
  expect(elemento.textContent).toContain('versão 3');
  expect(elemento.textContent).toContain('20/12/2026');
  expect(elemento.textContent).toContain('o que está nesta página passa a valer');
  expect(elemento.querySelector<HTMLAnchorElement>('ui-alert a')?.getAttribute('href')).toBe(
    '/inscricao/processo/recursos/prazo/versoes/3',
  );
});
