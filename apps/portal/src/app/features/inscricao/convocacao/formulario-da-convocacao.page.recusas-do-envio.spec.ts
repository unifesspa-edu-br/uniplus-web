import { afterEach, describe, expect, it } from 'vitest';

import { ABERTO, comEnvio, recusaDaApi } from './convocacao.testing';
import {
  ATENDIDO,
  LAUDO,
  PaginaComDocumentos,
  RENDA,
  abertoComDocumentos,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

const NASCIMENTO = { field: 'DATA_NASCIMENTO', code: 'teste.data', message: 'Data no futuro.' };
const SEM_LAUDO = {
  field: `documentos.exigencia-${LAUDO}`,
  code: 'uniplus.selecao.inscricao.documento_obrigatorio_ausente',
  message: 'Envie o laudo.',
};
const SEM_RENDA_DA_PESSOA = {
  field: `documentos.exigencia-${RENDA}.dois`,
  code: 'uniplus.selecao.inscricao.documento_obrigatorio_ausente',
  message: 'Envie o comprovante desta pessoa.',
};
// A tela dá os documentos por atendidos: a recusa é a da API, que sabe o que a tela ainda não sabe.
const DOCUMENTOS = documentosDaFase(
  documentoPedido(LAUDO, ATENDIDO),
  documentoPedido(RENDA, {
    ...ATENDIDO,
    grupoCodigo: 'FAMILIA',
    ocorrenciaId: 'dois',
    grupoDoFormularioParaRepeticao: 'FAMILIA',
  }),
);

describe('as recusas da API ao enviar o formulário da convocação', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const recusar = async (...recusa: ReturnType<typeof recusaDaApi>): Promise<void> => {
    pagina = await PaginaComDocumentos.abrir(abertoComDocumentos(1, { documentos: DOCUMENTOS }));
    await pagina.atender(pagina.enviar(), ...recusa);
  };
  const resultado = (): HTMLElement | null => pagina.resultado('Resultado do envio');
  const resumo = (): readonly string[] =>
    [...(resultado()?.querySelectorAll('ptl-pendencias-da-inscricao li') ?? [])].map(semEspacos);

  it('aparecem todas juntas, cada uma na sua pergunta ou no seu documento', async () => {
    await recusar(
      ...recusaDaApi(422, 'Recusado', { errors: [NASCIMENTO, SEM_LAUDO, SEM_RENDA_DA_PESSOA] }),
    );

    expect(resumo()).toEqual([
      'Data de nascimento: Data no futuro.',
      `${LAUDO}: Envie o laudo.`,
      `${RENDA} — Integrante 2: Envie o comprovante desta pessoa.`,
    ]);
    expect(document.activeElement).toBe(resultado());

    pagina.clicar(`${LAUDO}: Envie o laudo.`);
    await pagina.assentar();
    expect(semEspacos(pagina.documento(LAUDO))).toContain('Envie o laudo.');
    expect(pagina.documento(LAUDO)?.contains(document.activeElement)).toBe(true);
  });

  it('a que não aponta campo mostra o título e o detalhe da API', async () => {
    await recusar(
      ...recusaDaApi(422, 'Vínculo não verificado', {
        detail: 'Não foi possível verificar seu vínculo com a universidade. Tente mais tarde.',
      }),
    );

    expect(semEspacos(pagina.alerta('Vínculo não verificado'))).toContain(
      'Não foi possível verificar seu vínculo com a universidade. Tente mais tarde.',
    );
    expect(resumo()).toEqual([]);
  });

  it('a que não aponta campo não esconde as que apontam', async () => {
    const VINCULO = { code: 'teste.vinculo', message: 'Vínculo não verificado.' };
    await recusar(...recusaDaApi(422, 'Vínculo', { errors: [VINCULO, NASCIMENTO] }));

    expect(semEspacos(pagina.alerta('O formulário não foi enviado'))).toContain(
      'Vínculo não verificado.',
    );
    expect(resumo()).toEqual(['Data de nascimento: Data no futuro.']);
  });

  it('já enviado por outra convocação: explica e relê a situação', async () => {
    await recusar(
      ...recusaDaApi(422, 'Formulário já enviado em outra convocação', {
        code: 'uniplus.selecao.preenchimento_da_convocacao.enviado_em_outra_convocacao',
      }),
    );
    const { jaEnviado, aceitaRascunho } = comEnvio(ABERTO);
    await pagina.reler(
      abertoComDocumentos(1, {
        documentos: DOCUMENTOS,
        resumo: { ...ABERTO, jaEnviado, aceitaRascunho },
      }),
    );

    expect(pagina.alerta('Formulário já enviado em outra convocação')).toBeDefined();
    expect(pagina.alerta('Formulário enviado em outra convocação')).toBeDefined();
    expect(pagina.botao('Salvar rascunho')).toBeUndefined();
    expect(pagina.botao('Enviar formulário')).toBeUndefined();
  });

  describe('com o cadastro em análise', () => {
    const TITULO = 'O seu cadastro está em análise';
    const DETALHE = 'O formulário não pode ser enviado enquanto a análise não terminar.';
    const recusarPelaAnalise = async (contagem: {
      itensComPedidoDeReenvio?: number;
      itensAReenviar?: number;
    }): Promise<void> => {
      pagina = await PaginaComDocumentos.abrir(abertoComDocumentos(1, { documentos: DOCUMENTOS }));
      pagina.digitar('DATA_NASCIMENTO', '1980-05-10');
      await pagina.atender(
        pagina.enviar(),
        ...recusaDaApi(422, TITULO, {
          code: 'uniplus.selecao.preenchimento_da_convocacao.cadastro_em_analise',
          detail: DETALHE,
        }),
      );
      const resumo = { ...ABERTO, ...contagem };
      await pagina.reler(abertoComDocumentos(1, { documentos: DOCUMENTOS, resumo }));
      if (resumo.itensAReenviar) {
        pagina.responder(pagina.cenario.pedidoDosPedidos(), {
          pedidos: [],
          pareceresPreliminares: [],
        });
      }
    };
    const linkDaRecusa = (): HTMLAnchorElement | null | undefined =>
      pagina.alerta(TITULO)?.querySelector('a');

    it('mostra a mensagem da API e o link para os pedidos, sem perder o que foi digitado', async () => {
      await recusarPelaAnalise({ itensComPedidoDeReenvio: 1, itensAReenviar: 1 });

      expect(semEspacos(pagina.alerta(TITULO))).toContain(DETALHE);
      expect(semEspacos(linkDaRecusa())).toBe('Ver os pedidos de reenvio');
      expect(linkDaRecusa()?.getAttribute('href')).toMatch(/\/pedidos-de-reenvio$/);
      expect(pagina.alerta('Há itens para corrigir')).toBeUndefined();
      expect(document.activeElement).toBe(resultado());
      pagina.irAoPasso('Dados pessoais');
      expect(pagina.valorDe('DATA_NASCIMENTO')).toBe('1980-05-10');
    });

    it('com os pedidos já atendidos, continua levando a eles', async () => {
      await recusarPelaAnalise({ itensComPedidoDeReenvio: 1, itensAReenviar: 0 });

      expect(semEspacos(linkDaRecusa())).toBe('Ver os pedidos de reenvio');
      expect(pagina.alerta('Há itens para corrigir')).toBeUndefined();
    });

    it('sem pedido, não oferece uma página vazia', async () => {
      await recusarPelaAnalise({});

      expect(semEspacos(pagina.alerta(TITULO))).toContain(DETALHE);
      expect(linkDaRecusa()).toBeNull();
    });
  });
});
