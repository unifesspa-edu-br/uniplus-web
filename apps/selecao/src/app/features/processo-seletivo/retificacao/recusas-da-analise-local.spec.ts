import { TestBed } from '@angular/core/testing';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { describe, expect, it } from 'vitest';
import { problemaDasRecusas } from './analise-da-retificacao.service';

const PAGINA = 'https://unifesspa-edu-br.github.io/uniplus-developers/erros/codigo.da.api';

describe('recusas locais da análise', () => {
  it('preserva somente os códigos das recusas devolvidas pela API', () => {
    const falha = problemaDasRecusas({
      partesAlteradas: [],
      errors: [{ field: 'motivo', code: 'codigo.da.api', type: PAGINA, message: 'Recusado' }],
    });
    expect(falha).toMatchObject({ origem: 'web', tipo: 'recusas_da_conferencia' });
    expect(falha).not.toHaveProperty('code');
    expect(falha.errors[0].code).toBe('codigo.da.api');
  });
});

it('mostra as causas, com a página de cada uma, sem inventar código para o resumo', () => {
  const componente = TestBed.createComponent(FalhaDaApiComponent);
  componente.componentRef.setInput(
    'problema',
    problemaDasRecusas({
      partesAlteradas: [],
      errors: [{ code: 'codigo.da.api', type: PAGINA, message: 'Recusado' }],
    }),
  );
  componente.detectChanges();
  const texto: string = componente.nativeElement.textContent;
  expect(texto).toContain('Recusado');
  expect(texto).toContain('codigo.da.api');
  expect(componente.nativeElement.querySelector(`a[href="${PAGINA}"]`)).not.toBeNull();
  expect(texto).not.toContain('recusas_da_conferencia');
});
