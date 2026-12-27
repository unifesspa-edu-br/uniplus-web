import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { mockProblemDetails, okResult } from '@uniplus/shared-testing';
import { ResultadoDaInscricaoComponent } from './resultado-da-inscricao.component';

const resultado = {
  habilitacao: null,
  publicacao: { atoId: 'ato', tipoNome: 'Resultado', publicadoEm: '2027-01-26T21:00:00Z' },
  participou: true,
  cursos: [
    { opcao: 1, curso: 'Curso', situacao: { rotulo: 'Classificada' }, modalidadeDaVaga: null },
  ],
  parecer: {
    motivo: { nome: 'Motivo' },
    itensDescumpridos: ['Item 1'],
    texto: 'Primeiro\n\nSegundo',
  },
  prazoDeRecurso: { prazoDeRecursoId: 'prazo', prazo: { encerraEm: '2027-01-29T03:00:00Z' } },
};
const recurso = {
  prazoDeRecursoId: 'prazo',
  resultado: { tipoNome: 'Resultado', publicadoEm: '2027-01-26T21:00:00Z' },
  prazo: { encerraEm: '2027-01-29T03:00:00Z' },
  decisoesContestaveis: [],
  recurso: null,
  impedimento: null,
  podeApresentar: true,
  podeAlterar: false,
};

