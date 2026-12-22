import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ComboboxComponent, type UiComboboxGroup } from './combobox';

export const GRUPOS: readonly UiComboboxGroup[] = [
  {
    label: 'Comprovação de renda',
    options: [
      { value: 'contracheque', label: 'Contracheque' },
      { value: 'irpf', label: 'Declaração de IRPF' },
    ],
  },
  {
    label: 'Identificação',
    options: [
      { value: 'rg', label: 'RG' },
      { value: 'cpf', label: 'CPF' },
    ],
  },
];

@Component({
  standalone: true,
  imports: [ComboboxComponent],
  template: `
    <ui-combobox
      rotulo="Documentos"
      [grupos]="grupos()"
      [value]="escolhido()"
      (valueChange)="escolhido.set($event)"
    />
  `,
})
export class HospedeiroDeTeste {
  readonly grupos = signal(GRUPOS);
  readonly escolhido = signal('');
}

export function digitar<T>(fixture: ComponentFixture<T>, termo: string): void {
  const campo = (fixture.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;
  campo.value = termo;
  campo.dispatchEvent(new Event('input'));
  fixture.detectChanges();
}

/** Monta o combobox num hospedeiro e devolve o que os testes precisam para operá-lo. */
export async function montarCombobox() {
  await TestBed.configureTestingModule({ imports: [HospedeiroDeTeste] }).compileComponents();
  const fixture: ComponentFixture<HospedeiroDeTeste> = TestBed.createComponent(HospedeiroDeTeste);
  fixture.detectChanges();
  const nativo = fixture.nativeElement as HTMLElement;
  const campo = () => nativo.querySelector('input[role="combobox"]') as HTMLInputElement;
  const teclar = (key: string): void => {
    campo().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    fixture.detectChanges();
  };
  const opcoes = () => [...nativo.querySelectorAll<HTMLElement>('[role="option"]')];
  const escolherComOMouse = (indice: number): void => {
    opcoes()[indice].dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();
  };
  const clicar = (): void => {
    campo().click();
    fixture.detectChanges();
  };
  const focar = (): void => {
    campo().focus();
    fixture.detectChanges();
  };
  return {
    fixture,
    nativo,
    campo,
    digitar: (termo: string) => digitar(fixture, termo),
    teclar,
    opcoes,
    escolherComOMouse,
    clicar,
    focar,
  };
}

export function montarSolto(entradas: {
  rotulo: string;
  grupos: readonly UiComboboxGroup[];
  disabled?: boolean;
  contagemVisivel?: boolean;
  buscaExterna?: boolean;
  textoSemResultado?: string;
  textoSemBusca?: string;
}) {
  const fixture = TestBed.createComponent(ComboboxComponent);
  for (const [nome, valor] of Object.entries(entradas)) fixture.componentRef.setInput(nome, valor);
  fixture.detectChanges();
  return fixture;
}

export type CenarioDoCombobox = Awaited<ReturnType<typeof montarCombobox>>;
