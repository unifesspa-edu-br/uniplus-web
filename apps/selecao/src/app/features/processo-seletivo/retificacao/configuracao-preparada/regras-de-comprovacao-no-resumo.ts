import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoRegraDeComprovacao,
} from '@uniplus/shared-data/selecao';
import {
  composicaoResumida,
  repeticaoResumida,
} from '../../wizard/passos/fase/resumo-da-exigencia';
import { MUDANCA_DE_ORDEM, ordemQueMuda } from './ordem-no-resumo';
import { compararRegras, mudaAOrdemDosItens, type RegraDescrita } from './pares-das-regras';
import { semCamposSomenteDeLeitura } from './sem-campos-somente-de-leitura';
import {
  situacaoComDetalhes,
  type Comparacao,
  type DetalheNoArquivo,
  type ItemComDetalhes,
  type NomesDosCadastros,
  type SituacaoNoArquivo,
} from './situacao-no-arquivo';

type Documento = DocumentoDaConfiguracao;
type Regra = DocumentoDaConfiguracaoRegraDeComprovacao;
type RegraNoResumo = RegraDescrita & ItemComDetalhes;

export function mudancasDasRegrasDeComprovacao(
  publicado: Documento,
  arquivo: Documento,
  nomes: NomesDosCadastros,
): SituacaoNoArquivo[] {
  const regras = compararRegras(regrasDescritas(publicado, nomes), regrasDescritas(arquivo, nomes));
  return [
    situacaoComDetalhes('Incluídas', regras.incluidas),
    situacaoComDetalhes('Retiradas', regras.retiradas),
    situacaoComDetalhes('Alteradas em outros dados', regras.alteradas.map(comAvisoDaOrdem)),
    situacaoComDetalhes(MUDANCA_DE_ORDEM, ordemDasRegras(regras.comparacao)),
  ];
}

/** A API apresenta os documentos pedidos, e os que faltam, na ordem das regras. */
function ordemDasRegras(comparacao: Comparacao<RegraNoResumo>): ItemComDetalhes[] {
  const ordem = ordemQueMuda(comparacao, ({ nome }) => nome);
  if (!ordem) return [];
  const detalhes = [
    { texto: 'Antes', itens: ordem.antes },
    { texto: 'Agora', itens: ordem.agora },
  ];
  return [{ nome: 'A ordem das regras de comprovação muda', detalhes }];
}

function comAvisoDaOrdem(par: { antes: RegraNoResumo; depois: RegraNoResumo }): ItemComDetalhes {
  const { nome, detalhes } = par.depois;
  if (!mudaAOrdemDosItens(par)) return par.depois;
  return { nome, detalhes: [{ texto: 'A ordem do que a regra reúne muda' }, ...detalhes] };
}

function regrasDe(documento: Documento): readonly Regra[] {
  return semCamposSomenteDeLeitura(documento).documentosExigidos?.regrasDeComprovacao ?? [];
}

function regrasDescritas(documento: Documento, nomes: NomesDosCadastros): RegraNoResumo[] {
  const textos = new TextosDaRegra(documento, nomes);
  const descrita = (regra: Regra): RegraNoResumo => {
    const itens = (regra.itens ?? []).map(descrita);
    const nome = textos.nome(regra);
    return {
      regra,
      nome,
      detalhes: oQueReune(textos.itens(regra)),
      descricao: JSON.stringify([nome, itens.map(({ descricao }) => descricao).sort()]),
      itens,
    };
  };
  return regrasDe(documento).map(descrita);
}

function oQueReune(documentos: readonly string[]): DetalheNoArquivo[] {
  if (!documentos.length) return [];
  return [{ texto: `O que a regra reúne: ${documentos.length}`, itens: documentos }];
}

class TextosDaRegra {
  constructor(
    private readonly documento: Documento,
    private readonly nomes: NomesDosCadastros,
  ) {}

  nome(regra: Regra): string {
    const forma = this.forma(regra);
    const repeticao = this.repeticao(regra);
    const consequencia = this.nomes.rotulos.get(regra.consequenciaDoDescumprimento ?? '');
    return [forma, repeticao, consequencia && `se faltar: ${consequencia}`]
      .filter(Boolean)
      .join('; ');
  }

  itens(regra: Regra): string[] {
    return (regra.itens ?? []).map((item) => this.porExtenso(item));
  }

  private porExtenso(regra: Regra): string {
    const itens = this.itens(regra);
    return itens.length ? `${this.nome(regra)} (${itens.join('; ')})` : this.nome(regra);
  }

  private forma(regra: Regra): string {
    if (regra.forma === 'DOCUMENTO') return this.nomeDoDocumento(regra.exigenciaChave);
    const itens = regra.itens ?? [];
    const { length } = itens;
    if (regra.forma === 'TODOS_OS_ITENS') {
      if (itens.some(({ forma }) => forma !== 'DOCUMENTO')) return `Todos os ${length} itens`;
      return length === 1 ? 'Um documento' : composicao('TODOS_OS_ITENS', length);
    }
    return composicao('QUANTIDADE_MINIMA_DE_ITENS', length, regra.quantidadeMinima);
  }

  private nomeDoDocumento(chave: string | undefined): string {
    const exigencias = this.documento.documentosExigidos?.exigencias ?? [];
    const exigencia = exigencias.find((item) => item.chave === chave);
    return exigencia ? this.nomes.exigencia(exigencia) : 'Documento que não está no arquivo';
  }

  private repeticao({ grupoDoFormularioParaRepeticao: codigo }: Regra): string {
    if (!codigo) return '';
    const grupos = (this.documento.formularios ?? []).flatMap(({ grupos }) => grupos ?? []);
    const rotulo = grupos.find((grupo) => grupo.codigo === codigo)?.rotulo?.trim();
    return minusculaInicial(repeticaoResumida(rotulo ? `“${rotulo}”` : 'grupo do formulário'));
  }
}

function composicao(
  forma: 'TODOS_OS_ITENS' | 'QUANTIDADE_MINIMA_DE_ITENS',
  alternativas: number,
  quantidadeMinima?: number | null,
): string {
  return composicaoResumida({ forma, alternativas, quantidadeMinima: quantidadeMinima ?? null });
}

function minusculaInicial(texto: string): string {
  return texto.charAt(0).toLocaleLowerCase('pt-BR') + texto.slice(1);
}
