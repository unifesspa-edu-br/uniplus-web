import type { LinhaDaPessoa } from '../pessoas-do-curso/linha-da-pessoa';

const emLinha = (itens: readonly string[]): string => itens.join('; ');

/** O que a consulta omite para quem não tem a permissão não aparece, nem como vazio. */
function dadosRestritos(linha: LinhaDaPessoa): readonly (readonly [string, string])[] {
  return [
    ['Modalidades em que concorre', emLinha(linha.modalidades)],
    ['Vaga ocupada', linha.vaga ?? 'Nenhuma'],
    ['Lista de espera', emLinha(linha.colocacoes)],
    ['Desempate', emLinha(linha.desempate)],
  ];
}

/** Os dados da pessoa no curso, os mesmos da linha dela na lista. */
export function resumoDaPessoa(linha: LinhaDaPessoa, podeVerModalidade: boolean) {
  const gerais: readonly (readonly [string, string])[] = [
    ['Posição', linha.posicao],
    ['Empate', linha.empate ?? ''],
    ['Nota final', linha.nota],
    ['Nota sem o acréscimo', linha.notaSemAcrescimo ?? ''],
    ['Opção', linha.opcao],
    ['Situação', linha.situacao],
  ];
  const restritos = podeVerModalidade ? dadosRestritos(linha) : [];
  return [...gerais, ...restritos].flatMap(([rotulo, valor]) =>
    valor === '' ? [] : [{ rotulo, valor }],
  );
}
