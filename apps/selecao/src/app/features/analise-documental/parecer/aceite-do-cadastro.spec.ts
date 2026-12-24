import { ResultadoDaAnaliseCodigo, SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PARECER, ParecerNaTela, cadastroAberto } from './parecer.testing';

const RENDA = 'Comprovante de renda';
const IDENTIDADE = 'Documento de identidade';
const NAO_INFORMADO = 'uniplus.validacao.obrigatorio';
const NAO_CABE = 'uniplus.selecao.parecer_da_banca.aceite_com_exigencia_nao_atendida';

function recusaDoAceite(code: string, message: string) {
  return {
    errors: ['motivoFavoravelId', 'textoDoAceite'].map((field) => ({ field, code, message })),
  };
}

const FALTA = recusaDoAceite(NAO_INFORMADO, 'Informe o aceite.');

function comRendaObrigatoria(obrigatoria: boolean) {
  const itens = cadastroAberto().itens ?? [];
  return cadastroAberto({
    itens: itens.map((item) => (item.exigencia.nome === RENDA ? { ...item, obrigatoria } : item)),
  });
}

describe('aceite do cadastro com documento não aceito', () => {
  let tela: ParecerNaTela;

  beforeEach(() => {
    tela = new ParecerNaTela();
  });

  afterEach(() => tela.desmontar());

  const bloco = () => tela.todos('sel-bloco-do-aceite')[0];
  const motivo = () => bloco().querySelector('select') as HTMLSelectElement;
  const justificativa = () => bloco().querySelector('textarea') as HTMLTextAreaElement;
  const aviso = () => tela.um('[data-aviso-do-aceite]').textContent?.trim();

  async function registrarERecusar(corpo: object): Promise<Record<string, unknown>> {
    await tela.registrar();
    const pedido = tela.pedidoDoParecer();
    await tela.recusar(pedido, 422, corpo);
    return pedido.request.body as Record<string, unknown>;
  }

  async function naoAceitarARendaEPedirOAceite(): Promise<void> {
    await tela.naoAceitar(RENDA);
    await tela.decidir(IDENTIDADE, 'Aceito');
    expect(bloco()).toBeUndefined();
    await registrarERecusar(FALTA);
  }

  async function preencherOAceite(): Promise<void> {
    await tela.escolher(motivo(), 'favoravel');
    await tela.escrever(justificativa(), 'A outra comprovação basta.');
  }

  it.each([
    ['de grupo de alternativas', true],
    ['facultativo', false],
  ])('com documento %s não aceito, pede o aceite quando a API o cobra', async (_, obrigatoria) => {
    await tela.abrir(comRendaObrigatoria(obrigatoria));

    await naoAceitarARendaEPedirOAceite();

    expect(bloco().textContent).toContain('atendidas mesmo com documento não aceito');
    expect(bloco().querySelector('[role="group"]')?.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.activeElement).toBe(motivo());
    await preencherOAceite();
    const enviado = await registrarERecusar({});
    expect(enviado['motivoFavoravelId']).toBe('favoravel');
    expect(enviado['textoDoAceite']).toBe('A outra comprovação basta.');
  });

  it('mudar uma decisão volta à regra normal, e desfazer traz o bloco com o texto', async () => {
    await tela.abrir();
    await naoAceitarARendaEPedirOAceite();
    await preencherOAceite();
    expect(aviso()).toBe('');

    await tela.decidir(IDENTIDADE, 'Não aceito');
    expect(bloco()).toBeUndefined();
    expect(aviso()).toContain('não vai neste parecer');

    await tela.decidir(IDENTIDADE, 'Aceito');
    expect(justificativa().value).toBe('A outra comprovação basta.');
    expect(aviso()).toBe('');
  });

  it('quando o aceite não cabe, esconde o bloco, não o envia e guarda o texto', async () => {
    await tela.abrir();
    await naoAceitarARendaEPedirOAceite();
    await preencherOAceite();

    await registrarERecusar(recusaDoAceite(NAO_CABE, 'Retire o motivo e o texto.'));

    expect(bloco()).toBeUndefined();
    expect(tela.um('[data-recusa-geral]').textContent).toContain('não serão enviados');
    expect(aviso()).toContain('o texto não fica guardado');
    const enviado = await registrarERecusar({});
    expect(enviado['motivoFavoravelId']).toBeNull();
    expect(enviado['textoDoAceite']).toBeNull();
    await tela.decidir(RENDA, 'Aceito');
    expect(justificativa().value).toBe('A outra comprovação basta.');
  });

  it('o parecer deferido com documento não aceito abre já com o bloco', async () => {
    await tela.abrir(
      cadastroAberto({
        situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
        parecerVigente: {
          ...PARECER,
          resultado: ResultadoDaAnaliseCodigo.DEFERIDA,
          motivoFavoravelId: 'favoravel',
          textoDoAceite: 'Comprovado por outro documento.',
        },
      }),
    );

    expect(justificativa().value).toBe('Comprovado por outro documento.');
    expect(bloco().textContent).toContain('atendidas mesmo com documento não aceito');
  });
});
