import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { okResult } from '@uniplus/shared-testing';
import { ResultadoDaInscricaoComponent } from './resultado-da-inscricao.component';

const resultado = {
  publicacao: { atoId: 'ato', tipoNome: 'Resultado', publicadoEm: '2027-01-26T21:00:00Z' },
  participou: true,
  cursos: [
    { opcao: 1, curso: 'Curso', situacao: { rotulo: 'Classificada' }, modalidadeDaVaga: null },
  ],
  parecer: null,
  prazoDeRecurso: null,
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

async function mostrar(resultados: object[], recursos: object[]): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    imports: [ResultadoDaInscricaoComponent],
    providers: [
      provideRouter([]),
      {
        provide: RecursosDaInscricaoApi,
        useValue: {
          listarResultados: () => of(okResult(resultados)),
          listar: () => of(okResult(recursos)),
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
  return tela.nativeElement as HTMLElement;
}

describe('resultado da inscrição', () => {
  it('não mostra situação nem motivo vazios quando só há prazo de recurso', async () => {
    const elemento = await mostrar([], [recurso]);
    expect(elemento.textContent).toContain('Prazo do recurso:');
    expect(elemento.textContent).not.toMatch(/situação|motivo/i);
    expect(elemento.querySelector('article ul')).toBeNull();
  });

  it('mostra a inscrição que não participou uma única vez', async () => {
    const elemento = await mostrar([{ ...resultado, participou: false, cursos: [] }], []);
    expect(elemento.textContent?.match(/Não participou do cálculo\./g)).toHaveLength(1);
  });

  it('mostra somente um item quando há um curso', async () => {
    const elemento = await mostrar([resultado], []);
    expect(elemento.querySelectorAll('article ul li')).toHaveLength(1);
    expect(elemento.textContent).toContain('1ª opção: Curso');
    expect(elemento.textContent).not.toContain('2ª opção');
  });
});
