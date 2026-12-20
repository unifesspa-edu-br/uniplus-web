export function idsDoBloqueioDosMotivos(idBase: string) {
  return {
    aguardaOCronograma: `${idBase}-aguarda-o-cronograma`,
    falhaDeLeitura: `${idBase}-falha-da-leitura`,
    gravando: `${idBase}-gravando-o-motivo`,
  };
}
