import type { TextosDoAto } from '../../parecer-da-banca/ato-do-parecer';
import { textoDaConfirmacao, textoDoProgresso } from './pedido-de-deferimento';

function textoDoResultadoParcial(feitas: number, total: number): string {
  if (feitas === 0) return 'Nenhuma inscrição foi deferida.';
  const verbo = feitas === 1 ? 'Foi deferida' : 'Foram deferidas';
  const quantas = `${feitas.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}`;
  const inscricoes = total === 1 ? 'inscrição' : 'inscrições';
  return `${verbo} ${quantas} ${inscricoes} antes da interrupção. As demais continuam sem parecer.`;
}

export const TEXTOS_DA_HOMOLOGACAO: TextosDoAto = {
  pagina: {
    titulo: 'Decisão das inscrições',
    verificandoAcesso: 'Verificando o acesso à decisão das inscrições',
    acessoNegado: 'Você não tem acesso à decisão desta banca.',
  },
  emConjunto: {
    titulo: 'Deferir inscrições',
    semInscricoes: 'Não há inscrições para deferir neste escopo.',
    repitaOEnvio: 'Repita-o para saber o resultado; só depois é possível deferir outro grupo.',
    semMotivoCadastrado:
      'Não há motivo cadastrado para este parecer na homologação das inscrições. Peça o cadastro do motivo à unidade responsável e tente de novo.',
    legendaDoMotivo: 'Motivo do deferimento das inscrições escolhidas',
    escolhaOMotivo: 'Escolha o motivo para deferir as inscrições.',
    pedidoInterrompido: 'O pedido foi interrompido; feche e abra de novo para deferir outro grupo.',
    operacaoEmCurso: 'Aguarde o deferimento das inscrições terminar.',
    confirmacao: textoDaConfirmacao,
    progresso: textoDoProgresso,
    conclusao: (feitas) => `${feitas.toLocaleString('pt-BR')} inscrições deferidas.`,
    resultadoParcial: textoDoResultadoParcial,
    recusaDoPedido: (feitasAntes) =>
      `Neste pedido nenhuma inscrição foi deferida. Já deferidas antes: ${feitasAntes.toLocaleString('pt-BR')}.`,
  },
};
