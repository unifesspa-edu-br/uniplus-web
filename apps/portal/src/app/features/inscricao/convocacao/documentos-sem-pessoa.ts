import { type Signal, computed, effect, signal, untracked } from '@angular/core';
import {
  type DocumentosAvaliados,
  type FormularioNoProcesso,
  type SimulacaoDoFormulario,
  documentosDoFormulario,
} from '@uniplus/shared-inscricao/formulario';

interface FontesDoAviso {
  /** Muda a cada formulário aberto. */
  readonly abertura: Signal<unknown>;
  readonly naTela: Signal<SimulacaoDoFormulario['grupos'] | undefined>;
  readonly gravadas: Signal<ReadonlySet<string>>;
  /** O formulário que a tela mostra; nulo quando ela não mostra nenhum. */
  readonly formulario: Signal<FormularioNoProcesso | null>;
  /** Os documentos de todas as fases e formulários, como a avaliação os traz. */
  readonly documentos: Signal<DocumentosAvaliados | null>;
}

/** O que a tela mostra e o leitor de tela anuncia. */
export interface AvisoDeDocumentosSemPessoa {
  readonly titulo: string;
  readonly pedido: string;
  readonly orientacao: string;
}

/**
 * O aviso dos documentos sem pessoa do formulário aberto, ou nulo quando não há nenhum. Chamar ao
 * construir a página.
 */
export function avisoDeDocumentosSemPessoa(
  fontes: FontesDoAviso,
): Signal<AvisoDeDocumentosSemPessoa | null> {
  const nomes = documentosSemPessoa(fontes);
  return computed(() => (nomes().length > 0 ? avisoDos(nomes()) : null));
}

function avisoDos(nomes: readonly string[]): AvisoDeDocumentosSemPessoa {
  return {
    titulo: 'Há documento que esta página não mostra',
    pedido: `O processo seletivo pede documento de pessoa da família não identificada: ${nomes.join(', ')}.`,
    orientacao: 'Não é possível anexá-lo por aqui. Procure o atendimento do processo seletivo.',
  };
}

/**
 * Os documentos ainda por enviar de pessoa que o formulário não tem, como a declarada só num formulário
 * anterior: a lista de envio não os mostra, por não saber de quem são.
 */
function documentosSemPessoa(fontes: FontesDoAviso): Signal<readonly string[]> {
  const daTela = pessoasQueATelaTeve(fontes);
  return computed(() => {
    const gravadas = fontes.gravadas();
    const semPessoa = documentosDoFormularioAberto(fontes)
      .filter((d) => d.exigido && !d.atendido && !d.dispensadoPeloGrupo)
      .filter(({ ocorrenciaId: id }) => id !== null && !gravadas.has(id) && !daTela().has(id));
    return [...new Set(semPessoa.map(({ nome }) => nome))];
  });
}

function documentosDoFormularioAberto({ documentos, formulario }: FontesDoAviso) {
  const avaliados = documentos();
  const aberto = formulario();
  if (avaliados === null || aberto === null) return [];
  return documentosDoFormulario(avaliados, aberto.faseId, aberto.codigo).documentos;
}

/**
 * A pessoa retirada agora ainda aparece na lista até chegar a nova, e não é desconhecida. A tela é lida
 * num efeito: antes dele o formulário pode ainda não ter recebido as entradas.
 */
function pessoasQueATelaTeve({ abertura, naTela }: FontesDoAviso): Signal<ReadonlySet<string>> {
  const vistas = signal({ abertura: null as unknown, ids: new Set<string>() });
  effect(() => {
    const atual = abertura();
    const ids = Object.values(naTela() ?? {}).flatMap((lista) => (lista ?? []).map(({ id }) => id));
    untracked(() =>
      vistas.update((antes) => {
        const anteriores = antes.abertura === atual ? antes.ids : [];
        return { abertura: atual, ids: new Set([...anteriores, ...ids]) };
      }),
    );
  });
  return computed(() => vistas().ids);
}
