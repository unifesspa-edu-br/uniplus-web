import type { CadastroAbertoDto } from '@uniplus/shared-data/selecao';

import type { PorChave } from './mudancas-por-gravar';
import { chaveDoItem, itemDoPonto, pontosDoCadastro } from './pontos-do-cadastro';

/** O nome de cada coisa que o rascunho cita pelo identificador. */
export interface RotulosDoRascunho {
  readonly itensDaLista: PorChave<string>;
  readonly pontos: PorChave<string>;
  readonly motivos: PorChave<string>;
}

export const SEM_ROTULOS: RotulosDoRascunho = { itensDaLista: {}, pontos: {}, motivos: {} };

/** O que saiu do cadastro continua com nome, para dizer a que se refere o que não foi gravado. */
export function comOsNomesAnteriores(
  novos: RotulosDoRascunho,
  anteriores: RotulosDoRascunho,
): RotulosDoRascunho {
  return {
    ...novos,
    itensDaLista: { ...anteriores.itensDaLista, ...novos.itensDaLista },
    pontos: { ...anteriores.pontos, ...novos.pontos },
  };
}

export function rotulosDoRascunho(cadastro: CadastroAbertoDto): RotulosDoRascunho {
  const pontos = pontosDoCadastro(cadastro).flatMap((ponto) => {
    const item = itemDoPonto(ponto);
    return item ? [[chaveDoItem(item), ponto.titulo]] : [];
  });
  const motivos = cadastro.preAnalise?.motivos ?? [];
  return {
    itensDaLista: Object.fromEntries(cadastro.itensDeConferencia.map((i) => [i.chave, i.texto])),
    pontos: Object.fromEntries(pontos),
    motivos: Object.fromEntries(motivos.map((motivo) => [motivo.motivoId, motivo.descricao])),
  };
}
