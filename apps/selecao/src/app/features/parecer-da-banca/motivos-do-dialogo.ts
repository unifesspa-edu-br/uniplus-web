import { InjectionToken, inject, type Signal } from '@angular/core';
import type { MotivoDeDecisaoDto } from '@uniplus/shared-data/selecao';
import { MotivosDoParecer } from './motivos-do-parecer';

/** O tipo pelo qual o cadastro de motivos é lido, no ato que usa o cadastro. */
export const TIPO_DOS_MOTIVOS_DO_CADASTRO = new InjectionToken<
  MotivoDeDecisaoDto['tipo']['codigo']
>('TIPO_DOS_MOTIVOS_DO_CADASTRO');

export interface MotivoDoDialogo {
  readonly id: string;
  readonly descricao: string;
}

/** Os motivos que o diálogo em conjunto oferece. O ato com motivos próprios fornece esta classe. */
export abstract class MotivosDoDialogo {
  abstract readonly disponiveis: Signal<readonly MotivoDoDialogo[]>;
  abstract readonly carregando: Signal<boolean>;
  abstract readonly erro: Signal<string | null>;
  abstract carregar(): void;
  abstract recarregar(): void;
}

/** Sem motivos próprios do ato, o diálogo oferece os favoráveis do cadastro. */
export function motivosDoDialogo(): MotivosDoDialogo {
  return inject(MotivosDoDialogo, { optional: true }) ?? favoraveisDoCadastro();
}

function favoraveisDoCadastro(): MotivosDoDialogo {
  const cadastro = inject(MotivosDoParecer);
  return {
    disponiveis: cadastro.favoraveis,
    carregando: cadastro.carregando,
    erro: cadastro.erro,
    carregar: () => cadastro.carregar(),
    recarregar: () => cadastro.recarregar(),
  };
}
