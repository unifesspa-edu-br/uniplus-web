export function encerraAcessoAoJulgamento(status: number | undefined): boolean {
  return status === 403 || status === 404;
}
