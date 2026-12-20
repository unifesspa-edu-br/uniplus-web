import { computed, inject } from '@angular/core';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { versoesDiferentes } from '../../wizard/shared/comparacao-de-versoes-do-processo';
import { modalidadesDoDocumento } from './conjunto-do-documento';

export function conjuntoDoDocumentoParaTeste() {
  const edicao = inject(RetificacaoEmEdicao);
  return computed(
    () => {
      const documento = edicao.documento();
      return documento ? modalidadesDoDocumento(documento).sort() : [];
    },
    { equal: (a, b) => !versoesDiferentes(a, b) },
  );
}
