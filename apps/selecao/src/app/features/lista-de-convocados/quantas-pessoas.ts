export function quantasPessoas(quantidade: number): string {
  return quantidade === 1 ? '1 pessoa' : `${quantidade} pessoas`;
}

export function pessoasEncontradas(total: number): string {
  return `${quantasPessoas(total)} ${total === 1 ? 'encontrada' : 'encontradas'}.`;
}
