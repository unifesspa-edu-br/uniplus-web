import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { PropostaComponent } from './proposta.component';

const julgamento = {
  situacao: { codigo: 'DECIDIDO' },
  minhaParticipacao: { conduz: false },
  proposta: {
    numero: 1,
    registradaEm: '2026-12-03T12:00:00Z',
    melhora: true,
    notas: [
      {
        edicaoCodigo: '2025',
        areaCodigo: 'REDACAO',
        nota: 700,
        situacao: { codigo: 'PRESENTE', rotulo: 'Presente' },
      },
    ],
  },
};

describe('Notas da proposta vigente', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [PropostaComponent],
      providers: [provideHttpClient(), { provide: SELECAO_BASE_PATH, useValue: '' }],
    }),
  );

  function preparar(dados: object = julgamento) {
    const fixture = TestBed.createComponent(PropostaComponent);
    fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    fixture.componentRef.setInput('julgamentoId', 'j');
    fixture.componentRef.setInput('julgamento', dados);
    return fixture;
  }

  it('mostra a proposta sem edições disponíveis e informa a ausência da nota atual', () => {
    const fixture = preparar({ ...julgamento, impedimentoDasNotas: { mensagem: 'Indisponível' } });
    fixture.detectChanges();
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Notas corrigidas');
    expect(texto).toContain('Nota atual: não informada');
    expect(texto).toContain('Nota proposta: 700 (Presente)');
  });

  it('compara pela edição e pelo código da área, inclusive a presença', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('notasAtuais', [
      { edicaoCodigo: '2024', areaCodigo: 'REDACAO', nota: 500, presente: true },
      { edicaoCodigo: '2025', areaCodigo: 'MATEMATICA', nota: 550, presente: true },
      { edicaoCodigo: '2025', areaCodigo: 'REDACAO', nota: 600, presente: false },
    ]);
    fixture.detectChanges();
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Nota atual: 600 (Ausente)');
    expect(texto).toContain('Nota proposta: 700 (Presente)');
  });

  it('mostra notas fracionadas com vírgula', () => {
    const fixture = preparar({
      ...julgamento,
      proposta: {
        ...julgamento.proposta,
        notas: [{ ...julgamento.proposta.notas[0], nota: 700.5 }],
      },
    });
    fixture.componentRef.setInput('notasAtuais', [
      { edicaoCodigo: '2025', areaCodigo: 'REDACAO', nota: 600.25, presente: true },
    ]);
    fixture.detectChanges();
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Nota atual: 600,25 (Presente)');
    expect(texto).toContain('Nota proposta: 700,5 (Presente)');
  });

  it('explica o cálculo junto da proposta e do formulário', () => {
    const fixture = preparar({
      ...julgamento,
      minhaParticipacao: { conduz: true },
      edicoesDoEnemQueAceitamNota: [{ codigo: '2025', exigeAsCincoAreas: false }],
    });
    fixture.detectChanges();
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto.match(/A classificação só muda depois de um novo cálculo\./g)).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).not.toContain(
      '700',
    );
  });
});
