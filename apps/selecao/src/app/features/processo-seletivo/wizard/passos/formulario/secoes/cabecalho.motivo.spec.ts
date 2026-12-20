import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { abasDoFormulario, type AbaDoFormulario } from '../abas-do-formulario';
import { entradaDasAbas, inscricao, laudo } from '../abas-do-formulario.testing';
import { CabecalhoDoFormularioComponent } from './cabecalho.component';

function montar(parada = false, ajuste: (aba: AbaDoFormulario) => AbaDoFormulario = (aba) => aba) {
  TestBed.configureTestingModule({
    providers: [
      ProcessoSeletivoStore,
      { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: signal('motivo-da-pagina') },
      { provide: CatalogoDasConsequenciasDeIndeferimento, useValue: { consequencias: () => [] } },
    ],
  });
  TestBed.inject(ProcessoSeletivoStore).salvando.set(parada);
  const tela = TestBed.createComponent(CabecalhoDoFormularioComponent);
  const aba = abasDoFormulario(entradaDasAbas([inscricao(), laudo()])).find(
    (item) => item.codigo === 'LAUDO',
  ) as AbaDoFormulario;
  tela.componentRef.setInput('aba', ajuste(aba));
  tela.componentRef.setInput('codigosEmUso', ['INSCRICAO']);
  tela.detectChanges();
  return tela;
}

function campo(tela: ReturnType<typeof montar>, id: string): HTMLInputElement | HTMLSelectElement {
  const elemento = (tela.nativeElement as HTMLElement).querySelector<
    HTMLInputElement | HTMLSelectElement
  >(`#${id}`);
  expect(elemento).not.toBeNull();
  return elemento as HTMLInputElement | HTMLSelectElement;
}

describe('Motivo da edição parada no cabeçalho', () => {
  it('mantém código desabilitado e cita o motivo durante a parada', () => {
    const controle = campo(montar(true), 'form-1-codigo');
    expect(controle.disabled).toBe(true);
    expect(controle.getAttribute('aria-describedby')).toBe('motivo-da-pagina form-1-codigo-ajuda');
  });

  it('mantém a descrição de código com a edição liberada', () => {
    const controle = campo(montar(), 'form-1-codigo');
    expect(controle.getAttribute('aria-describedby')).toBe('form-1-codigo-ajuda');
  });

  it('mantém fase desabilitado e cita o motivo durante a parada', () => {
    const controle = campo(montar(true), 'form-fase-1');
    expect(controle.disabled).toBe(true);
    expect(controle.getAttribute('aria-describedby')).toBe('motivo-da-pagina form-1-fase-ajuda');
  });

  it('mantém a descrição de fase com a edição liberada', () => {
    const controle = campo(montar(), 'form-fase-1');
    expect(controle.getAttribute('aria-describedby')).toBe('form-1-fase-ajuda');
  });

  it('mantém obrigatoriedade desabilitado e cita o motivo durante a parada', () => {
    const controle = campo(montar(true), 'form-1-obrigatorio');
    expect(controle.disabled).toBe(true);
    expect(controle.getAttribute('aria-describedby')).toBe(
      'motivo-da-pagina form-1-obrigatorio-ajuda',
    );
  });

  it('mantém a descrição de obrigatoriedade com a edição liberada', () => {
    const controle = campo(montar(), 'form-1-obrigatorio');
    expect(controle.getAttribute('aria-describedby')).toBe('form-1-obrigatorio-ajuda');
  });

  it('mantém consequência desabilitado e cita o motivo durante a parada', () => {
    const controle = campo(montar(true), 'form-1-consequencia');
    expect(controle.disabled).toBe(true);
    expect(controle.getAttribute('aria-describedby')).toBe('motivo-da-pagina');
  });

  it('mantém a descrição de consequência com a edição liberada', () => {
    const controle = campo(montar(), 'form-1-consequencia');
    expect(controle.getAttribute('aria-describedby')).toBe(null);
  });

  it('não cita o motivo da página quando outra regra impede alternar a obrigatoriedade', () => {
    const tela = montar(false, (aba) => ({
      ...aba,
      obrigatoriedade: { ...aba.obrigatoriedade, podeAlternar: false },
    }));
    const controle = campo(tela, 'form-1-obrigatorio');
    expect(controle.disabled).toBe(true);
    expect(controle.getAttribute('aria-describedby')).toBe('form-1-obrigatorio-ajuda');
  });

  it('mostra texto sem citar o motivo da página em consulta', () => {
    const tela = montar();
    TestBed.inject(ProcessoSeletivoStore).publicacaoNaoConfirmada.set(true);
    tela.detectChanges();
    const host = tela.nativeElement as HTMLElement;
    expect(host.querySelector('input, select')).toBeNull();
    expect(host.querySelector('[aria-describedby~="motivo-da-pagina"]')).toBeNull();
    expect(host.textContent).toContain('LAUDO');
  });
});
