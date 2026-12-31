import type { TestRequest } from '@angular/common/http/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { SituacaoDoArquivoDoCandidatoCodigo } from '@uniplus/shared-data/selecao';

import {
  ABERTO,
  OUTRA_CONVOCACAO,
  comEnvio,
  recusaDaApi,
  reciboDoEnvio,
} from './convocacao.testing';
import {
  ATENDIDO,
  LAUDO,
  PaginaComDocumentos,
  abertoComDocumentos,
  arquivoNaSituacao,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

const ATE_O_AVISO_MS = 2000;
const DIGITADO = 'Escola Nova';
const ENVIADO = comEnvio(ABERTO);
const DOCUMENTOS = documentosDaFase(
  documentoPedido(LAUDO, {
    ...ATENDIDO,
    arquivos: [arquivoNaSituacao(SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO)],
  }),
);
const DEMORANDO = 'A conferência está demorando. Aguarde ou peça a conferência de novo.';

describe('a leitura que segue o envio do formulário ou a mudança de um documento', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const leitura = (): TestRequest => pagina.pedidoA('GET', '');
  /** Todos os avisos na tela, para um repetido aparecer no texto. */
  const aviso = (): string =>
    [
      ...pagina.tela.querySelectorAll(
        'ui-conferencia-da-gravacao [role="alert"] p:not(.alert__title)',
      ),
    ]
      .map(semEspacos)
      .join(' ');
  const gravacoes = (): number => pagina.cenario.pedidos.filter((p) => p.method !== 'GET').length;
  const bloqueado = (nome: string): boolean =>
    pagina.botao(nome)?.getAttribute('aria-disabled') === 'true';

  async function abrir(ajustes: Parameters<typeof abertoComDocumentos>[1] = {}): Promise<void> {
    pagina = await PaginaComDocumentos.abrir(
      abertoComDocumentos(1, { documentos: DOCUMENTOS, ...ajustes }),
    );
  }
  async function mudarUmDocumento(): Promise<void> {
    await abrir();
    await pagina.irAosDocumentos();
    await pagina.anexar();
    await pagina.aceitarInicio();
    await pagina.aceitarConfirmacao();
  }
  async function enviarOFormulario(): Promise<void> {
    await abrir();
    pagina.digitar('ESCOLA', DIGITADO);
    await pagina.atender(await pagina.pedidoDaPrevia(), DOCUMENTOS);
    await pagina.atender(pagina.enviar(), ...reciboDoEnvio(1, 2));
  }
  async function conferirDeNovo(): Promise<void> {
    pagina.clicar('Conferir de novo');
    await pagina.assentar();
  }
  const relidoDepoisDoEnvio = () =>
    abertoComDocumentos(2, {
      documentos: DOCUMENTOS,
      resumo: ENVIADO,
      respostas: { ESCOLA: DIGITADO },
    });

  it('que responde logo não mostra o aviso, e salvar espera por ela', async () => {
    await mudarUmDocumento();
    const consulta = leitura();
    await pagina.assentar(ATE_O_AVISO_MS - 1);

    expect(aviso()).toBe('');
    expect(bloqueado('Salvar rascunho')).toBe(true);

    await pagina.atender(consulta, abertoComDocumentos(2));
    await pagina.assentar(ATE_O_AVISO_MS);
    expect(aviso()).toBe('');
    expect(bloqueado('Salvar rascunho')).toBe(false);
  });

  it('depois de mudar um documento, é pedida de novo, e só ela', async () => {
    await mudarUmDocumento();
    const antiga = leitura();
    await pagina.assentar(ATE_O_AVISO_MS);
    expect(aviso()).toBe(DEMORANDO);
    expect(bloqueado('Salvar rascunho')).toBe(true);
    const antes = gravacoes();

    await conferirDeNovo();

    expect(antiga.cancelled).toBe(true);
    expect(gravacoes()).toBe(antes);
    expect(bloqueado('Salvar rascunho')).toBe(true);
    await pagina.reler(abertoComDocumentos(7));
    expect(aviso()).toBe('');
    const pedido = pagina.salvar();
    expect(pedido.request.headers.get('If-Match')).toBe('"revisao-7"');
    pagina.responder(pedido, abertoComDocumentos(8));
  });

  it('depois do envio, é pedida de novo sem enviar outra vez, e o recibo e as respostas ficam', async () => {
    await enviarOFormulario();
    const antiga = leitura();
    await pagina.assentar(ATE_O_AVISO_MS);
    expect(aviso()).toBe(DEMORANDO);
    const antes = gravacoes();

    await conferirDeNovo();
    expect(antiga.cancelled).toBe(true);
    expect(bloqueado('Enviar formulário')).toBe(true);
    await pagina.reler(relidoDepoisDoEnvio());

    expect(gravacoes()).toBe(antes);
    expect(aviso()).toBe('');
    expect(bloqueado('Enviar de novo')).toBe(false);
    expect(semEspacos(pagina.resultado('Resultado do envio'))).toContain('Número do comprovante 1');
    pagina.irAoPasso('Dados pessoais');
    expect(pagina.valorDe('ESCOLA')).toBe(DIGITADO);
  });

  it('a nova tentativa que também não responde pode ser pedida de novo', async () => {
    await mudarUmDocumento();
    await pagina.atender(leitura(), ...recusaDaApi(503, 'O sistema está ocupado.'));
    pagina.clicar('Tentar novamente');
    await pagina.assentar(ATE_O_AVISO_MS);
    const antiga = leitura();
    expect(aviso()).toBe(DEMORANDO);

    await conferirDeNovo();
    expect(antiga.cancelled).toBe(true);
    await pagina.reler(abertoComDocumentos(3));

    expect(semEspacos(pagina.tela)).not.toContain('O sistema está ocupado.');
    expect(bloqueado('Salvar rascunho')).toBe(false);
  });

  it('depois de desfazer as mudanças, é pedida de novo mesmo quando a tela não oferece enviar', async () => {
    const semEnvio = { ...ENVIADO, aceitaEnvio: false };
    await abrir({ resumo: { ...semEnvio, alteracaoNaoEnviada: true } });
    pagina.clicar('Desfazer as mudanças nos documentos');
    pagina.clicar('Desfazer as mudanças');
    await pagina.assentar();
    await pagina.atender(pagina.pedidoA('DELETE', '/correcao-pendente'), null);
    leitura();
    await pagina.assentar(ATE_O_AVISO_MS);

    await conferirDeNovo();
    await pagina.reler(abertoComDocumentos(2, { documentos: DOCUMENTOS, resumo: semEnvio }));

    expect(aviso()).toBe('');
    expect(pagina.botao('Desfazer as mudanças nos documentos')).toBeUndefined();
  });

  it('a que ficou de uma convocação não mostra o aviso em outra', async () => {
    await mudarUmDocumento();
    leitura();
    pagina.fixture.componentRef.setInput('convocacaoId', OUTRA_CONVOCACAO.id);
    await pagina.assentar();
    pagina.cenario.responder(abertoComDocumentos(7), OUTRA_CONVOCACAO.id);
    await pagina.assentar(ATE_O_AVISO_MS);

    expect(semEspacos(pagina.tela)).toContain('2ª chamada');
    expect(aviso()).toBe('');
    expect(bloqueado('Salvar rascunho')).toBe(false);
  });

  it('ao terminar, leva a salvar o foco que estava no botão', async () => {
    await mudarUmDocumento();
    leitura();
    await pagina.assentar(ATE_O_AVISO_MS);
    pagina.botao('Conferir de novo')?.focus();
    await conferirDeNovo();
    expect(document.activeElement).toBe(pagina.botao('Conferir de novo'));

    await pagina.reler(abertoComDocumentos(2));

    expect(document.activeElement).toBe(pagina.botao('Salvar rascunho'));
  });
});
