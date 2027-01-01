import type { SentidoDoParecerCodigo } from '@uniplus/shared-data/selecao';
import type {
  TextosDaPaginaDoParecer,
  TextosDoParecerEmConjunto,
} from '../../parecer-da-banca/ato-do-parecer';

export const TEXTOS_DA_PAGINA_DA_CLASSIFICACAO: TextosDaPaginaDoParecer = {
  titulo: 'Parecer da classificação',
  verificandoAcesso: 'Verificando o acesso ao parecer da classificação',
  acessoNegado: 'Você não tem acesso ao parecer da classificação desta banca.',
};

export const TEXTO_DO_CALCULO_INTERROMPIDO_POR_EMPATE =
  'Nenhum parecer pode ser registrado neste cálculo. As pessoas empatadas que a sua banca avalia aparecem na lista com «Empate sem critério». O parecer só poderá ser dado quando houver um novo cálculo que chegue ao fim.';

const NOME_DO_PARECER: Readonly<Record<SentidoDoParecerCodigo, string>> = {
  FAVORAVEL: 'parecer favorável',
  DESFAVORAVEL: 'parecer desfavorável',
};

export function textoDaConfirmacaoDoParecer(
  sentido: SentidoDoParecerCodigo,
  quantidade: number,
): string {
  const acao = `Registrar ${NOME_DO_PARECER[sentido]}`;
  return quantidade === 1 ? acao : `${acao} em ${quantidade.toLocaleString('pt-BR')} inscrições`;
}

export function textoDosPareceresRegistrados(quantidade: number): string {
  const registrados = quantidade === 1 ? 'parecer registrado' : 'pareceres registrados';
  return `${quantidade.toLocaleString('pt-BR')} ${registrados}.`;
}

function textoDoParcial(feitas: number, total: number): string {
  if (feitas === 0) return 'Nenhum parecer foi registrado.';
  return `Pareceres registrados antes da interrupção: ${feitas.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}.`;
}

export const TEXTOS_EM_CONJUNTO_DA_CLASSIFICACAO: Omit<TextosDoParecerEmConjunto, 'confirmacao'> = {
  titulo: 'Dar parecer',
  semInscricoes: 'Não há inscrições para receber o parecer.',
  repitaOEnvio: 'Repita-o para saber o resultado; só depois é possível dar outro parecer.',
  semMotivoCadastrado:
    'O edital não tem motivo para este parecer neste resultado. Peça o ajuste à unidade responsável.',
  legendaDoMotivo: 'Motivo do parecer e o que o acompanha',
  escolhaOMotivo: 'Escolha o motivo para registrar o parecer.',
  pedidoInterrompido: 'O pedido foi interrompido; feche e abra de novo para dar outro parecer.',
  operacaoEmCurso: 'Aguarde o registro do parecer terminar.',
  progresso: (feitas, total) =>
    `Registrando: ${feitas.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}…`,
  conclusao: textoDosPareceresRegistrados,
  resultadoParcial: textoDoParcial,
  recusaDoPedido: (feitasAntes) =>
    `Nenhum parecer deste pedido foi registrado. Registrados antes dele: ${feitasAntes.toLocaleString('pt-BR')}.`,
};
