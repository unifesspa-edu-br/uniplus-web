import { ElementRef, type Type, reflectComponentType, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import {
  BUSCA_DE_CEP,
  BUSCA_DE_MUNICIPIOS,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { provedoresDosCadastros } from './provedores-dos-cadastros.testing';

/** Um formulário ou diálogo que recebe o texto do erro, montado sozinho. */
export interface Aviso {
  readonly componente: Type<object>;
  /** O título de quando a API recusa. */
  readonly titulo: string;
  readonly servicos?: readonly Type<object>[];
  /** O que o componente exige além do erro; `entrada` diz o nome do erro quando não é `erro`. */
  readonly entradas?: () => Record<string, unknown>;
}

/** Entradas que se repetem; cada componente recebe só as que declara. */
const COMUNS: Readonly<Record<string, unknown>> = {
  aberto: true,
  visible: true,
  modo: 'criar',
  titulo: 'Cadastro',
  heading: 'Confirmar',
  confirmLabel: 'Confirmar',
  anuncio: '',
  salvando: false,
  gravando: false,
  enviando: false,
  erroDoEndereco: null,
};

export const controle = (): FormControl<string> => new FormControl('', { nonNullable: true });

export const leitura = () =>
  TestBed.runInInjectionContext(() =>
    acompanharLeitura({
      falha: signal(null),
      pendente: signal(false),
      recarregar: () => undefined,
      destino: () => null,
    }),
  );

function prepararAmbiente(servicos: readonly Type<object>[]): void {
  TestBed.configureTestingModule({
    providers: [
      ...provedoresDosCadastros(),
      { provide: BUSCA_DE_CEP, useValue: {} },
      { provide: BUSCA_DE_MUNICIPIOS, useValue: {} },
      { provide: ElementRef, useValue: new ElementRef(document.body) },
      ...servicos,
    ],
  });
}

/** O componente montado com o texto do caso na entrada do erro. */
function montar(caso: Aviso, texto: string): void {
  const entradas: Record<string, unknown> = { ...COMUNS, ...caso.entradas?.() };
  entradas[String(entradas['entrada'] ?? 'erro')] = texto;
  const fixture = TestBed.createComponent(caso.componente);
  for (const { templateName } of reflectComponentType(caso.componente)?.inputs ?? []) {
    if (templateName in entradas) {
      fixture.componentRef.setInput(templateName, entradas[templateName]);
    }
  }
  fixture.detectChanges();
}

/** Os títulos dos avisos que mostram o texto, no componente montado. */
export function titulosDoAviso(caso: Aviso, texto: string): (string | undefined)[] {
  prepararAmbiente(caso.servicos ?? []);
  montar(caso, texto);
  return [...document.body.querySelectorAll('ui-alert')]
    .filter((aviso) => aviso.textContent?.includes(texto))
    .map((aviso) => aviso.querySelector('.alert__title')?.textContent?.trim());
}
