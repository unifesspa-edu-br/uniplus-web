import { computed } from '@angular/core';

import type { StepItem } from '@uniplus/shared-ui/components';
import { BLOCO_COMPROVACAO_DOCUMENTAL, type PassoPrefixado } from './formulario-do-candidato.model';
import type { NavegacaoDosPassos } from './navegacao-dos-passos';
import type { PassoDoFormulario } from './passos-do-formulario';

/** O que o indicador mostra dos passos: o que a tela sabe e a navegação não. */
export interface FontesDoIndicador {
  readonly navegacao: NavegacaoDosPassos;
  readonly passos: () => readonly PassoDoFormulario[];
  readonly tituloDoProximoFormulario: () => string | null;
  readonly passosPrefixados: () => readonly PassoPrefixado[];
  /** As chaves das seções com pendência: a seção concluída que ainda tem uma mostra o erro. */
  readonly comPendencia: () => ReadonlySet<string>;
  /** As chaves das seções que não passam por concluídas, com pendência ou à espera de algo. */
  readonly semConclusao: () => ReadonlySet<string>;
  /** As chaves das seções com pergunta sem resposta, entre as que têm pendência. */
  readonly comPerguntaSemResposta: () => ReadonlySet<string>;
  /** Se o servidor recusou alguma resposta da seção. */
  readonly comRecusa: (passo: PassoDoFormulario) => boolean;
}

/** Como os passos se apresentam ao candidato: o indicador, a posição, o progresso e os rótulos dos botões. */
export class IndicadorDosPassos {
  private readonly temPrefixados = computed(() => this.fontes.passosPrefixados().length > 0);
  readonly itens = computed(() => itensDosPassos(this.fontes));
  readonly progresso = computed(
    () =>
      (this.itens().filter((item) => item.concluido === true).length /
        this.fontes.navegacao.total()) *
      100,
  );
  readonly posicao = computed(
    () =>
      `${this.temPrefixados() ? 'Passo' : 'Seção'} ${this.fontes.navegacao.indice() + 1} de ${this.fontes.navegacao.total()}`,
  );
  readonly anterior = computed(
    () => this.itens()[this.fontes.navegacao.indice() - 1]?.rotulo ?? null,
  );
  readonly seguinte = computed(
    () =>
      this.itens()[this.fontes.navegacao.indice() + 1]?.rotulo ??
      this.fontes.tituloDoProximoFormulario(),
  );
  readonly rotuloDaNavegacaoEntreSecoes = computed(() =>
    this.temPrefixados() ? 'Passo anterior e seguinte' : 'Seção anterior e seguinte',
  );
  readonly rotuloDaNavegacao = computed(() =>
    this.temPrefixados() ? 'Passos da inscrição' : 'Seções do formulário',
  );
  readonly nomeDaLista = computed(() => (this.temPrefixados() ? 'passos' : 'seções'));
  readonly tituloDoPassoAtual = computed(
    () =>
      this.fontes.navegacao.prefixadoAtual()?.titulo ??
      this.fontes.navegacao.passoAtual()?.titulo ??
      '',
  );

  constructor(private readonly fontes: FontesDoIndicador) {}
}

type PassoNoIndicador = Omit<StepItem, 'status'>;

function estadoDoPrefixado(passo: PassoPrefixado): PassoNoIndicador {
  return {
    chave: passo.chave,
    rotulo: passo.titulo,
    concluido: passo.concluido === true,
    comErro: passo.comErro === true,
  };
}

function estadoDaSecao(passo: PassoDoFormulario, fontes: FontesDoIndicador): PassoNoIndicador {
  const pendente =
    fontes.navegacao.mostraPendencia(passo) && fontes.comPendencia().has(passo.chave);
  const recusada = fontes.comRecusa(passo);
  return {
    chave: passo.chave,
    rotulo: passo.titulo,
    concluido: fontes.navegacao.concluido(passo) && !fontes.semConclusao().has(passo.chave),
    comErro: recusada || pendente,
    descricaoDoErro: pendente && !recusada ? descricaoDaFalta(passo, fontes) : undefined,
  };
}

/** A seção dos documentos só pede arquivos: o que falta nela não é pergunta. */
function descricaoDaFalta(passo: PassoDoFormulario, fontes: FontesDoIndicador): string | undefined {
  if (!fontes.comPerguntaSemResposta().has(passo.chave)) return undefined;
  return passo.bloco === BLOCO_COMPROVACAO_DOCUMENTAL
    ? 'com documento por enviar'
    : 'com pergunta sem resposta';
}

function itemNoIndicador(passo: PassoNoIndicador, chaveAtual: string | null): StepItem {
  return {
    ...passo,
    status: passo.chave === chaveAtual ? 'active' : passo.concluido ? 'done' : 'unvisited',
  };
}

function itensDosPassos(fontes: FontesDoIndicador): StepItem[] {
  const passos = [
    ...fontes.passosPrefixados().map(estadoDoPrefixado),
    ...fontes.passos().map((passo) => estadoDaSecao(passo, fontes)),
  ];
  return passos.map((passo) => itemNoIndicador(passo, fontes.navegacao.chaveAtual()));
}
