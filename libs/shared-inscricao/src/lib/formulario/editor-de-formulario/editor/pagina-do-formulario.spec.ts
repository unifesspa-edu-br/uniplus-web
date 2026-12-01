import { beforeEach, describe, expect, it } from 'vitest';
import { CenarioDoEditorDeFormulario, conteudo, dado, item } from '../editor-de-formulario.testing';

const valores = ['RG', 'CIN', 'CNH', 'TRABALHO', 'CONSELHO', 'PASSAPORTE', 'FUNCIONAL', 'MILITAR'];

describe('Página dos dados básicos', () => {
  let cenario: CenarioDoEditorDeFormulario;
  beforeEach(() => {
    cenario = CenarioDoEditorDeFormulario.preparar();
    cenario.montar();
    cenario.entrada('catalogo', [
      {
        ...dado('DOCUMENTO_IDENTIFICACAO'),
        dominio: { codigo: 'OPCAO', rotulo: 'Opção' },
        valoresDominio: valores,
      },
      dado('NOME'),
    ]);
    cenario.entrada('conteudo', {
      ...conteudo,
      paginas: [{ ...conteudo.paginas?.[0], codigo: 'DADOS_BASICOS' }],
      itens: [
        item('NOME', 0, { paginaCodigo: 'DADOS_BASICOS' }),
        item('DOCUMENTO_IDENTIFICACAO', 1, { paginaCodigo: 'DADOS_BASICOS' }),
      ],
    });
    cenario.detectar();
  });

  it('oferece apenas as oito caixas e explica a exceção', () => {
    const corpo = cenario.tela.querySelector('#f-pagina-DADOS_BASICOS-corpo') as HTMLElement;
    const tipos = [...corpo.querySelectorAll('input, select, textarea, button')].map((controle) =>
      controle.getAttribute('type'),
    );
    expect(tipos).toEqual(valores.map(() => 'checkbox'));
    expect(textoDeAjuda(corpo)).toBe(
      'Os dados de identificação e contato que toda inscrição coleta. O sistema mantém esta seção; nela, só as opções do documento de identificação podem ser escolhidas.',
    );
  });
});

function textoDeAjuda(corpo: HTMLElement): string | undefined {
  return corpo
    .querySelector('p')
    ?.textContent?.trim()
    .replaceAll('\n', ' ')
    .replaceAll('            ', ' ');
}
