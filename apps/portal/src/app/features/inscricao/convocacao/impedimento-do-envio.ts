import {
  type FormularioDaConvocacaoResumoDto,
  SituacaoDoPrazoDeEnvioCodigo as Prazo,
} from '@uniplus/shared-data/selecao';

/**
 * O que a API diz que impede o envio agora, com o prazo aberto; nulo quando nada impede. Fora do prazo
 * a tela já tem a própria frase, com a data.
 */
export function impedimentoDoEnvio({
  situacaoDoPrazo,
  impedimentosDoEnvio = [],
}: FormularioDaConvocacaoResumoDto): string | null {
  if (situacaoDoPrazo.codigo !== Prazo.ABERTO) return null;
  return impedimentosDoEnvio.map(({ mensagem }) => mensagem).join(' ') || null;
}

/**
 * Por que não se pode enviar agora: o que a API diz ou, quando ela recusa o envio sem dizer por quê, só
 * que não é possível. Nulo quando ela não recusa. Quem o usa não manda corrigir nem enviar.
 */
export function motivoDeNaoEnviar(resumo: FormularioDaConvocacaoResumoDto): string | null {
  const recusado =
    resumo.aceitaEnvio === false ? 'Agora não é possível enviar este formulário.' : null;
  return impedimentoDoEnvio(resumo) ?? recusado;
}
