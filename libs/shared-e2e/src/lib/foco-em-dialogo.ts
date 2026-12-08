/**
 * Com um diálogo modal aberto, o foco está nele ou em nenhum elemento: depois da ponta ele passa
 * pela barra do navegador e entra pela outra ponta. Vai para `page.evaluate`, por isso não depende
 * de nada de fora.
 */
export const focoForaDaPaginaPorTras = (): boolean => {
  const ativo = document.activeElement;
  return ativo === null || ativo === document.body || ativo.closest('dialog') !== null;
};
