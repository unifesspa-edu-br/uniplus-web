import type { CadastroAbertoDto, ImpedimentoDto } from '@uniplus/shared-data/selecao';

import type { DocumentoADecidir } from '../../comum-das-bancas/documento-a-decidir';

const AINDA_INDISPONIVEL = 'O registro do parecer ainda não está disponível.';
export const SEM_PERMISSAO_PARA_O_PARECER =
  'Não é possível registrar o parecer deste cadastro agora.';
export const DOCUMENTO_SEM_ACESSO =
  'Você não tem acesso a um dos documentos. Fale com a presidência da banca.';
const SEM_VERSAO = 'Não foi possível conferir a versão do cadastro. Atualize a página.';

/** A mensagem de um impedimento diz de qual documento se trata, quando ele está em tela. */
export function mensagemDoImpedimento(
  { mensagem, itemId }: ImpedimentoDto,
  documentos: readonly DocumentoADecidir[],
): string {
  const titulo = documentos.find((documento) => documento.itemId === itemId)?.titulo;
  return titulo ? `${titulo}: ${mensagem}` : mensagem;
}

/** Os motivos da API para o parecer não poder ser registrado; vazio quando pode. */
export function motivosDaApi(
  cadastro: CadastroAbertoDto,
  documentos: readonly DocumentoADecidir[],
): readonly string[] {
  if (cadastro.podeRegistrarParecer === undefined) return [AINDA_INDISPONIVEL];
  if (cadastro.podeRegistrarParecer) return [];
  const impedimentos = cadastro.impedimentosDoParecer ?? [];
  return impedimentos.length > 0
    ? impedimentos.map((impedimento) => mensagemDoImpedimento(impedimento, documentos))
    : [SEM_PERMISSAO_PARA_O_PARECER];
}

/** Por que o parecer não pode ser registrado agora; vazio quando pode. */
export function impedimentosDoRegistro(
  cadastro: CadastroAbertoDto,
  documentos: readonly DocumentoADecidir[],
  etag: string,
): readonly string[] {
  const informados = motivosDaApi(cadastro, documentos);
  if (informados.length > 0) return informados;
  if (documentos.some((documento) => documento.semAcesso)) return [DOCUMENTO_SEM_ACESSO];
  return etag === '' ? [SEM_VERSAO] : [];
}
