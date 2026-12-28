export function textoDoVotoDaPresidencia(codigo: string | null | undefined): string | null {
  return codigo === 'uniplus.selecao.banca.votos_insuficientes_para_encerrar'
    ? 'Falta o voto da presidência.'
    : null;
}
