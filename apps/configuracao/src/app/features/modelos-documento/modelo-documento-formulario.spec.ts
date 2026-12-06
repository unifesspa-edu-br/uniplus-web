import { problemaModelo } from './modelos-documento.testing';
import { describe, expect, it } from 'vitest';
import { mensagemDeErroDoControle, validarParaEnvio } from '../../shared/formulario';
import {
  falhaDoModelo,
  criarFormularioDoModelo,
  dadosDoModelo,
} from './modelo-documento-formulario';

describe('formulário do modelo', () => {
  it('exige nome não vazio e conta caracteres como a API', () => {
    const form = criarFormularioDoModelo();
    form.controls.nome.setValue('   ');
    expect(form.controls.nome.hasError('required')).toBe(true);
    form.controls.nome.setValue('😀'.repeat(200));
    expect(form.controls.nome.valid).toBe(true);
    form.controls.nome.setValue('😀'.repeat(201));
    expect(form.controls.nome.hasError('maxlength')).toBe(true);
    form.controls.descricao.setValue('😀'.repeat(1001));
    expect(form.controls.descricao.hasError('maxlength')).toBe(true);
  });

  it('apara os dados e envia descrição em branco como null', () => {
    const form = criarFormularioDoModelo();
    form.setValue({ nome: ' Nome ', descricao: '  ', tipoDeDocumentoId: 'tipo' });
    expect(dadosDoModelo(form)).toEqual({
      nome: 'Nome',
      descricao: null,
      tipoDeDocumentoId: 'tipo',
    });
    form.controls.descricao.setValue(' Texto ');
    expect(dadosDoModelo(form).descricao).toBe('Texto');
  });

  it('aplica todas as recusas ao campo indicado e permite novo envio', () => {
    const form = criarFormularioDoModelo();
    form.setValue({ nome: 'Nome', descricao: '', tipoDeDocumentoId: 'tipo' });
    const geral = falhaDoModelo(
      problemaModelo({
        title: 'Recusa',
        code: 'validacao',
        errors: [
          { code: 'a', field: 'Comando.Nome', message: 'Primeira.' },
          { code: 'b', field: 'Nome', message: 'Segunda.' },
          { code: 'c', field: 'Outro', message: 'Geral.' },
        ],
      }),
      form,
    );
    expect(geral).toBe('Geral.');
    expect(mensagemDeErroDoControle(form.controls.nome)).toBe('Primeira. Segunda.');
    expect(validarParaEnvio(form)).toBe(true);
    expect(form.controls.nome.errors).toBeNull();
  });

  it('atribui as causas aos campos correspondentes', () => {
    const form = criarFormularioDoModelo();
    const problema = problemaModelo({
      code: 'validacao',
      errors: [
        { code: 'a', field: 'nome', message: 'Nome recusado.' },
        { code: 'b', field: 'descricao', message: 'Descrição recusada.' },
        { code: 'c', field: 'tipoDeDocumentoId', message: 'Tipo recusado.' },
      ],
    });
    expect(falhaDoModelo(problema, form)).toBeNull();
    expect(mensagemDeErroDoControle(form.controls.nome)).toBe('Nome recusado.');
    expect(mensagemDeErroDoControle(form.controls.descricao)).toBe('Descrição recusada.');
    expect(mensagemDeErroDoControle(form.controls.tipoDeDocumentoId)).toBe('Tipo recusado.');
  });
});
