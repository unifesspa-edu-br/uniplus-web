import {
  SituacaoDoCadastroCodigo,
  type CadastroAbertoDto,
  type ParecerVigenteDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PARECER, ParecerNaTela, cadastroAberto } from './parecer.testing';

const CONFERENCIA: Partial<CadastroAbertoDto> = {
  itensDeConferencia: [
    { chave: 'legivel', texto: 'Arquivo legível' },
    { chave: 'assinado', texto: 'Arquivo assinado' },
  ],
};

function registrado(parecerVigente: ParecerVigenteDto): CadastroAbertoDto {
  const situacao = SituacaoDoCadastroCodigo.CONCLUIDA;
  return cadastroAberto({ ...CONFERENCIA, situacao, parecerVigente });
}

/** O que cada consulta pode mostrar, a partir do que foi enviado. */
const RESULTADOS: readonly [string, (enviado: Partial<ParecerVigenteDto>) => CadastroAbertoDto][] =
  [
    ['ainda nada', () => cadastroAberto(CONFERENCIA)],
    ['o parecer enviado', (enviado) => registrado({ ...PARECER, ...enviado, parecerId: 'r2' })],
    ['outro parecer', () => registrado({ ...PARECER, parecerId: 'r3' })],
  ];

describe('consulta sobre o envio do parecer', () => {
  let tela: ParecerNaTela;

  beforeEach(() => {
    tela = new ParecerNaTela();
  });

  afterEach(() => tela.desmontar());

  /** Os campos do formulário e as etiquetas já incluídas neles. */
  const campos = () => [
    ...tela
      .todos<HTMLInputElement>(
        'sel-formulario-do-parecer input, sel-formulario-do-parecer select, sel-formulario-do-parecer textarea',
      )
      .map((campo) => `${campo.type}:${campo.value}:${campo.checked}`),
    ...tela.todos('ui-campo-de-etiquetas').map((etiquetas) => etiquetas.textContent),
  ];

  async function marcar(grupo: number, opcao: number): Promise<void> {
    const conferencia = tela.todos('sel-lista-de-conferencia fieldset')[grupo];
    conferencia.querySelectorAll('input')[opcao].click();
    await tela.assentar();
  }

  async function incluirItemDoEdital(texto: string, incluir: boolean): Promise<void> {
    const cartao = tela.documento('Documento de identidade');
    const campo = cartao.querySelector('ui-campo-de-etiquetas input') as HTMLInputElement;
    await tela.escrever(campo, texto);
    if (incluir) campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await tela.assentar();
  }

  async function preencherEEnviar(): Promise<Partial<ParecerVigenteDto>> {
    await tela.abrir(cadastroAberto(CONFERENCIA));
    await tela.aceitarTudo();
    await tela.naoAceitar('Documento de identidade', 'Falta o verso.');
    await marcar(0, 0);
    await marcar(1, 1);
    await tela.registrar();
    const pedido = tela.pedidoDoParecer();
    pedido.error(new ProgressEvent('error'));
    await tela.assentar();
    return pedido.request.body as Partial<ParecerVigenteDto>;
  }

  it.each(RESULTADOS)('mostrando %s, nenhum campo muda', async (_caso, depois) => {
    const enviado = await preencherEEnviar();
    await tela.responder(cadastroAberto(CONFERENCIA));
    await tela.responder(cadastroAberto(CONFERENCIA));
    await incluirItemDoEdital('9.14', true);
    await incluirItemDoEdital('7.3', false);
    await marcar(1, 0);
    const antes = campos();

    await tela.clicar('Consultar de novo');
    await tela.responder(depois(enviado), '"2"');
    await tela.responder(depois(enviado), '"2"');

    expect(campos()).toEqual(antes);
    expect(antes).toContain('text:7.3:false');
  });
});
