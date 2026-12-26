import type { MudancaNaLista } from './mudancas-na-lista-de-documentos';

/** O que o leitor de tela ouve das mudanças na lista de documentos, uma frase por mudança. */
export function anuncioDasMudancas(mudancas: readonly MudancaNaLista[]): string {
  return mudancas.map((mudanca) => `${textoDaMudanca(mudanca)}.`).join(' ');
}

function textoDaMudanca({ tipo, escolha, texto }: MudancaNaLista): string {
  switch (tipo) {
    case 'PASSOU':
      return `Passou a ser exigido${escolha ? ', à sua escolha' : ''}: ${texto}`;
    case 'DEIXOU':
      return `Deixou de ser exigido: ${texto}`;
    case 'MUDOU_A_ESCOLHA':
      return `Mudou a escolha: ${texto}`;
  }
}
