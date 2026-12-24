import type { EdicaoDaPessoaNoCalculoDto } from '@uniplus/shared-data/selecao';

import { eliminacao, nota } from '../pessoas-do-curso/linha-da-pessoa';

/** O que a tela escreve de uma edição comparada. */
export interface EdicaoNaTela {
  readonly edicao: string;
  readonly titulo: string;
  readonly dados: readonly { readonly rotulo: string; readonly valor: string }[];
  readonly eliminacao: string | null;
  readonly areas: readonly {
    readonly nome: string;
    readonly nota: string;
    readonly presenca: string;
  }[];
}

function dadosDa(edicao: EdicaoDaPessoaNoCalculoDto): EdicaoNaTela['dados'] {
  const pares: (readonly [string, string | null | undefined])[] = [
    ['Situação', edicao.situacao.rotulo],
    ['Nota', nota(edicao.valor)],
    ['Nota sem o acréscimo', semAcrescimo(edicao)],
    ['Motivo da escolha', edicao.motivoDaEscolha?.rotulo],
    ['Área que decidiu a escolha', edicao.areaDoDesempate?.rotulo],
  ];
  return pares.flatMap(([rotulo, valor]) => (valor ? [{ rotulo, valor }] : []));
}

/** Só quando o acréscimo mudou o valor: igual à nota, a linha repetiria o número. */
function semAcrescimo({ valor, valorSemAcrescimo }: EdicaoDaPessoaNoCalculoDto): string | null {
  if (valorSemAcrescimo === null || valorSemAcrescimo === valor) return null;
  return nota(valorSemAcrescimo);
}

export function edicaoNaTela(edicao: EdicaoDaPessoaNoCalculoDto): EdicaoNaTela {
  const semElaNaoConta = edicao.causas.length > 0;
  return {
    edicao: edicao.edicao,
    titulo: `ENEM ${edicao.edicao}${edicao.usada ? ' — edição usada' : ''}`,
    dados: dadosDa(edicao),
    eliminacao: semElaNaoConta ? eliminacao(edicao) : null,
    areas: edicao.notasDasAreas.map(({ area, nota: valor, presente }) => ({
      nome: area.rotulo,
      nota: nota(valor),
      presenca: presente ? 'Presente' : 'Ausente',
    })),
  };
}
