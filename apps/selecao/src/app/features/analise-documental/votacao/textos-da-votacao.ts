import {
  type LugarNaVotacaoDto,
  type VotacaoEncerradaDto,
  type VotacaoNaListaDto,
  type VotoRegistradoDto,
  SituacaoDaVotacaoCodigo,
} from '@uniplus/shared-data/selecao';

import type { MensagensDoEnvio } from '../../comum-das-bancas/situacao-do-envio.component';

/**
 * Os votos que faltam são os do quórum, contados pela API: alcançado o mínimo, ainda pode haver
 * integrante sem votar.
 */
export function quantoFaltaParaEncerrar(faltam: number): string {
  if (faltam === 0) return 'Mínimo de votos alcançado';
  return faltam === 1 ? 'Falta 1 voto' : `Faltam ${faltam} votos`;
}

/** Com a votação aberta, a lista diz quanto falta; depois, o rótulo da API basta. */
export function situacaoNaLista({ situacao, faltam, euVotei }: VotacaoNaListaDto): string {
  if (situacao.codigo !== SituacaoDaVotacaoCodigo.ABERTA) return situacao.rotulo;
  const meuVoto = euVotei ? ' Você já votou.' : '';
  return `${quantoFaltaParaEncerrar(faltam)}.${meuVoto}`;
}

/** Como a tela cita um integrante; a API omite o nome que a designação não tem. */
export function nomeDoLugar({ funcao, nome, souEu }: LugarNaVotacaoDto): string {
  const quem = nome ? `${funcao.rotulo}: ${nome}` : funcao.rotulo;
  return souEu ? `${quem} (você)` : quem;
}

export function quantosNaoVotaram(quantidade: number): string {
  if (quantidade === 0) return 'Todos os integrantes já votaram.';
  if (quantidade === 1) return '1 integrante ainda não votou.';
  return `${quantidade} integrantes ainda não votaram.`;
}

type Encerramento = Pick<VotacaoEncerradaDto, 'numeroDaVotacao' | 'novaVotacao'>;

export function avisoDoEncerramento(encerrada: Encerramento | null): string {
  if (!encerrada?.novaVotacao) return 'A votação foi encerrada.';
  const { numeroDaVotacao, novaVotacao } = encerrada;
  return `A votação ${numeroDaVotacao} terminou sem decisão, e a votação ${novaVotacao} está aberta.`;
}

export function avisoDoVoto(registrado: VotoRegistradoDto | null): string {
  if (!registrado?.votacaoEncerrada) return 'Voto registrado.';
  return `Voto registrado. ${avisoDoEncerramento(registrado)}`;
}

export const TITULO_DA_RECUSA_DO_VOTO = 'Não foi possível registrar o voto';
export const TITULO_DA_RECUSA_DO_ENCERRAMENTO = 'Não foi possível encerrar a votação';
export const TITULO_DA_RECUSA_DO_PARECER = 'Não foi possível registrar o parecer';

export const MENSAGENS_DO_VOTO: MensagensDoEnvio = {
  consultando: 'Ainda não sabemos se o voto foi registrado. Consultando a situação da votação.',
  'sem-consulta':
    'Ainda não sabemos se o voto foi registrado, porque a consulta também falhou. Consulte de novo para continuar.',
  'nao-registrado':
    'O voto ainda não aparece como registrado. Consulte de novo antes de tentar outra vez.',
  diferente: 'Não foi possível confirmar o voto enviado. Confira na tela o que vale agora.',
};
export const VOTO_REGISTRADO = 'O voto foi registrado.';
export const VOTO_REGISTRADO_SEM_AS_MUDANCAS = `${VOTO_REGISTRADO} O que você mudou depois do envio não foi incluído.`;
export const VOTO_SEM_ACESSO =
  'Não foi possível confirmar se o voto foi registrado, porque você não tem mais acesso a este cadastro. Volte aos cadastros da banca para continuar.';
export const VOTO_TALVEZ_REGISTRADO = 'O voto pode já ter sido registrado.';

export const MENSAGENS_DO_ENCERRAMENTO: MensagensDoEnvio = {
  consultando: 'Ainda não sabemos se a votação foi encerrada. Consultando a situação da votação.',
  'sem-consulta':
    'Ainda não sabemos se a votação foi encerrada, porque a consulta também falhou. Consulte de novo para continuar.',
  'nao-registrado':
    'O encerramento ainda não aparece como registrado. Consulte de novo antes de tentar outra vez.',
  diferente: 'Não foi possível confirmar o encerramento. Confira na tela o que vale agora.',
};
export const ENCERRAMENTO_SEM_ACESSO =
  'Não foi possível confirmar se a votação foi encerrada, porque você não tem mais acesso a este cadastro. Volte aos cadastros da banca para continuar.';
export const ENCERRAMENTO_TALVEZ_REGISTRADO = 'A votação pode já ter sido encerrada.';
