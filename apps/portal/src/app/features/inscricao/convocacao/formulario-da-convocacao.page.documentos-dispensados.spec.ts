import { afterEach, describe, expect, it } from 'vitest';
import {
  type FormularioDaConvocacaoDto,
  SituacaoDoArquivoDoCandidatoCodigo,
} from '@uniplus/shared-data/selecao';

import { CONVOCACAO } from './convocacao.testing';
import {
  ATENDIDO,
  LAUDO,
  PaginaComDocumentos,
  RENDA,
  abertoComDocumentos,
  arquivoNaSituacao,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

type Documento = NonNullable<
  FormularioDaConvocacaoDto['documentos']
>['fases'][number]['documentos'][number];

const UM_OU_OUTRO: Partial<Documento> = {
  grupos: [
    {
      grupoId: 'um-ou-outro',
      forma: {
        codigo: 'QUANTIDADE_MINIMA_DE_ITENS' as Documento['grupos'][number]['forma']['codigo'],
        rotulo: 'Quantidade mínima',
      },
      minimo: 1,
      grupoDoFormularioParaRepeticao: null,
    },
  ],
};

/** O laudo já enviado atende o conjunto, e a API dispensa o comprovante de renda. */
const ATENDIDO_PELO_LAUDO = documentosDaFase(
  documentoPedido(LAUDO, {
    ...UM_OU_OUTRO,
    ...ATENDIDO,
    arquivos: [arquivoNaSituacao(SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO)],
  }),
  documentoPedido(RENDA, { ...UM_OU_OUTRO, dispensadoPeloGrupo: true }),
);
const SEM_ARQUIVO = documentosDaFase(
  documentoPedido(LAUDO, UM_OU_OUTRO),
  documentoPedido(RENDA, UM_OU_OUTRO),
);

describe('o documento que o conjunto já atendido dispensa', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const situacaoNoCartao = (nome: string): string =>
    semEspacos(
      pagina.documento(nome)?.closest('li')?.querySelector('.lista-de-documentos__situacao'),
    );

  it('diz que não é preciso enviar, deixa de dizer depois da retirada e segue a resposta nova', async () => {
    pagina = await PaginaComDocumentos.abrir(
      abertoComDocumentos(1, { documentos: ATENDIDO_PELO_LAUDO }),
      [CONVOCACAO],
    );
    await pagina.irAosDocumentos();

    expect(situacaoNoCartao(RENDA)).toBe('Não é preciso enviar');
    const anexar = pagina
      .documento(RENDA)
      ?.querySelector<HTMLButtonElement>('button.uni-uploader__drop');
    expect(anexar?.disabled).toBe(false);

    pagina.botaoDoDocumento(LAUDO, 'Remover')?.click();
    await pagina.assentar();
    await pagina.atender(pagina.pedidoA('DELETE', '/documentos/arquivos/arquivo-1'), null);

    expect(situacaoNoCartao(RENDA)).toBe('');

    await pagina.reler(abertoComDocumentos(2, { documentos: SEM_ARQUIVO }));

    expect(situacaoNoCartao(RENDA)).toBe('Pendente');
  });
});
