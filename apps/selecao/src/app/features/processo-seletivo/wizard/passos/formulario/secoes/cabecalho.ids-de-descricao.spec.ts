import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { abasDoFormulario, type AbaDoFormulario } from '../abas-do-formulario';
import { entradaDasAbas, inscricao, laudo } from '../abas-do-formulario.testing';
import { CabecalhoDoFormularioComponent } from './cabecalho.component';

function montar() {
  TestBed.configureTestingModule({
    providers: [
      ProcessoSeletivoStore,
      {
        provide: CatalogoDasConsequenciasDeIndeferimento,
        useValue: { consequencias: () => [] },
      },
    ],
  });
  const tela = TestBed.createComponent(CabecalhoDoFormularioComponent);
  const aba = abasDoFormulario(entradaDasAbas([inscricao(), laudo()])).find(
    (item) => item.codigo === 'LAUDO',
  ) as AbaDoFormulario;
  tela.componentRef.setInput('aba', { ...aba, gravado: false });
  tela.componentRef.setInput('codigosEmUso', ['INSCRICAO']);
  tela.detectChanges();
  return tela;
}

function campoDoCodigo(tela: ReturnType<typeof montar>): HTMLInputElement {
  const campo = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
    '#form-1-codigo',
  );
  expect(campo).not.toBeNull();
  return campo as HTMLInputElement;
}

describe('CabecalhoDoFormularioComponent: ids que descrevem o campo do código', () => {
  it('cita só a ajuda do código quando o código está certo', () => {
    const tela = montar();
    expect(campoDoCodigo(tela).getAttribute('aria-describedby')).toBe('form-1-codigo-ajuda');
  });

  it('cita a ajuda e depois o erro quando o código digitado é recusado', () => {
    const tela = montar();
    const campo = campoDoCodigo(tela);
    campo.value = '1x';
    campo.dispatchEvent(new Event('input'));
    tela.detectChanges();
    expect(campo.getAttribute('aria-describedby')).toBe('form-1-codigo-ajuda form-1-codigo-erro');
  });
});
