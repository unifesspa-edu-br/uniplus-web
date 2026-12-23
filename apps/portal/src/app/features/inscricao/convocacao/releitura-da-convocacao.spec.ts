import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SituacaoDoArquivoDoCandidatoCodigo } from '@uniplus/shared-data/selecao';

import { falhaDoArmazenamento } from '../formulario/envio-de-documentos-da-inscricao.testing';
import { OUTRA_CONVOCACAO, recusaDaApi } from './convocacao.testing';
import {
  LAUDO,
  PaginaComDocumentos,
  RENDA,
  abertoComDocumentos,
  arquivoNaSituacao,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

const VERIFICADO = documentosDaFase(
  documentoPedido(LAUDO, {
    arquivos: [arquivoNaSituacao(SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO)],
  }),
);

describe('a releitura do formulário depois de mexer em um documento', () => {
  let pagina: PaginaComDocumentos;

  beforeEach(async () => {
    const documentos = documentosDaFase(documentoPedido(LAUDO), documentoPedido(RENDA));
    pagina = await PaginaComDocumentos.abrir(abertoComDocumentos(1, { documentos }));
    await pagina.irAosDocumentos();
  });
  afterEach(() => pagina.encerrar());

  const salvarEstaBloqueado = (): boolean =>
    pagina.botao('Salvar rascunho')?.getAttribute('aria-disabled') === 'true';

  it('a falha impede salvar, diz como resolver, e tentar de novo libera', async () => {
    await pagina.anexar();
    await pagina.aceitarInicio();
    await pagina.aceitarConfirmacao();
    await pagina.atender(pagina.pedidoA('GET', ''), ...recusaDaApi(503, 'O sistema está ocupado.'));

    expect(salvarEstaBloqueado()).toBe(true);
    expect(semEspacos(pagina.tela)).toContain('O sistema está ocupado.');
    const motivo = pagina.botao('Salvar rascunho')?.getAttribute('aria-describedby') ?? '';
    expect(semEspacos(document.getElementById(motivo))).toBe(
      'Para salvar o rascunho, use antes «Tentar novamente».',
    );

    pagina.clicar('Tentar novamente');
    await pagina.assentar();
    await pagina.reler(abertoComDocumentos(3, { documentos: VERIFICADO }));
    expect(salvarEstaBloqueado()).toBe(false);
    expect(semEspacos(pagina.tela)).not.toContain('O sistema está ocupado.');
  });

  it('a convocação que deixou de existir durante o envio mostra o caminho de volta', async () => {
    await pagina.anexar();
    await pagina.atender(
      pagina.pedidoA('POST', '/documentos/envios'),
      ...recusaDaApi(404, 'Esta convocação não é sua.'),
    );
    await pagina.atender(
      pagina.pedidoA('GET', ''),
      ...recusaDaApi(404, 'Esta convocação não é sua.'),
    );

    expect(semEspacos(pagina.tela.querySelector('.alert'))).toContain('Ver minhas inscrições');
    expect(pagina.tela.querySelector('insc-formulario-do-candidato')).toBeNull();
  });

  it('dois envios ao mesmo tempo: só a releitura do último vale', async () => {
    PaginaComDocumentos.armazenamento.enviar.mockReturnValue(falhaDoArmazenamento(0));
    await pagina.anexar(LAUDO);
    await pagina.aceitarInicio();
    const primeira = pagina.pedidoA('GET', '');
    await pagina.anexar(RENDA);
    await pagina.atender(primeira, abertoComDocumentos(2));
    expect(salvarEstaBloqueado()).toBe(true);

    await pagina.aceitarInicio();
    await pagina.reler(abertoComDocumentos(3));

    const pedido = pagina.salvar();
    expect(pedido.request.headers.get('If-Match')).toBe('"revisao-3"');
    pagina.responder(pedido, abertoComDocumentos(4));
  });

  it('ao ir para outra convocação, o que restou da anterior não chega à tela', async () => {
    await pagina.anexar(LAUDO);
    await pagina.aceitarInicio();
    pagina.fixture.componentRef.setInput('convocacaoId', OUTRA_CONVOCACAO.id);
    await pagina.assentar();
    pagina.cenario.responder(abertoComDocumentos(7), OUTRA_CONVOCACAO.id);
    await pagina.assentar();
    await pagina.aceitarConfirmacao();

    pagina.cenario.conferirPedidos();
    expect(semEspacos(pagina.tela)).toContain('2ª chamada');
    expect(salvarEstaBloqueado()).toBe(false);
    pagina.clicar('Salvar rascunho');
    const pedido = pagina.cenario.pedidoDeSalvar(OUTRA_CONVOCACAO.id);
    expect(pedido.request.headers.get('If-Match')).toBe('"revisao-7"');
    pagina.responder(pedido, abertoComDocumentos(8));
  });
});
