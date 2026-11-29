import { DestroyRef, inject, signal, type WritableSignal } from '@angular/core';
import { ProblemI18nService } from '@uniplus/shared-core/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, type Observer, type ObservedValueOf } from 'rxjs';
import {
  VocabulariosDeConfiguracaoApi,
  type VocabulariosDeConfiguracao,
} from '@uniplus/shared-data/configuracao';

export function carregarVocabulario<K extends keyof VocabulariosDeConfiguracao>(nome: K) {
  const api = inject(VocabulariosDeConfiguracaoApi);
  const destroyRef = inject(DestroyRef);
  const estado = criarEstado<VocabulariosDeConfiguracao[K]>();
  const problemas = inject(ProblemI18nService);
  const recarregar = (): void => {
    if (estado.carregando()) return;
    estado.carregando.set(true);
    lerOpcoes(api.listar(nome), destroyRef, estado, problemas);
  };
  recarregar();
  return { ...somenteLeitura(estado), recarregar };
}

function criarEstado<T>() {
  return {
    opcoes: signal<readonly T[]>([]),
    falhou: signal(false),
    erro: signal<string | null>(null),
    carregando: signal(false),
  };
}

function somenteLeitura<T>(estado: EstadoDoVocabulario<T>) {
  return {
    opcoes: estado.opcoes.asReadonly(),
    falhou: estado.falhou.asReadonly(),
    erro: estado.erro.asReadonly(),
    carregando: estado.carregando.asReadonly(),
  };
}

interface EstadoDoVocabulario<T> {
  opcoes: WritableSignal<readonly T[]>;
  falhou: WritableSignal<boolean>;
  erro: WritableSignal<string | null>;
  carregando: WritableSignal<boolean>;
}

type LeituraDoVocabulario = ReturnType<VocabulariosDeConfiguracaoApi['listar']>;

function lerOpcoes<T>(
  leitura: LeituraDoVocabulario,
  destroyRef: DestroyRef,
  estado: EstadoDoVocabulario<T>,
  problemas: ProblemI18nService,
): void {
  estado.falhou.set(false);
  estado.erro.set(null);
  leitura
    .pipe(
      takeUntilDestroyed(destroyRef),
      finalize(() => estado.carregando.set(false)),
    )
    .subscribe(observadorDaLeitura(estado, problemas));
}

function observadorDaLeitura<T>(
  estado: EstadoDoVocabulario<T>,
  problemas: ProblemI18nService,
): Partial<Observer<ObservedValueOf<LeituraDoVocabulario>>> {
  return {
    next: (resultado) => {
      if (resultado.ok) estado.opcoes.set(resultado.data as readonly T[]);
      else registrarFalha(estado, problemas.mensagemDaFalha(resultado));
    },
    error: (erro: unknown) => registrarFalha(estado, problemas.mensagemDaFalha(erro)),
  };
}

function registrarFalha<T>(estado: EstadoDoVocabulario<T>, mensagem: string): void {
  estado.falhou.set(true);
  estado.erro.set(mensagem);
}
