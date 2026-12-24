import type { LinhaDaDecisao } from './linha-da-decisao';

export function idsParaDeferirNaPagina(linhas: readonly LinhaDaDecisao[]): string[] {
  return linhas
    .filter((linha) => linha.podeDeferir && !linha.parecerVigente)
    .map((linha) => linha.inscricao.id);
}
export function textoDaConfirmacao(quantidade: number): string {
  return `Confirmar deferimento de ${quantidade} ${quantidade === 1 ? 'inscrição' : 'inscrições'}`;
}
export function textoDoProgresso(feitas: number, total: number): string {
  return `Deferidas ${feitas.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}`;
}
