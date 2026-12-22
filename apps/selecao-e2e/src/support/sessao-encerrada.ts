/** A conferência silenciosa da sessão usa o mesmo endereço do login, com `prompt=none`. */
export function levaAPessoaAoLogin(endereco: string): boolean {
  const url = new URL(endereco);
  return (
    url.pathname.endsWith('/protocol/openid-connect/auth') &&
    url.searchParams.get('prompt') !== 'none'
  );
}
