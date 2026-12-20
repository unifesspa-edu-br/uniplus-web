export function idDaPagina(idBase: string, codigo: string): string {
  return `${idBase}-pagina-${codigo}`;
}

export function idDoItem(idBase: string, dadoCodigo: string): string {
  return `${idBase}-item-${dadoCodigo}`;
}

export function idDoGrupo(idBase: string, codigo: string): string {
  return `${idBase}-grupo-${codigo}`;
}

export function idDoTermo(idBase: string, codigo: string): string {
  return `${idBase}-termo-${codigo}`;
}
