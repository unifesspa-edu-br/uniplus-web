import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import {
  type FormularioDaConvocacaoResumoDto,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/selecao';

import { campoDe, passos } from '../formulario/inscricao-do-candidato.page.testing';
import { campoColetado, comCampoColetado } from '../formulario/inscricao-do-candidato.testing';
import { ABERTO, comEnvio, recusaDaApi } from './convocacao.testing';
import {
  LAUDO,
  PaginaComDocumentos,
  RENDA,
  abertoComDocumentos,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import {
  COM_FAMILIA,
  PaginaDaConvocacao,
  abertoComFamilia,
  semEspacos,
} from './formulario-da-convocacao.page.testing';
import { umaConferencia } from './pedidos-de-reenvio/pedidos-de-reenvio.testing';

const COM_NATURALIDADE = comCampoColetado(
  COM_FAMILIA,
  campoColetado('NATURALIDADE', 'Naturalidade', TipoDeCampoCodigo.MUNICIPIO, { ordem: 10 }),
);

const ENVIADO = { ...comEnvio(ABERTO), aceitaEnvio: true };
const FORA_DO_PRAZO = {
  codigo: 'uniplus.selecao.formulario_processo.envio_fora_do_prazo',
  mensagem: 'O envio do formulário está fora do prazo.',
};
const NAO_ACEITO: FormularioDaConvocacaoResumoDto = {
  ...ENVIADO,
  aceitaEnvio: false,
  impedimentosDoEnvio: [FORA_DO_PRAZO],
};

const LIBERADO = 'Agora você pode mudar todo o formulário.';
const ITENS_PARA_CORRIGIR = 'Há itens para corrigir';

const aberto = (resumo: FormularioDaConvocacaoResumoDto, revisao = 1) =>
  abertoComFamilia(revisao, {
    formulario: COM_NATURALIDADE,
    respostas: { NATURALIDADE: '2927408' },
    resumo,
  });

const parte = (tela: HTMLElement, campo: string): HTMLElement => {
  const achada = tela.querySelector<HTMLElement>(`[data-campo="${campo}"]`);
  if (!achada) throw new Error(`«${campo}» não está na tela`);
  return achada;
};
const controles = (tela: HTMLElement, campo: string) =>
  parte(tela, campo).querySelectorAll('input, select, textarea');
const vezes = (texto: string, trecho: string) => texto.split(trecho).length - 1;

describe('o formulário que não está todo aberto', () => {
  let pagina: PaginaDaConvocacao;

  afterEach(() => pagina.encerrar());

  const assentar = async (): Promise<void> => {
    pagina.fixture.detectChanges();
    await pagina.fixture.whenStable();
    pagina.fixture.detectChanges();
  };
  const abrir = async (resumo: FormularioDaConvocacaoResumoDto): Promise<void> => {
    pagina = new PaginaDaConvocacao();
    pagina.abrir(aberto(resumo));
    await assentar();
  };
  /** Envia e deixa pendente a releitura solicitada pela recusa. */
  const serRecusadaPorPrazo = async (botao = 'Enviar as alterações'): Promise<void> => {
    const envio = pagina.enviar(botao);
    pagina.responder(
      envio,
      ...recusaDaApi(422, 'O envio do formulário está fora do prazo', {
        code: FORA_DO_PRAZO.codigo,
      }),
    );
    await assentar();
  };
  const reler = async (resumo: FormularioDaConvocacaoResumoDto): Promise<void> => {
    pagina.responder(pagina.cenario.pedidoDoFormulario(), aberto(resumo));
    await assentar();
  };
  const irAosDados = async (): Promise<void> => {
    pagina.irAoPasso('Dados');
    await assentar();
  };
  describe('a restrição que chega com a página aberta', () => {
    const mudarEEnviar = async (): Promise<void> => {
      await abrir(ENVIADO);
      pagina.digitar('ESCOLA', 'Escola Nova');
      pagina.digitar('FAMILIA.um.RENDA', '999');
      await serRecusadaPorPrazo();
    };

    it('após a recusa, mantém a seção e o aviso dos itens a corrigir', async () => {
      const resumo = { ...ENVIADO, itensAReenviar: 2, itensComPedidoDeReenvio: 2 };
      await abrir(resumo);
      pagina.responder(pagina.cenario.pedidoDosPedidos(), umaConferencia([]));
      await assentar();
      pagina.digitar('ESCOLA', 'Escola Nova');
      await serRecusadaPorPrazo();
      const atual = () =>
        passos(pagina.tela).find((p) => p.getAttribute('aria-current') === 'step');
      expect(semEspacos(atual())).toContain('Revisão');
      await reler({ ...resumo, aceitaEnvio: false, impedimentosDoEnvio: [FORA_DO_PRAZO] });

      expect(semEspacos(atual())).toContain('Revisão');
      expect(pagina.alerta(ITENS_PARA_CORRIGIR)).toBeDefined();
      expect(semEspacos(pagina.alerta(ITENS_PARA_CORRIGIR))).toContain(FORA_DO_PRAZO.mensagem);
    });

    it('com o envio não aceito, o digitado fica para consulta e sair não pede confirmação', async () => {
      await mudarEEnviar();
      await reler(NAO_ACEITO);
      await irAosDados();

      expect(semEspacos(parte(pagina.tela, 'ESCOLA'))).toContain('Escola Nova');
      expect(semEspacos(parte(pagina.tela, 'FAMILIA.um.RENDA'))).toContain('999');
      expect(pagina.anuncios()).toContain(FORA_DO_PRAZO.mensagem);
      expect(pagina.fixture.componentInstance.confirmarSaida()).toBe(true);
    });
  });

  describe('envio não aceito', () => {
    it('nada se edita, não há envio e o motivo é o que a API informa', async () => {
      await abrir(NAO_ACEITO);

      expect(controles(pagina.tela, 'ESCOLA')).toHaveLength(0);
      expect(controles(pagina.tela, 'FAMILIA.dois.RENDA')).toHaveLength(0);
      expect(semEspacos(parte(pagina.tela, 'NATURALIDADE'))).toContain('Salvador');
      expect(semEspacos(pagina.tela)).toContain(FORA_DO_PRAZO.mensagem);
      pagina.irAoPasso('Revisão');
      await assentar();
      expect(pagina.tela.querySelector('ptl-acoes-da-inscricao')).toBeNull();
      expect(semEspacos(parte(pagina.tela, 'Inscricao:VERACIDADE'))).toContain('Aceito');
    });

    it('recusado sem motivo e com item pedido, o aviso não manda corrigir nem enviar', async () => {
      await abrir({ ...ENVIADO, aceitaEnvio: false, itensAReenviar: 1 });

      expect(semEspacos(pagina.tela)).toContain(ITENS_PARA_CORRIGIR);
      expect(semEspacos(pagina.tela)).toContain('Agora não é possível enviar este formulário.');
      expect(semEspacos(pagina.tela)).not.toContain('envie de novo até');
    });

    it('sem impedimento informado, o motivo é a situação do envio, dita uma vez só', async () => {
      await abrir({ ...ENVIADO, aceitaEnvio: false, impedimentosDoEnvio: [] });
      const situacao = 'Vale o que você enviou';

      expect(
        vezes(semEspacos(pagina.tela.querySelector('insc-formulario-do-candidato')), situacao),
      ).toBe(1);
      expect(vezes(pagina.anuncios(), situacao)).toBe(1);
    });
  });

  it('com o envio aceito, os dados podem ser editados', async () => {
    await abrir(ENVIADO);

    expect(controles(pagina.tela, 'ESCOLA')).toHaveLength(1);
    expect(controles(pagina.tela, 'FAMILIA.um.RENDA')).toHaveLength(1);
    expect(controles(pagina.tela, 'FAMILIA.dois.RENDA')).toHaveLength(1);
    expect(controles(pagina.tela, 'DATA_NASCIMENTO')).toHaveLength(1);
  });

  it('não apresenta violação de acessibilidade com o envio não aceito', async () => {
    await abrir(NAO_ACEITO);

    const { violations } = await axe.run(pagina.tela, { rules: { region: { enabled: false } } });
    expect(violations).toEqual([]);
  });
});

describe('os documentos do formulário que não está todo aberto', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const abrir = async (resumo: FormularioDaConvocacaoResumoDto): Promise<void> => {
    const documentos = documentosDaFase(documentoPedido(LAUDO), documentoPedido(RENDA));
    pagina = await PaginaComDocumentos.abrir(abertoComDocumentos(1, { resumo, documentos }));
  };

  const soLeitura = (nome: string): boolean =>
    semEspacos(pagina.documento(nome)).includes('Só para leitura.');
  const seletorDeArquivo = (nome: string) =>
    pagina.documento(nome)?.querySelector<HTMLInputElement>('input[type="file"]');

  it('o foco no campo que passa a ser só para leitura continua nele', async () => {
    await abrir(ENVIADO);
    await pagina.irAosDocumentos();
    await pagina.anexar(LAUDO);
    const inicio = pagina.pedidoA('POST', '/documentos/envios');
    await pagina.atender(inicio, ...recusaDaApi(503, 'Ocupado.'));
    pagina.irAoPasso('Dados');
    await pagina.assentar();
    const escola = campoDe(pagina.tela, 'ESCOLA');
    escola.focus();
    const documentos = documentosDaFase(documentoPedido(LAUDO), documentoPedido(RENDA));
    const resumo = { ...ENVIADO, aceitaEnvio: false, impedimentosDoEnvio: [FORA_DO_PRAZO] };
    await pagina.reler(abertoComDocumentos(2, { resumo, documentos }));
    await pagina.assentar();

    expect(escola.isConnected).toBe(false);
    expect(parte(pagina.tela, 'ESCOLA').contains(document.activeElement)).toBe(true);
  });

  it('o foco no arquivo que passa a ser só para leitura vai ao título', async () => {
    await abrir(ENVIADO);
    await pagina.irAosDocumentos();
    await pagina.anexar(LAUDO);
    const inicio = pagina.pedidoA('POST', '/documentos/envios');
    await pagina.atender(inicio, ...recusaDaApi(503, 'Ocupado.'));
    const arquivo = seletorDeArquivo(RENDA);
    arquivo?.focus();
    const documentos = documentosDaFase(documentoPedido(LAUDO), documentoPedido(RENDA));
    await pagina.reler(abertoComDocumentos(2, { resumo: NAO_ACEITO, documentos }));
    await pagina.assentar();

    expect(arquivo?.disabled).toBe(true);
    expect(document.activeElement?.matches('h1, h2, h3, h4')).toBe(true);
  });

  it('desfazer continua, e a tela avisa quando tudo volta a poder ser mudado', async () => {
    await abrir({ ...NAO_ACEITO, alteracaoNaoEnviada: true });
    await pagina.irAosDocumentos();
    expect([soLeitura(LAUDO), soLeitura(RENDA)]).toEqual([true, true]);

    pagina.clicar('Desfazer as mudanças nos documentos');
    pagina.clicar('Desfazer as mudanças');
    await pagina.assentar();
    const remocao = pagina.pedidoA('DELETE', '/correcao-pendente');
    await pagina.atender(remocao, null, { status: 204, statusText: 'No Content' });
    const documentos = documentosDaFase(documentoPedido(LAUDO), documentoPedido(RENDA));
    await pagina.reler(abertoComDocumentos(2, { resumo: ENVIADO, documentos }));

    expect(pagina.anuncios()).toContain(LIBERADO);
    expect([soLeitura(LAUDO), soLeitura(RENDA)]).toEqual([false, false]);
    expect(seletorDeArquivo(LAUDO)?.disabled).toBe(false);
    expect(seletorDeArquivo(RENDA)?.disabled).toBe(false);
  });
});
