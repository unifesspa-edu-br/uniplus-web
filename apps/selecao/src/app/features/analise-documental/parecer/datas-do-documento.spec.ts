import {
  ResultadoDoDocumentoCodigo,
  SituacaoDaEntregaCodigo,
  SituacaoDoCadastroCodigo,
} from '@uniplus/shared-data/selecao';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { PARECER, ParecerNaTela, cadastroAberto } from './parecer.testing';

const RENDA = 'Comprovante de renda';
const IDENTIDADE = 'Documento de identidade';
const EMISSAO = 'Data de emissão';
const VENCIMENTO = 'Data de vencimento';

/** O cadastro padrão com o comprovante de renda pedindo as datas informadas. */
function pedindo(pedeDataDeEmissao: boolean, pedeDataDeVencimento: boolean) {
  const itens = cadastroAberto().itens ?? [];
  return cadastroAberto({
    itens: itens.map((item) =>
      item.exigencia.nome === RENDA ? { ...item, pedeDataDeEmissao, pedeDataDeVencimento } : item,
    ),
  });
}

describe('datas do documento aceito', () => {
  let tela: ParecerNaTela;

  beforeEach(() => {
    tela = new ParecerNaTela();
  });

  afterEach(() => tela.desmontar());

  function campo(rotulo: string): HTMLInputElement | null {
    const rotulos = Array.from(tela.documento(RENDA).querySelectorAll('label.field__label'));
    const achado = rotulos.find((candidato) => candidato.textContent?.trim().startsWith(rotulo));
    const id = achado?.getAttribute('for');
    return id ? tela.documento(RENDA).querySelector<HTMLInputElement>(`#${id}`) : null;
  }

  const erroDe = (rotulo: string) =>
    document
      .getElementById(campo(rotulo)?.getAttribute('aria-describedby') ?? '')
      ?.textContent?.trim();

  async function informar(rotulo: string, data: string): Promise<void> {
    await tela.escrever(campo(rotulo) as HTMLInputElement, data);
  }

  async function registrarEReceberOItem(): Promise<Record<string, unknown>> {
    await tela.registrar();
    const pedido = tela.pedidoDoParecer();
    const corpo = pedido.request.body as { itens: Record<string, unknown>[] };
    await tela.recusar(pedido, 422, {});
    return corpo.itens[0];
  }

  async function aceitarTudo(cadastro = pedindo(true, true)): Promise<void> {
    await tela.abrir(cadastro);
    await tela.aceitarTudo();
  }

  const SO_A_DE_EMISSAO = {
    pedidas: [true, false] as [boolean, boolean],
    rotulo: EMISSAO,
    ausente: VENCIMENTO,
    enviada: 'dataDeEmissao',
    naoEnviada: 'dataDeVencimento',
  };
  const SO_A_DE_VENCIMENTO = {
    pedidas: [false, true] as [boolean, boolean],
    rotulo: VENCIMENTO,
    ausente: EMISSAO,
    enviada: 'dataDeVencimento',
    naoEnviada: 'dataDeEmissao',
  };

  it.each([SO_A_DE_EMISSAO, SO_A_DE_VENCIMENTO])(
    'pede só a $rotulo, aponta a falta no item e a envia',
    async ({ pedidas, rotulo, ausente, enviada, naoEnviada }) => {
      await aceitarTudo(pedindo(...pedidas));
      expect(campo(ausente)).toBeNull();

      await tela.registrar();

      expect(erroDe(rotulo)).toContain('Informe a data de');
      expect(document.activeElement).toBe(campo(rotulo));
      await informar(rotulo, '2027-01-10');
      const item = await registrarEReceberOItem();
      expect(item[enviada]).toBe('2027-01-10');
      expect(item).not.toHaveProperty(naoEnviada);
    },
  );

  it('pede as duas, e a data apagada depois volta a impedir o envio', async () => {
    await aceitarTudo();
    await informar(EMISSAO, '2027-01-10');
    await informar(VENCIMENTO, '2030-01-10');
    expect(await registrarEReceberOItem()).toMatchObject({
      dataDeEmissao: '2027-01-10',
      dataDeVencimento: '2030-01-10',
    });

    await informar(VENCIMENTO, '');
    await tela.registrar();

    expect(erroDe(VENCIMENTO)).toBe('Informe a data de vencimento do documento.');
    expect(campo(EMISSAO)?.getAttribute('aria-invalid')).toBeNull();
  });

  it('no documento não aceito não há data na tela nem no envio', async () => {
    await aceitarTudo();
    await informar(EMISSAO, '2027-01-10');

    await tela.naoAceitar(RENDA);

    expect(campo(EMISSAO)).toBeNull();
    expect(await registrarEReceberOItem()).not.toHaveProperty('dataDeEmissao');
    await tela.decidir(RENDA, 'Aceito');
    expect(campo(EMISSAO)?.value).toBe('2027-01-10');
  });

  it('o campo se declara obrigatório e a data digitada faz a saída perguntar', async () => {
    const confirmar = vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar');
    confirmar.mockReturnValue(false);
    await tela.abrir(pedindo(true, false));
    await tela.decidir(RENDA, 'Aceito');
    expect(campo(EMISSAO)?.getAttribute('aria-required')).toBe('true');
    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(true);

    await informar(EMISSAO, '2027-01-10');

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(confirmar).toHaveBeenCalledOnce();
  });

  it('a recusa da API aparece no campo da data', async () => {
    await aceitarTudo();
    await informar(EMISSAO, '2027-01-10');
    await informar(VENCIMENTO, '2030-01-10');
    await tela.registrar();

    await tela.recusar(tela.pedidoDoParecer(), 422, {
      errors: [{ field: 'itens[0].dataDeEmissao', code: 'c.data', message: 'Data no futuro.' }],
    });

    expect(erroDe(EMISSAO)).toBe('Data no futuro.');
    expect(document.activeElement).toBe(campo(EMISSAO));
  });

  it('não pede data do documento que não foi apresentado', async () => {
    const itens = pedindo(true, true).itens ?? [];
    await tela.abrir(
      cadastroAberto({
        itens: itens.map((item) => ({
          ...item,
          situacao: { codigo: SituacaoDaEntregaCodigo.NAO_ENTREGUE, rotulo: 'Não entregue' },
          arquivos: [],
        })),
      }),
    );

    await tela.decidir(RENDA, 'Aceito');
    await tela.decidir(IDENTIDADE, 'Aceito');

    expect(campo(EMISSAO)).toBeNull();
  });

  function comVigenteDatado(podeRegistrarParecer: boolean) {
    const [renda, identidade] = PARECER.itens;
    const aceito = { itemId: renda.itemId, resultado: ResultadoDoDocumentoCodigo.ACEITO };
    return {
      ...pedindo(true, false),
      podeRegistrarParecer,
      parecerVigente: {
        ...PARECER,
        itens: [{ ...aceito, dataDeEmissao: '2027-01-10' }, identidade],
      },
    };
  }

  it('o formulário parte da data registrada', async () => {
    await tela.abrir(comVigenteDatado(true));

    expect(campo(EMISSAO)?.value).toBe('2027-01-10');
  });

  it('o parecer em leitura mostra a data registrada', async () => {
    await tela.abrir({ ...comVigenteDatado(false), situacao: SituacaoDoCadastroCodigo.CONCLUIDA });

    expect(tela.um('sel-parecer-registrado').textContent).toContain('10/01/2027');
  });
});