describe('ResultadoDaInscricaoComponent', () => {
  it.each([true, false])(
    'permite ver recurso enviado após o prazo, com resultado correspondente: %s',
    async (comResultado) => {
      const enviado = {
        versaoAtual: 1,
        apresentadoEm: '2027-01-27T14:00:00Z',
        ultimaVersaoEm: '2027-01-27T14:00:00Z',
      };
      TestBed.configureTestingModule({
        imports: [ResultadoDaInscricaoComponent],
        providers: [
          provideRouter([]),
          {
            provide: RecursosDaInscricaoApi,
            useValue: {
              listarResultados: () => of(okResult(comResultado ? [resultado] : [])),
              listar: () =>
                of(
                  okResult([
                    {
                      ...recurso,
                      recurso: enviado,
                      podeApresentar: false,
                      podeAlterar: false,
                      impedimento: { mensagem: 'Prazo encerrado' },
                    },
                  ]),
                ),
            },
          },
        ],
      });
      const tela = TestBed.createComponent(ResultadoDaInscricaoComponent);
      tela.componentRef.setInput('processoId', 'processo');
      tela.componentRef.setInput('nomeDoProcesso', 'Processo');
      tela.detectChanges();
      await tela.whenStable();
      tela.detectChanges();
      const elemento = tela.nativeElement as HTMLElement;
      expect(elemento.textContent).toContain('Prazo encerrado');
      expect(
        elemento.querySelector('a[href="/inscricao/processo/recursos/prazo"]')?.textContent,
      ).toContain('Ver recurso');
      expect(
        elemento.querySelector('a[href="/inscricao/processo/recursos"]')?.textContent,
      ).toContain('Ver recursos');
      expect(elemento.textContent).not.toMatch(/Apresentar recurso|Alterar recurso/);
    },
  );
  it.each([
    [true, 'Alterar recurso'],
    [false, 'Ver recurso'],
  ])('mostra a ação permitida para recurso enviado', async (podeAlterar, acao) => {
    const enviado = {
      versaoAtual: 1,
      apresentadoEm: '2027-01-27T14:00:00Z',
      ultimaVersaoEm: '2027-01-27T14:00:00Z',
    };
    TestBed.configureTestingModule({
      imports: [ResultadoDaInscricaoComponent],
      providers: [
        provideRouter([]),
        {
          provide: RecursosDaInscricaoApi,
          useValue: {
            listarResultados: () => of(okResult([])),
            listar: () =>
              of(okResult([{ ...recurso, recurso: enviado, podeApresentar: false, podeAlterar }])),
          },
        },
      ],
    });
    const tela = TestBed.createComponent(ResultadoDaInscricaoComponent);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('nomeDoProcesso', 'Processo');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    expect((tela.nativeElement as HTMLElement).querySelector('article a')?.textContent).toContain(
      acao,
    );
  });
  it.each(['resultados', 'recursos'] as const)(
    'permite tentar novamente a leitura de %s sem esconder a outra',
    async (falha) => {
      const listarResultados = vi.fn(() => of(okResult([resultado])));
      const listar = vi.fn(() => of(okResult([recurso])));
      (falha === 'resultados' ? listarResultados : listar).mockReturnValueOnce(
        throwError(() => new Error()),
      );
      TestBed.configureTestingModule({
        imports: [ResultadoDaInscricaoComponent],
        providers: [
          provideRouter([]),
          { provide: RecursosDaInscricaoApi, useValue: { listarResultados, listar } },
        ],
      });
      const tela = TestBed.createComponent(ResultadoDaInscricaoComponent);
      tela.componentRef.setInput('processoId', 'processo');
      tela.componentRef.setInput('nomeDoProcesso', 'Processo');
      tela.detectChanges();
      await tela.whenStable();
      tela.detectChanges();
      const elemento = tela.nativeElement as HTMLElement;
      expect(elemento.querySelector('h4')?.textContent).toContain('Resultado');
      expect(elemento.textContent).toContain(`Não foi possível carregar os ${falha}`);
      elemento.querySelector('button')?.click();
      await tela.whenStable();
      tela.detectChanges();
      expect(falha === 'resultados' ? listarResultados : listar).toHaveBeenCalledTimes(2);
      expect(elemento.querySelector('h3')?.textContent).toContain('Resultados e recursos');
    },
  );
  it('mostra recurso da habilitação mesmo sem resultados', async () => {
    TestBed.configureTestingModule({
      imports: [ResultadoDaInscricaoComponent],
      providers: [
        provideRouter([]),
        {
          provide: RecursosDaInscricaoApi,
          useValue: {
            listarResultados: () => of(okResult([])),
            listar: () =>
              of(
                okResult([
                  { ...recurso, resultado: { ...recurso.resultado, tipoNome: 'Habilitação' } },
                ]),
              ),
          },
        },
      ],
    });
    const tela = TestBed.createComponent(ResultadoDaInscricaoComponent);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('nomeDoProcesso', 'Processo');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.querySelector('h3')?.textContent).toContain('Resultados e recursos');
    expect(elemento.querySelector('h4')?.textContent).toContain('Habilitação');
    expect(elemento.textContent).toContain('Prazo do recurso:');
    expect(elemento.querySelector('a[href="/inscricao/processo/recursos/prazo"]')).not.toBeNull();
    expect(elemento.querySelector('a[href="/inscricao/processo/recursos"]')).not.toBeNull();
  });

  it('apresenta os cursos na ordem e identifica modalidade e parecer', async () => {
    const cursos = [
      { ...resultado.cursos[0], modalidadeDaVaga: { nome: 'Ampla concorrência' } },
      { ...resultado.cursos[0], opcao: 2, curso: 'Outro curso' },
    ];
    TestBed.configureTestingModule({
      imports: [ResultadoDaInscricaoComponent],
      providers: [
        provideRouter([]),
        {
          provide: RecursosDaInscricaoApi,
          useValue: {
            listarResultados: () => of(okResult([{ ...resultado, cursos }])),
            listar: () => of(okResult([])),
          },
        },
      ],
    });
    const tela = TestBed.createComponent(ResultadoDaInscricaoComponent);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('nomeDoProcesso', 'Processo');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    const itens = elemento.querySelectorAll('article > ul:first-of-type li');
    expect(itens[0].textContent).toContain('Vaga: Ampla concorrência');
    expect(itens[1].textContent).toContain('2ª opção: Outro curso');
    expect(elemento.textContent).toContain('Motivo: Motivo');
    expect(
      elemento.querySelector('ul[aria-label="Itens do edital descumpridos"]')?.textContent,
    ).toContain('Item 1');
    expect(elemento.querySelector('.whitespace-pre-line')?.textContent).toContain('Primeiro');
    expect(elemento.querySelector('a[href="/inscricao/processo/recursos"]')).toBeNull();
  });

  it('mostra impedimento sem ação e parecer sem texto', async () => {
    TestBed.configureTestingModule({
      imports: [ResultadoDaInscricaoComponent],
      providers: [
        provideRouter([]),
        {
          provide: RecursosDaInscricaoApi,
          useValue: {
            listarResultados: () =>
              of(okResult([{ ...resultado, parecer: { ...resultado.parecer, texto: null } }])),
            listar: () =>
              of(
                okResult([
                  {
                    ...recurso,
                    podeApresentar: false,
                    impedimento: { mensagem: 'Prazo encerrado' },
                  },
                ]),
              ),
          },
        },
      ],
    });
    const tela = TestBed.createComponent(ResultadoDaInscricaoComponent);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('nomeDoProcesso', 'Processo');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Prazo encerrado');
    expect(elemento.querySelector('a[href="/inscricao/processo/recursos/prazo"]')).toBeNull();
    expect(elemento.querySelector('.whitespace-pre-line')).toBeNull();
  });

  it('não mostra seção quando as duas listas estão vazias', async () => {
    const listar = vi.fn(() => of(okResult([])));
    TestBed.configureTestingModule({
      imports: [ResultadoDaInscricaoComponent],
      providers: [
        provideRouter([]),
        {
          provide: RecursosDaInscricaoApi,
          useValue: { listarResultados: () => of(okResult([])), listar },
        },
      ],
    });
    const tela = TestBed.createComponent(ResultadoDaInscricaoComponent);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('nomeDoProcesso', 'Processo');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    expect((tela.nativeElement as HTMLElement).querySelector('section')).toBeNull();
    expect(listar).toHaveBeenCalled();
  });

  it('mostra resultado, parecer e ação associada ao prazo', async () => {
    TestBed.configureTestingModule({
      imports: [ResultadoDaInscricaoComponent],
      providers: [
        provideRouter([]),
        {
          provide: RecursosDaInscricaoApi,
          useValue: {
            listarResultados: () => of(okResult([resultado])),
            listar: () => of(okResult([recurso])),
          },
        },
      ],
    });
    const tela = TestBed.createComponent(ResultadoDaInscricaoComponent);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('nomeDoProcesso', 'Processo');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.querySelector('li')?.textContent).toContain('1ª opção: Curso — Classificada');
    expect(elemento.textContent).toContain('Item 1');
    expect(elemento.textContent).toContain('Primeiro\n\nSegundo');
    expect(elemento.textContent).toContain('horário de Belém');
    expect(elemento.querySelector('a')?.getAttribute('href')).toBe(
      '/inscricao/processo/recursos/prazo',
    );
  });

  it.each([
    [false, 'Não participou do cálculo.'],
    [null, 'A situação não está disponível aqui. Consulte o documento publicado.'],
  ] as const)(
    'mostra a participação %s sem atribuir classificação',
    async (participou, mensagem) => {
      TestBed.configureTestingModule({
        imports: [ResultadoDaInscricaoComponent],
        providers: [
          provideRouter([]),
          {
            provide: RecursosDaInscricaoApi,
            useValue: {
              listarResultados: () =>
                of(okResult([{ ...resultado, participou, cursos: [], prazoDeRecurso: null }])),
              listar: () => of(okResult([])),
            },
          },
        ],
      });
      const tela = TestBed.createComponent(ResultadoDaInscricaoComponent);
      tela.componentRef.setInput('processoId', 'processo');
      tela.componentRef.setInput('nomeDoProcesso', 'Processo');
      tela.detectChanges();
      await tela.whenStable();
      tela.detectChanges();
      expect((tela.nativeElement as HTMLElement).textContent).toContain(mensagem);
    },
  );

  it('permite tentar novamente após falha de leitura', async () => {
    const listarResultados = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error()))
      .mockReturnValue(of(okResult([])));
    TestBed.configureTestingModule({
      imports: [ResultadoDaInscricaoComponent],
      providers: [
        provideRouter([]),
        {
          provide: RecursosDaInscricaoApi,
          useValue: { listarResultados, listar: () => of(okResult([])) },
        },
      ],
    });
    const tela = TestBed.createComponent(ResultadoDaInscricaoComponent);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('nomeDoProcesso', 'Processo');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    (tela.nativeElement as HTMLElement).querySelector('button')?.click();
    await tela.whenStable();
    expect(listarResultados).toHaveBeenCalledTimes(2);
  });

  it.each([403, 404])('não mostra resultado após recusa %s', async (status) => {
    const problem = mockProblemDetails({ status });
    TestBed.configureTestingModule({
      imports: [ResultadoDaInscricaoComponent],
      providers: [
        provideRouter([]),
        {
          provide: RecursosDaInscricaoApi,
          useValue: {
            listarResultados: () => of({ ok: false, problem }),
            listar: () => of(okResult([])),
          },
        },
      ],
    });
    const tela = TestBed.createComponent(ResultadoDaInscricaoComponent);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('nomeDoProcesso', 'Processo');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    expect((tela.nativeElement as HTMLElement).textContent?.trim()).toBe('');
  });
});
