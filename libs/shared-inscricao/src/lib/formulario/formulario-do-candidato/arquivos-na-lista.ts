import type { ArquivoEmEnvio } from '@uniplus/shared-ui/components';

import type { ArquivoEnviado, OQueSeEnvia } from './envio-de-documentos';

/** Como a lista de um campo de documento mostra cada arquivo: a situação dele e o texto que a explica. */

/** O arquivo ainda em envio não tem posição: a API a dá ao registrá-lo. */
const NOME_DO_ARQUIVO_EM_ENVIO = 'Arquivo em envio';

/** A fase e o texto com que a lista mostra a situação da verificação do arquivo. */
type FaseDaVerificacao = Pick<ArquivoEmEnvio, 'fase' | 'mensagem' | 'podeTentarDeNovo'>;

export function avisoDeQueSoValeNoReenvio(oQueSeEnvia: OQueSeEnvia): string {
  return `só vale depois que você enviar ${oQueSeEnvia} de novo.`;
}

/** "Arquivo 2 (laudo.pdf)": o nome da API e, quando a página ainda o conhece, o do arquivo escolhido. */
export function nomeNaLista(rotulo: string, escolhido: string | undefined): string {
  return escolhido === undefined ? rotulo : `${rotulo} (${escolhido})`;
}

export function novoArquivoEmEnvio(id: string, arquivo: File): ArquivoEmEnvio {
  return {
    id,
    nome: nomeNaLista(NOME_DO_ARQUIVO_EM_ENVIO, arquivo.name),
    tamanhoBytes: arquivo.size,
    fase: 'iniciando',
    progresso: 0,
  };
}

function textoDaRetiradaNaCorrecao(oQueSeEnvia: OQueSeEnvia): string {
  return `Retirado: continua valendo até você enviar ${oQueSeEnvia} de novo.`;
}

export function faseDoArquivo(
  arquivo: ArquivoEnviado,
  oQueSeEnvia: OQueSeEnvia,
): FaseDaVerificacao {
  if (arquivo.retiradoNaCorrecaoPendente) {
    const fase = arquivo.situacao === 'VERIFICADO' ? 'confirmadoComAviso' : 'encerrado';
    return { fase, mensagem: textoDaRetiradaNaCorrecao(oQueSeEnvia) };
  }
  if (arquivo.daCorrecaoPendente && arquivo.situacao === 'VERIFICADO') {
    const mensagem = `Novo: ${avisoDeQueSoValeNoReenvio(oQueSeEnvia)}`;
    return { fase: 'confirmadoNovo', mensagem };
  }
  return faseDaVerificacao(arquivo);
}

function faseDaVerificacao(arquivo: ArquivoEnviado): FaseDaVerificacao {
  if (arquivo.situacao === 'VERIFICADO') return { fase: 'confirmado' };
  if (arquivo.situacao === 'PENDENTE') return { fase: 'iniciando' };
  switch (arquivo.situacao) {
    case 'EM_VERIFICACAO':
      return { fase: 'verificando', mensagem: arquivo.mensagem };
    case 'RECUSADO':
    case 'REENVIO_NECESSARIO':
      return { fase: 'erro', mensagem: arquivo.mensagem, podeTentarDeNovo: false };
    case 'SUBSTITUIDO':
      return { fase: 'encerrado', mensagem: 'O arquivo foi substituído por outro.' };
    case 'RETIRADO':
      return { fase: 'encerrado', mensagem: 'O arquivo foi retirado.' };
  }
}
