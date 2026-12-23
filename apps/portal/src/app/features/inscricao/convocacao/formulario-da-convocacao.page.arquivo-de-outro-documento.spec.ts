import { afterEach, describe, expect, it } from 'vitest';

import {
  LAUDO,
  PaginaComDocumentos,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

const PARA_A_ESCOLA = documentoPedido(LAUDO, {
  exigenciaId: 'exigencia-da-escola',
  exigenciaDeEnvioId: `exigencia-${LAUDO}`,
  acoes: { podeEnviarArquivo: false },
});

describe('documento que usa o arquivo de outro, no formulário da convocação', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  it('a prévia que passa a pedi-lo diz de onde vem o arquivo, antes de salvar', async () => {
    pagina = await PaginaComDocumentos.abrir();
    await pagina.irAosDocumentos();
    expect(semEspacos(pagina.tela)).not.toContain('Usa o arquivo');

    pagina.irAoPasso('Dados pessoais');
    pagina.digitar('ESCOLA', 'Escola Nova');
    const comOsDois = documentosDaFase(documentoPedido(LAUDO), PARA_A_ESCOLA);
    await pagina.atender(await pagina.pedidoDaPrevia(), comOsDois);
    await pagina.irAosDocumentos();

    expect(semEspacos(pagina.tela)).toContain(`Usa o arquivo enviado em ${LAUDO}`);
    expect(pagina.documentos()).toEqual([LAUDO]);
  });
});
