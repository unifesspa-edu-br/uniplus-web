import { expect, test, type Locator, type Page } from '@playwright/test';
import type {
  FormularioDaConvocacaoDto,
  FormularioDaConvocacaoResumoDto,
  PedidoDeReenvioDto,
} from '@uniplus/shared-data/selecao';
import { conferirNoCartao } from '../support/cartao-de-documento';
import { comEnvio, COM_PRAZO_ABERTO } from '../support/convocacao-simulada';
import {
  abrirFormularioComDocumentos,
  anexar,
  faltaUmDocumento,
  FormularioComDocumentos,
  LAUDO,
  SECAO_DE_DOCUMENTOS,
  tituloDaSecao,
} from '../support/documentos-da-convocacao-simulados';
import {
  conferirAcessibilidadeELargura,
  prepararAparelho,
  respostaFinal,
} from '../support/formulario-da-convocacao-na-tela';
import { TITULOS_DAS_SECOES } from '../support/inscricao-para-refluxo';
import { EXPLICACAO, simularPedidos } from '../support/pedidos-de-reenvio-simulados';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';
const EXIGENCIA_DO_LAUDO = `exigencia-${LAUDO}`;
const IMPEDIMENTO = 'O seu cadastro está em análise e não recebe novo envio agora.';
const MOTIVO_DOS_PEDIDOS = `Seu cadastro está em análise. Agora só é possível mudar o que foi pedido: ${LAUDO}.`;

const PEDIDO_DO_LAUDO: PedidoDeReenvioDto = {
  pedidoId: '0199e000-0000-7000-8000-0000000000a1',
  formularioCodigo: 'HABILITACAO',
  formularioTitulo: 'Habilitação',
  origem: {
    codigo: 'PRE_ANALISE' as PedidoDeReenvioDto['origem']['codigo'],
    rotulo: 'Pré-análise',
  },
  pedidoEm: '2027-02-03T12:00:00Z',
  fimDoPrazo: '2027-02-04T21:00:00Z',
  itens: [
    {
      itemDoPedidoId: '0199e000-0000-7000-8000-0000000000a2',
      nome: LAUDO,
      motivo: { codigo: 'DOCUMENTO_ILEGIVEL', descricao: 'Documento ilegível' },
      explicacao: EXPLICACAO,
      documento: { exigenciaId: EXIGENCIA_DO_LAUDO },
      situacao: {
        codigo: 'ABERTO' as PedidoDeReenvioDto['itens'][number]['situacao']['codigo'],
        rotulo: 'Aberto',
      },
    },
  ],
};

/** O formulário já enviado, com o que a API informa sobre o que ainda se pode mudar. */
class FormularioJaEnviado extends FormularioComDocumentos {
  constructor(private readonly aceite: Partial<FormularioDaConvocacaoResumoDto>) {
    super();
    this.respostas = { RESPOSTA_FINAL: 'Exemplo' };
  }

  protected override conteudo(): FormularioDaConvocacaoDto {
    const resumo = { ...comEnvio(COM_PRAZO_ABERTO), aceitaRascunho: true, ...this.aceite };
    return { ...super.conteudo(), resumo };
  }
}

const SO_O_LAUDO: Partial<FormularioDaConvocacaoResumoDto> = {
  aceitaEnvio: true,
  itensLiberados: [{ nome: LAUDO, documento: { exigenciaId: EXIGENCIA_DO_LAUDO } }],
};

const enviarOLaudo = (page: Page): Locator => page.getByRole('button', { name: `Enviar ${LAUDO}` });

async function irAosDocumentos(page: Page): Promise<void> {
  const ate = TITULOS_DAS_SECOES.indexOf(SECAO_DE_DOCUMENTOS);
  for (const secao of TITULOS_DAS_SECOES.slice(1, ate + 1))
    await page.getByRole('button', { name: `Avançar para ${secao}` }).click();
}

