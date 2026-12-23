import type { CadastroAbertoDto, ImpedimentoDto } from '@uniplus/shared-data/selecao';

import type { DocumentoDoParecer } from './documento-do-parecer';
import { DOCUMENTO_SEM_ACESSO_IMPEDE_O_PARECER } from './pontos-a-decidir';

const AINDA_INDISPONIVEL = 'O registro do parecer ainda não está disponível.';
const SEM_PERMISSAO_AGORA = 'Não é possível registrar o parecer deste cadastro agora.';
const DOCUMENTO_SEM_ACESSO =
  'Você não tem acesso a um dos documentos. Fale com a presidência da banca.';
const SEM_VERSAO = 'Não foi possível conferir a versão do cadastro. Atualize a página.';

/** A mensagem de um documento diz de qual se trata. */
function texto(
  { mensagem, itemId }: ImpedimentoDto,
  documentos: readonly DocumentoDoParecer[],
): string {
  const titulo = documentos.find((documento) => documento.itemId === itemId)?.titulo;
  return titulo ? `${titulo}: ${mensagem}` : mensagem;
}

function daApi(
  cadastro: CadastroAbertoDto,
  documentos: readonly DocumentoDoParecer[],
): readonly string[] {
  if (cadastro.podeRegistrarParecer === undefined) return [AINDA_INDISPONIVEL];
  if (cadastro.podeRegistrarParecer) return [];
  const impedimentos = cadastro.impedimentosDoParecer ?? [];
  return impedimentos.length > 0
    ? impedimentos.map((impedimento) => texto(impedimento, documentos))
    : [SEM_PERMISSAO_AGORA];
}

/** Por que o parecer não pode ser registrado agora; vazio quando pode. */
export function impedimentosDoRegistro(
  cadastro: CadastroAbertoDto,
  documentos: readonly DocumentoDoParecer[],
  etag: string,
): readonly string[] {
  const informados = daApi(cadastro, documentos);
  if (informados.length > 0) return informados;
  const semAcesso =
    DOCUMENTO_SEM_ACESSO_IMPEDE_O_PARECER && documentos.some((documento) => documento.semAcesso);
  if (semAcesso) return [DOCUMENTO_SEM_ACESSO];
  return etag === '' ? [SEM_VERSAO] : [];
}
