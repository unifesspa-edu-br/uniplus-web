import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { escolherTipoDeReferencia } from '../../../shared/exigencias/edicao-do-prazo-e-da-validade';
import { CatalogoDosTiposDaDataDeReferencia } from '../../cronograma/catalogos/catalogo-dos-tipos-da-data-de-referencia.service';
import { FormularioDoCronograma } from '../../cronograma/servicos/formulario-do-cronograma.service';
import { ReferenciaDeDataComponent } from './referencia-de-data.component';

function configurarProvedores(repetir: ReturnType<typeof vi.fn>) {
  const catalogo = {
    carregar: vi.fn(),
    repetir,
    erro: signal('Falha na leitura.'),
    situacao: signal('falhou'),
    tiposDaDataDeReferencia: signal([]),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogoDosTiposDaDataDeReferencia, useValue: catalogo },
      { provide: FormularioDoCronograma, useValue: { linhaDoTempo: signal([]) } },
    ],
  });
}

function criarReferencia(desabilitado: boolean, motivo: string | null, tipo: string) {
  const tela = TestBed.createComponent(ReferenciaDeDataComponent);
  tela.componentRef.setInput('referencia', tipo ? escolherTipoDeReferencia(tipo) : null);
  tela.componentRef.setInput('documentoId', 'documento');
  tela.componentRef.setInput('caminho', 'documento.requisitos.validade.referencia');
  tela.componentRef.setInput('idBase', 'referencia');
  tela.componentRef.setInput('desabilitado', desabilitado);
  tela.componentRef.setInput('idDoMotivo', motivo);
  tela.detectChanges();
  return tela;
}

function montar(desabilitado: boolean, motivo: string | null, tipo = '') {
  const repetir = vi.fn();
  configurarProvedores(repetir);
  const tela = criarReferencia(desabilitado, motivo, tipo);
  const tentativa = (tela.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
    'ui-falha-de-leitura-do-campo button',
  );
  return { tentativa, repetir, tela };
}

describe('motivo na referência de data', () => {
  it.each([
    ['', null],
    ['DATA_ESPECIFICA', 'data'],
    ['INICIO_DA_FASE', 'fase'],
    ['FIM_DA_FASE', 'fase'],
  ])('altera a disponibilidade dos campos para %s', (tipo, campo) => {
    const { tela } = montar(true, null, tipo);
    const raiz = tela.nativeElement as HTMLElement;
    const campos = ['tipo', ...(campo ? [campo] : [])];
    for (const nome of campos) {
      expect(raiz.querySelector<HTMLInputElement>(`#referencia-${nome}`)?.disabled).toBe(true);
    }
    tela.componentRef.setInput('desabilitado', false);
    tela.detectChanges();
    for (const nome of campos) {
      expect(raiz.querySelector<HTMLInputElement>(`#referencia-${nome}`)?.disabled).toBe(false);
    }
  });
  it('mantém a tentativa acessível e protegida com edição parada', () => {
    const { tentativa, repetir } = montar(true, 'motivo');
    expect(tentativa).toBeTruthy();
    expect(tentativa?.getAttribute('aria-disabled')).toBe('true');
    expect(tentativa?.disabled).toBe(false);
    expect(tentativa?.getAttribute('aria-describedby')).toBe('motivo');
    tentativa?.click();
    expect(repetir).not.toHaveBeenCalled();
  });

  it('permite nova tentativa com edição liberada', () => {
    const { tentativa, repetir } = montar(false, 'motivo');
    expect(tentativa?.getAttribute('aria-disabled')).toBeNull();
    expect(tentativa?.getAttribute('aria-describedby')).toBeNull();
    tentativa?.click();
    expect(repetir).toHaveBeenCalledOnce();
  });

  it('mantém a tentativa indisponível sem descrição quando não há id', () => {
    const { tentativa } = montar(true, null);
    expect(tentativa?.getAttribute('aria-disabled')).toBe('true');
    expect(tentativa?.getAttribute('aria-describedby')).toBeNull();
  });
});
