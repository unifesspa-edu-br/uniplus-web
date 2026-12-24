import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import {
  type FormularioDaConvocacaoResumoDto,
  type ItemLiberadoDto,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/selecao';

import { campoDe, passos } from '../formulario/inscricao-do-candidato.page.testing';
import { campoColetado, comCampoColetado } from '../formulario/inscricao-do-candidato.testing';
import { ABERTO, comEnvio, reciboDoEnvio, recusaDaApi } from './convocacao.testing';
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
  corpoDe,
  semEspacos,
} from './formulario-da-convocacao.page.testing';

const COM_NATURALIDADE = comCampoColetado(
  COM_FAMILIA,
  campoColetado('NATURALIDADE', 'Naturalidade', TipoDeCampoCodigo.MUNICIPIO, { ordem: 10 }),
);

const ENVIADO = comEnvio(ABERTO);
const ESCOLA: ItemLiberadoDto = { nome: 'Escola do ensino médio', dado: { codigo: 'ESCOLA' } };
const RENDA_DE_MARIA: ItemLiberadoDto = {
  nome: 'Renda',
  dado: { codigo: 'RENDA', grupoCodigo: 'FAMILIA' },
  pessoa: { ocorrenciaId: 'dois', rotulo: 'Maria' },
};
const SO_OS_PEDIDOS: FormularioDaConvocacaoResumoDto = {
  ...ENVIADO,
  aceitaEnvio: true,
  itensLiberados: [ESCOLA, RENDA_DE_MARIA],
};
const EM_ANALISE = {
  codigo: 'uniplus.selecao.preenchimento_da_convocacao.cadastro_em_analise',
  mensagem: 'O seu cadastro está em análise.',
};
const NAO_ACEITO: FormularioDaConvocacaoResumoDto = {
  ...ENVIADO,
  aceitaEnvio: false,
  impedimentosDoEnvio: [EM_ANALISE],
};

const MOTIVO_DOS_PEDIDOS =
  'Seu cadastro está em análise. Agora só é possível mudar o que foi pedido: Escola do ensino médio, Renda (Maria).';
