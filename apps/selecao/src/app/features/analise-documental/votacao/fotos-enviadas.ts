import {
  FormatoPermitidoCodigo,
  type CadastroAbertoDto,
  type ItemDoCadastroDto,
} from '@uniplus/shared-data/selecao';

import { ehDaCandidata } from '../cadastro/identificacao-do-documento';

export interface FotoEnviada {
  readonly arquivoId: string;
  readonly tipo: string;
  readonly documento: string;
}

const TIPO_DA_FOTO: Partial<Record<FormatoPermitidoCodigo, string>> = {
  [FormatoPermitidoCodigo.JPEG]: 'image/jpeg',
  [FormatoPermitidoCodigo.PNG]: 'image/png',
};

/** As fotos que a pessoa candidata enviou para a análise, sem as da família nem as de consulta. */
export function fotosEnviadas(cadastro: CadastroAbertoDto): readonly FotoEnviada[] {
  const itens: readonly ItemDoCadastroDto[] = cadastro.itens ?? [];
  const fotos = itens
    .filter((item) => pedeFoto(item) && !item.soParaConferir)
    .filter((item) => ehDaCandidata(item.pessoa, cadastro))
    .flatMap(fotosDoItem);
  // O mesmo arquivo pode atender a mais de um documento: é uma foto só, com um acesso.
  return [...new Map(fotos.map((foto) => [foto.arquivoId, foto])).values()];
}

/** O que decide é o documento pedido, e não o arquivo: é foto o que aceita apenas imagem. */
function pedeFoto({ formatosAceitos = [] }: ItemDoCadastroDto): boolean {
  return formatosAceitos.length > 0 && formatosAceitos.every((formato) => formato in TIPO_DA_FOTO);
}

function fotosDoItem({ arquivos, exigencia }: ItemDoCadastroDto): readonly FotoEnviada[] {
  return (arquivos ?? []).flatMap(({ arquivoId, formato }) => {
    const tipo = TIPO_DA_FOTO[formato.codigo];
    return tipo ? [{ arquivoId, tipo, documento: exigencia.nome }] : [];
  });
}
