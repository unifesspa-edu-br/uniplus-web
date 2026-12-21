import type { CorpoEnviado } from '../../../shared/gravacao/resultado-da-gravacao';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { inscricaoGravada } from '../formulario-de-inscricao.testing';
import type { FormularioParaEnviar } from './gravacao-dos-formularios.service';
import { resolverDestinosDoFormulario } from './destinos-do-formulario-recusado';
import { resumoDoFormularioRecusado } from './resumo-do-formulario-recusado';

const formulario: FormularioParaEnviar = {
  codigo: 'INSCRICAO',
  nome: 'Inscrição',
  fase: 'INSCRICAO',
  daInscricao: true,
  obrigatorio: true,
  consequenciaDaFaltaDeEnvio: null,
  conteudo: inscricaoGravada(),
};
const problema: ProblemDetails = {
  status: 422,
  type: 'about:blank',
  title: 'Recusa',
  detail: 'Detalhe',
  code: 'recusa',
  traceId: '',
};
const corpo = {
  itens: [{ dadoCodigo: 'PCD', regras: {} }],
  paginas: [{ codigo: 'S1' }],
} as unknown as CorpoEnviado;

describe('Resumo do formulário recusado', () => {
  it('mostra item, página e causa geral na ordem recebida', () => {
    expect(
      resumoDoFormularioRecusado(
        formulario,
        {
          ...problema,
          errors: [
            { field: 'itens[0].rotulo', message: 'Item inválido.', code: 'item' },
            { field: 'paginas[0].titulo', message: 'Página inválida.', code: 'pagina' },
            { message: 'Recusa geral.', code: 'geral' },
          ],
        },
        resolverDestinosDoFormulario(corpo),
      ),
    ).toEqual([
      'Formulário Inscrição — S1 — PCD: Item inválido. (código item)',
      'Formulário Inscrição — S1: Página inválida. (código pagina)',
      'Recusa geral. (código geral)',
    ]);
  });

  it.each([
    ['item', 'itens[0]', 'Formulário Inscrição — S1 — PCD'],
    ['restrição', 'itens[0].regras.restricoes[0]', 'Formulário Inscrição — S1 — PCD'],
    [
      'grupo de opções',
      'itens[0].regras.restricoes[0].entradas[0]',
      'Formulário Inscrição — S1 — PCD',
    ],
    ['página', 'paginas[0]', 'Formulário Inscrição — S1'],
    ['resumo', 'desconhecido', 'Formulário Inscrição'],
    ['fase', 'faseId', 'Formulário Inscrição — Fase em que o candidato responde'],
    ['código', 'formularioCodigo', 'Formulário Inscrição — Código do formulário'],
    [
      'consequência',
      'consequenciaDaFaltaDeEnvio',
      'Formulário Inscrição — Se o candidato não enviar',
    ],
  ])('mostra o destino de %s', (_tipo, campo, lugar) => {
    expect(
      resumoDoFormularioRecusado(
        formulario,
        {
          ...problema,
          errors: [{ field: campo, message: 'Recusado.', code: 'erro' }],
        },
        resolverDestinosDoFormulario(corpo),
      ),
    ).toEqual([`${lugar}: Recusado. (código erro)`]);
  });

  it('mostra o título do termo enviado', () => {
    expect(
      resumoDoFormularioRecusado(
        formulario,
        {
          ...problema,
          errors: [{ field: 'termos[0]', message: 'Recusado.', code: 'erro' }],
        },
        resolverDestinosDoFormulario({
          termos: [{ codigo: 'ACEITE', titulo: 'Consentimento' }],
        } as unknown as CorpoEnviado),
      ),
    ).toEqual(['Formulário Inscrição — Termo de aceite «Consentimento»: Recusado. (código erro)']);
  });

  it('mostra o formulário quando o termo enviado não tem título', () => {
    expect(
      resumoDoFormularioRecusado(
        formulario,
        {
          ...problema,
          errors: [{ field: 'termos[0]', message: 'Recusado.', code: 'erro' }],
        },
        resolverDestinosDoFormulario({ termos: [{ codigo: 'ACEITE' }] } as unknown as CorpoEnviado),
      ),
    ).toEqual(['Formulário Inscrição: Recusado. (código erro)']);
  });

  it('mostra uma única vez a causa marcada repetida', () => {
    const causa = { field: 'itens[0]', message: 'Item inválido.', code: 'item' };
    expect(
      resumoDoFormularioRecusado(
        formulario,
        { ...problema, errors: [causa, causa] },
        resolverDestinosDoFormulario(corpo),
      ),
    ).toEqual(['Formulário Inscrição — S1 — PCD: Item inválido. (código item)']);
  });

  it('mostra o formulário quando o campo não aponta um elemento enviado', () => {
    expect(
      resumoDoFormularioRecusado(
        formulario,
        {
          ...problema,
          errors: [{ field: 'itens[99]', message: 'Item ausente.', code: 'ausente' }],
        },
        resolverDestinosDoFormulario(corpo),
      ),
    ).toEqual(['Formulário Inscrição: Item ausente. (código ausente)']);
  });
});

it('preserva páginas distintas com o mesmo nome e elimina repetição exata', () => {
  const causa = { field: 'paginas[0]', message: 'Confira.', code: 'erro' };
  const outra = { ...causa, field: 'paginas[1]' };
  expect(
    resumoDoFormularioRecusado(
      formulario,
      { ...problema, errors: [causa, outra, causa] },
      resolverDestinosDoFormulario({
        paginas: [{ codigo: 'S1' }, { codigo: 'S1' }],
      } as unknown as CorpoEnviado),
    ),
  ).toEqual([
    'Formulário Inscrição — S1: Confira. (código erro)',
    'Formulário Inscrição — S1: Confira. (código erro)',
  ]);
});
