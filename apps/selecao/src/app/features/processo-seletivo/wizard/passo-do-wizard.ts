import { InjectionToken, Provider, Type, forwardRef } from '@angular/core';

import { ValidacaoDoPasso } from './processo-seletivo.models';

export type OperacaoDaConfirmacao = 'gravacao' | 'publicacao';

/**
 * Resumo do que será gravado, exibido antes de qualquer requisição.
 * Declarado pelo passo que grava, porque é ele que conhece os campos.
 */
export interface ConfirmacaoDeGravacao {
  /** Sem o campo, a confirmação é de gravação. */
  readonly operacao?: OperacaoDaConfirmacao;
  readonly titulo: string;
  readonly aviso: string;
  readonly itens: readonly ItemDeConfirmacao[];
  readonly rotuloDeConfirmar: string;
}

/** Um campo do resumo de confirmação, com o rótulo que o operador viu. */
export interface ItemDeConfirmacao {
  readonly rotulo: string;
  readonly valor: string;
}

/** Em que circunstância o passo é gravado. */
export interface GravacaoDoPasso {
  /**
   * O operador confirmou o resumo de `confirmacaoDeGravacao()` logo antes. A regravação dos passos
   * anteriores na publicação não mostra resumo: o que só o resumo avisa não pode acontecer ali.
   */
  readonly confirmadaPeloOperador: boolean;
}

/**
 * O que o wizard espera de um passo. `validar()` é o mínimo; o resto é de quem
 * grava na API.
 *
 * A posição não está aqui de propósito: o passo não sabe se é o segundo ou o
 * quinto, e é isso que permite reordená-los sem tocar em nenhum.
 */
export interface PassoDoWizard {
  validar(): ValidacaoDoPasso;

  /** Grava na API antes de liberar o avanço. */
  persistir?(gravacao?: GravacaoDoPasso): Promise<ValidacaoDoPasso>;

  /**
   * Leva o foco ao primeiro campo que `validar()` recusou, abrindo a aba ou a seção que o guarda.
   * Resolve para `true` só quando o foco chegou ao campo; sem isso o wizard cai no aviso.
   */
  revelarCampoInvalido?(): Promise<boolean>;

  /** Rótulo do botão de avanço enquanto este passo estiver aberto. */
  rotuloDeAvanco?(): string;

  /** O que confirmar antes de gravar, ou `null` quando não há o que confirmar. */
  confirmacaoDeGravacao?(): ConfirmacaoDeGravacao | null;

  /**
   * Grava o que o passo deixou para depois de a classificação congelar o quadro de que depende.
   * A orquestração a chama logo depois de gravar a classificação, sem conhecer o passo.
   */
  gravarAposAClassificacao?(): Promise<ValidacaoDoPasso>;

  /**
   * O passo grava a classificação do processo. O servidor a confere contra o que o passo de
   * `gravarAposAClassificacao` já gravou, então a varredura da publicação grava aquele antes.
   */
  readonly gravaAClassificacao?: true;

  /**
   * Refaz, a partir do servidor, o que este passo cacheia para `validar()`
   * decidir. A maioria dos passos não tem cache — só a Revisão, cujo
   * checklist é lido uma vez e reaproveitado enquanto o operador estiver
   * nela. Sem isto, gravar de novo um passo anterior (`gravarPassosAnte-
   * riores`) não se reflete no checklist da Revisão, e `validar()` recusa
   * com a foto de antes da correção.
   */
  recarregarChecklist?(): Promise<void>;
}

/** Token pelo qual a página coleta os passos, na ordem do template. */
export const PASSO_DO_WIZARD = new InjectionToken<PassoDoWizard>('PassoDoWizard');

/**
 * Declara um componente como passo do wizard. `forwardRef` porque o provider é
 * avaliado enquanto a própria classe ainda está sendo definida.
 */
export function provePassoDoWizard(componente: Type<PassoDoWizard>): Provider {
  return { provide: PASSO_DO_WIZARD, useExisting: forwardRef(() => componente) };
}