const DESFEITO = 'O que você mudou fora do que foi pedido voltou ao que estava gravado.';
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
  /** Envia, recebe a recusa por cadastro em análise e deixa pendente a releitura que ela pede. */
  const serRecusadaPorCadastroEmAnalise = async (botao = 'Enviar as alterações'): Promise<void> => {
    const envio = pagina.enviar(botao);
    pagina.responder(
      envio,
      ...recusaDaApi(422, 'Cadastro em análise', { code: EM_ANALISE.codigo }),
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
  const avisosNaTela = (): string =>
    [...pagina.tela.querySelectorAll('.alert')].map(semEspacos).join(' ');
  const passoAtual = (): string =>
    semEspacos(passos(pagina.tela).find((p) => p.getAttribute('aria-current') === 'step'));

  describe('só os itens pedidos', () => {
    it('edita só o dado pedido da pessoa certa, e explica por quê', async () => {
      await abrir(SO_OS_PEDIDOS);

      expect(pagina.valorDe('ESCOLA')).toBe('Escola Antiga');
      expect(controles(pagina.tela, 'FAMILIA.dois.RENDA')).toHaveLength(1);
      expect(controles(pagina.tela, 'FAMILIA.um.RENDA')).toHaveLength(0);
      expect(controles(pagina.tela, 'DATA_NASCIMENTO')).toHaveLength(0);
      expect(pagina.tela.querySelector('button[aria-label^="Remover"]')).toBeNull();
      expect(semEspacos(pagina.tela)).not.toContain('Acrescentar');
      const formulario = pagina.tela.querySelector('insc-formulario-do-candidato');
      expect(vezes(semEspacos(formulario), MOTIVO_DOS_PEDIDOS)).toBe(1);
    });

    it('o que não se muda diz que é só para leitura e mostra o nome do município', async () => {
      await abrir(SO_OS_PEDIDOS);

      const naturalidade = parte(pagina.tela, 'NATURALIDADE');
      expect(semEspacos(naturalidade)).toContain('Salvador');
      expect(semEspacos(naturalidade)).not.toContain('2927408');
      const descricao = (naturalidade.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => semEspacos(document.getElementById(id)))
        .join(' ');
      expect(descricao).toContain('Só para leitura.');
    });

    it('os termos já aceitos aparecem como aceitos', async () => {
      await abrir(SO_OS_PEDIDOS);
      pagina.irAoPasso('Revisão');
      await assentar();

      const texto = semEspacos(parte(pagina.tela, 'Inscricao:VERACIDADE'));
      expect(texto).toContain('Aceito');
      expect(texto).not.toContain('Não aceito');
    });

    it('envia a mudança no que foi pedido e o resto como está gravado', async () => {
      await abrir(SO_OS_PEDIDOS);
      pagina.digitar('ESCOLA', 'Escola Nova');
      const envio = pagina.enviar('Enviar as alterações');

      expect(corpoDe(envio).respostas).toMatchObject({
        ESCOLA: 'Escola Nova',
        DATA_NASCIMENTO: '1970-02-02',
      });
      expect(corpoDe(envio).grupos?.['FAMILIA']).toEqual([
        { id: 'um', respostas: { RENDA: 100 } },
        { id: 'dois', respostas: { RENDA: 200 } },
      ]);
      expect(corpoDe(envio).aceites).toHaveLength(1);
      pagina.responder(envio, ...recusaDaApi(422, 'Recusado'));
    });

    it('mantém o aviso dos itens a corrigir depois da recusa por cadastro em análise', async () => {
      const resumo = { ...SO_OS_PEDIDOS, itensAReenviar: 2, itensComPedidoDeReenvio: 2 };
      await abrir(resumo);
      await serRecusadaPorCadastroEmAnalise('Enviar de novo');
      await reler(resumo);

      expect(pagina.alerta(ITENS_PARA_CORRIGIR)).toBeDefined();
    });
  });

  describe('a restrição que chega com a página aberta', () => {
    const mudarEEnviar = async (): Promise<void> => {
      await abrir(ENVIADO);
      pagina.digitar('ESCOLA', 'Escola Nova');
      pagina.digitar('FAMILIA.um.RENDA', '999');
      await serRecusadaPorCadastroEmAnalise();
    };

    it('desfaz só o que foi mudado fora do pedido, e diz isso com o motivo', async () => {
      await mudarEEnviar();
      await reler(SO_OS_PEDIDOS);
      expect(semEspacos(pagina.tela)).toContain(DESFEITO);
      expect(pagina.anuncios()).toContain(MOTIVO_DOS_PEDIDOS);
      expect(pagina.anuncios()).toContain(DESFEITO);
      await irAosDados();

      expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
      expect(semEspacos(parte(pagina.tela, 'FAMILIA.um.RENDA'))).toContain('100');
      expect(semEspacos(pagina.tela)).not.toContain('999');
    });

    it('o aviso do que foi desfeito sai depois do envio aceito', async () => {
      await mudarEEnviar();
      await reler(SO_OS_PEDIDOS);
      expect(avisosNaTela()).toContain(DESFEITO);
      const envio = pagina.enviar('Enviar as alterações');
      expect(corpoDe(envio).grupos?.['FAMILIA']?.[0]).toEqual({
        id: 'um',
        respostas: { RENDA: 100 },
      });
      pagina.responder(envio, ...reciboDoEnvio(2, 2));
      await assentar();
      await reler(SO_OS_PEDIDOS);

      expect(avisosNaTela()).not.toContain(DESFEITO);
    });

    it('não recomeça o formulário quando só o pedido foi mudado', async () => {
      await abrir(ENVIADO);
      pagina.digitar('ESCOLA', 'Escola Nova');
      await serRecusadaPorCadastroEmAnalise();
      await reler(SO_OS_PEDIDOS);
      expect(semEspacos(pagina.tela)).not.toContain(DESFEITO);
      await irAosDados();

      expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    });

    it('a pessoa continua na seção em que estava', async () => {
      await mudarEEnviar();
      expect(passoAtual()).toContain('Revisão');
      await reler(SO_OS_PEDIDOS);

      expect(passoAtual()).toContain('Revisão');
    });

    it('com o envio não aceito, o digitado fica para consulta e sair não pede confirmação', async () => {
      await mudarEEnviar();
      await reler(NAO_ACEITO);
      await irAosDados();

      expect(semEspacos(parte(pagina.tela, 'ESCOLA'))).toContain('Escola Nova');
      expect(semEspacos(parte(pagina.tela, 'FAMILIA.um.RENDA'))).toContain('999');
      expect(semEspacos(pagina.tela)).not.toContain(DESFEITO);
      expect(pagina.fixture.componentInstance.confirmarSaida()).toBe(true);
    });
  });

  describe('envio não aceito', () => {
    it('nada se edita, não há envio e o motivo é o que a API informa', async () => {
      await abrir({ ...NAO_ACEITO, itensLiberados: [ESCOLA] });

      expect(controles(pagina.tela, 'ESCOLA')).toHaveLength(0);
      expect(controles(pagina.tela, 'FAMILIA.dois.RENDA')).toHaveLength(0);
      expect(semEspacos(pagina.tela)).toContain(EM_ANALISE.mensagem);
      pagina.irAoPasso('Revisão');
      await assentar();
      expect(pagina.tela.querySelector('ptl-acoes-da-inscricao')).toBeNull();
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

  it.each([
    ['só os itens pedidos', SO_OS_PEDIDOS],
    ['o envio não aceito', NAO_ACEITO],
  ])('não apresenta violação de acessibilidade com %s', async (_, resumo) => {
    await abrir(resumo);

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

  it('só o documento pedido recebe arquivo', async () => {
    const documento = { exigenciaId: documentoPedido(LAUDO).exigenciaId };
    await abrir({ ...SO_OS_PEDIDOS, itensLiberados: [{ nome: LAUDO, documento }] });
    await pagina.irAosDocumentos();

    expect(soLeitura(LAUDO)).toBe(false);
    expect(seletorDeArquivo(LAUDO)?.disabled).toBe(false);
    expect(soLeitura(RENDA)).toBe(true);
    expect(seletorDeArquivo(RENDA)?.disabled).toBe(true);
  });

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
    const resumo = { ...ENVIADO, aceitaEnvio: false, impedimentosDoEnvio: [EM_ANALISE] };
    await pagina.reler(abertoComDocumentos(2, { resumo, documentos }));
    await pagina.assentar();

    expect(escola.isConnected).toBe(false);
    expect(parte(pagina.tela, 'ESCOLA').contains(document.activeElement)).toBe(true);
  });

  it('o foco no arquivo de um documento que deixa de receber envio vai ao título', async () => {
    await abrir(ENVIADO);
    await pagina.irAosDocumentos();
    await pagina.anexar(LAUDO);
    const inicio = pagina.pedidoA('POST', '/documentos/envios');
    await pagina.atender(inicio, ...recusaDaApi(503, 'Ocupado.'));
    const arquivo = seletorDeArquivo(RENDA);
    arquivo?.focus();
    const documentos = documentosDaFase(documentoPedido(LAUDO), documentoPedido(RENDA));
    const exigencia = { exigenciaId: documentoPedido(LAUDO).exigenciaId };
    const itensLiberados = [{ nome: LAUDO, documento: exigencia }];
    const resumo = { ...ENVIADO, aceitaEnvio: true, itensLiberados };
    await pagina.reler(abertoComDocumentos(2, { resumo, documentos }));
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
  });
});
