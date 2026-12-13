export function formatoCompativel(documento: {
  readonly formato?: unknown;
  readonly versaoFormato?: unknown;
}): boolean {
  return documento.formato === 'uniplus.selecao.configuracao' && documento.versaoFormato === 1;
}