async function irAUltimaSecaoDepoisDosDocumentos(page: Page): Promise<void> {
  const desde = TITULOS_DAS_SECOES.indexOf(SECAO_DE_DOCUMENTOS) + 1;
  for (const secao of TITULOS_DAS_SECOES.slice(desde))
    await page.getByRole('button', { name: `Avançar para ${secao}` }).click();
  await expect(
    tituloDaSecao(page, TITULOS_DAS_SECOES[TITULOS_DAS_SECOES.length - 1]),
  ).toBeVisible();
}

async function conferirQueOLaudoPedidoSegura(page: Page): Promise<void> {
  const seguinte = TITULOS_DAS_SECOES[TITULOS_DAS_SECOES.indexOf(SECAO_DE_DOCUMENTOS) + 1];
  await page.getByRole('button', { name: `Avançar para ${seguinte}` }).click();
  await expect(faltaUmDocumento(page)).toBeVisible();
  await expect(tituloDaSecao(page, SECAO_DE_DOCUMENTOS)).toBeVisible();
}

async function abrir(page: Page, guardado: FormularioComDocumentos): Promise<void> {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirFormularioComDocumentos(page, [], guardado);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
}

test.use({ timezoneId: 'Asia/Tokyo' });

test('com itens liberados, só o documento pedido se envia, em 320 px', async ({ page }) => {
  await abrir(page, new FormularioJaEnviado(SO_O_LAUDO));
  await expect(page.getByText(MOTIVO_DOS_PEDIDOS).first()).toBeVisible();

  await irAosDocumentos(page);
  await expect(enviarOLaudo(page)).toBeEnabled();
  await expect(page.getByText('Correção pedida', { exact: true })).toBeVisible();
  await conferirAcessibilidadeELargura(page);

  await conferirQueOLaudoPedidoSegura(page);
  await anexar(page, LAUDO, 'laudo.pdf');
  // A seção só libera depois que a verificação do arquivo termina.
  await conferirNoCartao(page, LAUDO, 'Enviado');
  await expect(faltaUmDocumento(page)).toHaveCount(0);

  await irAUltimaSecaoDepoisDosDocumentos(page);
  await expect(respostaFinal(page)).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Resposta final' })).toContainText('Exemplo');
  await expect(page.getByText('Só para leitura.', { exact: true })).toBeVisible();
  await conferirAcessibilidadeELargura(page);
});

test('com o envio não aceito, nada se muda nem se envia, em 320 px', async ({ page }) => {
  const impedimentosDoEnvio = [{ codigo: 'uniplus.selecao.teste', mensagem: IMPEDIMENTO }];
  await abrir(page, new FormularioJaEnviado({ aceitaEnvio: false, impedimentosDoEnvio }));
  await expect(page.getByText(IMPEDIMENTO).first()).toBeVisible();

  await irAosDocumentos(page);
  await expect(enviarOLaudo(page)).toBeDisabled();
  await conferirAcessibilidadeELargura(page);

  await irAUltimaSecaoDepoisDosDocumentos(page);
  await expect(respostaFinal(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Enviar/ })).toHaveCount(0);
  await conferirAcessibilidadeELargura(page);
});

test('o link «Enviar de novo» leva ao documento com o motivo, em 320 px', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await simularPedidos(page, { pedidos: [PEDIDO_DO_LAUDO] });
  await abrirFormularioComDocumentos(page, [], new FormularioJaEnviado({ itensAReenviar: 1 }));
  await page.getByRole('link', { name: 'Ver os pedidos de reenvio' }).click();

  await page.getByRole('link', { name: `Enviar de novo: ${LAUDO}` }).click();

  await expect(page).toHaveURL(/\/formularios\/HABILITACAO\?item=0199e000-/);
  expect(decodeURIComponent(page.url())).not.toContain('cortada');
  const titulo = page.getByRole('heading', { name: LAUDO });
  const cartao = page.getByRole('listitem').filter({ has: titulo });
  await expect(titulo).toBeFocused();
  await expect(cartao).toContainText('Documento ilegível');
  await expect(cartao).toContainText(EXPLICACAO);
  await conferirAcessibilidadeELargura(page);
});
