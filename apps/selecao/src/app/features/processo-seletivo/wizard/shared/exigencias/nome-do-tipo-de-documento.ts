export const NOME_DO_DOCUMENTO_FORA_DO_CADASTRO = 'Documento fora do cadastro ativo';

export function nomeDoTipoDeDocumento(
  nomeDoCadastro: string | undefined,
  nomeGravado: string | undefined,
): string {
  return nomeDoCadastro ?? nomeGravado ?? NOME_DO_DOCUMENTO_FORA_DO_CADASTRO;
}
