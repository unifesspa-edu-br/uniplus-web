import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { RecursosDaInscricaoApi, type RecursoDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { okResult } from '@uniplus/shared-testing';
import { ResultadoDaInscricaoComponent } from './resultado-da-inscricao.component';
import { provedoresDePublicacoes, recurso } from './resultado-da-inscricao.testing';

async function mostrarRecursoDaHabilitacao(): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    imports: [ResultadoDaInscricaoComponent],
    providers: [
      ...provedoresDePublicacoes,
      provideRouter([]),
      {
        provide: RecursosDaInscricaoApi,
        useValue: {
          listarResultados: () => of(okResult([])),
          listar: () =>
            of(
              okResult<readonly RecursoDaInscricaoDto[]>([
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
  return tela.nativeElement as HTMLElement;
}

describe('recursos sem resultado', () => {
  it('mostra recurso da habilitação mesmo sem resultados', async () => {
    const elemento = await mostrarRecursoDaHabilitacao();
    expect(elemento.querySelector('h3')?.textContent?.trim()).toBe('Recursos');
    expect(elemento.querySelector('h4')?.textContent).toContain('Habilitação');
    expect(elemento.textContent).toContain('Prazo do recurso:');
    expect(elemento.querySelector('a[href="/inscricao/processo/recursos/prazo"]')).not.toBeNull();
    expect(elemento.querySelector('a[href="/inscricao/processo/recursos"]')).not.toBeNull();
  });
});
