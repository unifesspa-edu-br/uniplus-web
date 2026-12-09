import { FormatoDoTipoDeDocumentoCodigo as Formato } from '@uniplus/shared-data/configuracao';
import { describe, expect, it } from 'vitest';
import {
  mensagemDoCampo,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  criarFormularioDeTipoDocumento,
  desserializarFormatosAceitos,
  serializarFormatosAceitos,
  valoresDoTipoDocumento,
  valoresEmBrancoDoTipoDocumento,
} from './tipo-documento-form';
import { PROTECAO_PREENCHIDA, rg } from './tipos-documento.exemplos.testing';

const dadosParaComando = {
  codigo: ' NOVO ',
  nome: ' Nome ',
  descricao: '  ',

  finalidadeTratamento: ' Finalidade ',
};

describe('formulário de tipo de documento', () => {
  it('nasce vazio e exige código, categoria, nome e a proteção de dados', () => {
    const form = criarFormularioDeTipoDocumento();
    form.reset(valoresEmBrancoDoTipoDocumento());
    expect(form.invalid).toBe(true);
    form.patchValue({ codigo: 'RG', categoria: 'IDENTIFICACAO', nome: 'Registro Geral' });
    expect(form.invalid).toBe(true);
    form.patchValue(PROTECAO_PREENCHIDA);
    expect(form.valid).toBe(false);
    form.patchValue({ formatosAceitos: { PDF: true }, tamanhoMaximoMb: 10 });
    expect(form.valid).toBe(true);
  });

  it('respeita o limite de tamanho de cada campo de texto', () => {
    const form = criarFormularioDeTipoDocumento();
    form.patchValue({
      codigo: 'X'.repeat(51),
      nome: 'x',
      descricao: 'x'.repeat(1001),

      finalidadeTratamento: 'x'.repeat(501),
    });
    const erros = (nome: keyof typeof form.controls) =>
      Object.keys(form.controls[nome].errors ?? {});
    expect(erros('codigo')).toContain('maxlength');
    expect(erros('nome')).toEqual(['minlength']);
    expect(erros('descricao')).toEqual(['maxlength']);

    expect(erros('finalidadeTratamento')).toEqual(['maxlength']);
  });

  it('exige tamanho máximo e aceita uma fração de MB', () => {
    const form = criarFormularioDeTipoDocumento();
    const tamanho = form.controls.tamanhoMaximoMb;
    for (const [valor, valido] of [
      [null, false],
      [0.5, true],
      [1, true],
      [0, false],
      [-3, false],
    ] as const) {
      tamanho.setValue(valor);
      expect(tamanho.valid, String(valor)).toBe(valido);
    }
  });

  it('aceita 20 MB e informa o valor acima do limite em português', () => {
    const tamanho = criarFormularioDeTipoDocumento().controls.tamanhoMaximoMb;
    tamanho.setValue(20);
    expect(tamanho.valid).toBe(true);
    tamanho.setValue(1234.5);
    tamanho.markAsTouched();
    expect(tamanho.invalid).toBe(true);
    expect(mensagemDoCampo(tamanho)).toBe(
      'O tamanho máximo informado (1.234,5 MB) passa do limite de 20 MB que o sistema aceita.',
    );
  });

  it('carrega o tipo no formulário e apara os textos nos comandos', () => {
    const form = criarFormularioDeTipoDocumento();
    form.reset(valoresDoTipoDocumento(rg));
    expect(form.getRawValue()).toMatchObject({
      codigo: 'RG',
      formatosAceitos: { PDF: true, JPEG: true, PNG: false },
      tamanhoMaximoMb: 10,
    });
  });

  it('preserva o código e apara os demais textos nos comandos', () => {
    const form = criarFormularioDeTipoDocumento();
    form.reset(valoresDoTipoDocumento(rg));
    form.patchValue(dadosParaComando);
    expect(comandoDeCriacao(form)).toMatchObject({
      codigo: ' NOVO ',
      nome: 'Nome',
      descricao: null,

      finalidadeTratamento: 'Finalidade',
      formatosAceitos: ['PDF', 'JPEG'],
      tamanhoMaximoBytes: 10 * 1024 * 1024,
    });
    expect(comandoDeAtualizacao('1', form)).toMatchObject({ id: '1', codigo: ' NOVO ' });
  });

  it('um tipo sem descrição volta com o texto vazio e conserva os formatos', () => {
    const valores = valoresDoTipoDocumento({ ...rg, descricao: null });
    expect(valores).toMatchObject({ descricao: '', formatosAceitos: { PDF: true } });
  });

  describe('formatos aceitos', () => {
    it('serializa os sete formatos em ordem fixa', () => {
      const todos = {
        PDF: true,
        JPEG: true,
        PNG: true,
        DOCX: true,
        ODT: true,
        XLSX: true,
        ODS: true,
      };
      expect(serializarFormatosAceitos(todos)).toEqual(Object.values(Formato));
    });

    it('reconhece os códigos e conserva os formatos de documentos', () => {
      expect(
        desserializarFormatosAceitos([Formato.PDF, Formato.JPEG, Formato.DOCX, Formato.XLSX]),
      ).toEqual({
        PDF: true,
        JPEG: true,
        PNG: false,
        DOCX: true,
        ODT: false,
        XLSX: true,
        ODS: false,
      });
    });
  });

  it('liga o campo recusado pelo servidor ao controle, ignorando o desconhecido', () => {
    expect(controleDoCampoDoServidor('TamanhoMaximoBytes')).toBe('tamanhoMaximoMb');

    expect(controleDoCampoDoServidor('Desconhecido')).toBeNull();
  });
});

describe('limites do código (50 caracteres)', () => {
  it.each(['A', 'A'.repeat(50)])('aceita o código válido %s', (valor) => {
    const codigo = criarFormularioDeTipoDocumento().controls.codigo;
    codigo.setValue(valor);
    expect(codigo.valid).toBe(true);
  });

  it.each([
    ['', 'required'],
    ['A'.repeat(51), 'maxlength'],
  ] as const)('recusa o código %s por %s', (valor, erro) => {
    const codigo = criarFormularioDeTipoDocumento().controls.codigo;
    codigo.setValue(valor);
    expect(codigo.hasError(erro)).toBe(true);
  });

  it.each(['a', ' A', 'A ', '1A', 'A__B', 'A_'])(
    'preserva e recusa o código fora do formato %s',
    (valor) => {
      const codigo = criarFormularioDeTipoDocumento().controls.codigo;
      codigo.setValue(valor);
      expect(codigo.hasError('pattern')).toBe(true);
      expect(codigo.value).toBe(valor);
    },
  );
});
