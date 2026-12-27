import { computed, inject, type Signal } from '@angular/core';

import { emAnaliseComigo } from '../cadastro/em-analise-comigo';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { GravacaoDoRascunho } from '../cadastro/gravacao-do-rascunho';
import { AtosDaPreAnalise } from './atos-da-pre-analise';
import { motivoParaNaoPedir } from './impedimentos-da-pre-analise';

export function acompanharMotivoParaNaoPedir(): Signal<string | null> {
  const leitura = inject(LeituraDoCadastro);
  const gravacao = inject(GravacaoDoRascunho);
  return computed(() => {
    const pre = leitura.cadastro()?.preAnalise;
    const quantidade = Object.keys(gravacao.pedidos.emTela()).length;
    return pre ? motivoParaNaoPedir(pre, quantidade) : null;
  });
}

/** Se o cadastro está em pré-análise com a própria pessoa. */
export function acompanharPreparo(): Signal<boolean> {
  const leitura = inject(LeituraDoCadastro);
  return computed(() => {
    const cadastro = leitura.cadastro();
    return cadastro !== null && emAnaliseComigo(cadastro);
  });
}

/** Só quem está com o cadastro em análise o prepara, e não enquanto a conclusão não se resolve. */
export function acompanharEdicao(): Signal<boolean> {
  const emPreparo = acompanharPreparo();
  const atos = inject(AtosDaPreAnalise);
  return computed(() => emPreparo() && !atos.concluindo());
}
