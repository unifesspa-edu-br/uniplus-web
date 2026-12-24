import { SentidoDoMotivoCodigo } from '@uniplus/shared-data/selecao';
import { TipoMotivoDeDecisaoCodigo } from '@uniplus/shared-data/configuracao';
import { describe, expect, it } from 'vitest';
import {
  MOTIVO_EM_BRANCO,
  ajustarAoModo,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  criarFormularioDeMotivo,
  valoresDoMotivo,
} from './motivo-de-decisao-form';
import { isencao } from './motivos-de-decisao.testing';
import { regraDaSubclassificacao } from './tipos-de-motivo';

describe('formulário de motivo de decisão', () => {
  it('na criação, valida o formato do código e o tamanho da descrição', () => {
    const form = criarFormularioDeMotivo();
    ajustarAoModo(form, 'criar', 'nao-admitida');
    form.reset({ ...MOTIVO_EM_BRANCO, codigo: 'a', descricao: 'ab' });

    expect(form.controls.codigo.hasError('pattern')).toBe(true);
    form.controls.codigo.setValue('A');
    expect(form.controls.codigo.valid).toBe(true);
    expect(form.controls.descricao.hasError('minlength')).toBe(true);
    expect(form.controls.sentido.hasError('required')).toBe(true);
    expect(form.controls.subclassificacao.disabled).toBe(true);
  });

  it('o código aceita só letras maiúsculas, números e sublinhado, iniciando por letra', () => {
    const form = criarFormularioDeMotivo();
    form.controls.codigo.setValue('sem_resultado');
    expect(form.controls.codigo.hasError('pattern')).toBe(true);
    form.controls.codigo.setValue('SEM_RESULTADO_NO_ENEM');
    expect(form.controls.codigo.valid).toBe(true);
  });

  it('o tipo que pede subclassificação a torna obrigatória na criação', () => {
    const form = criarFormularioDeMotivo();
    ajustarAoModo(form, 'criar', 'obrigatoria');

    expect(form.controls.subclassificacao.enabled).toBe(true);
    expect(form.controls.subclassificacao.hasError('required')).toBe(true);
  });

  it('na edição só a descrição muda: código, sentido e subclassificação ficam desabilitados', () => {
    const form = criarFormularioDeMotivo();
    form.reset(valoresDoMotivo(isencao));
    ajustarAoModo(form, 'editar', 'obrigatoria');

    expect(form.controls.codigo.disabled).toBe(true);
    expect(form.controls.sentido.disabled).toBe(true);
    expect(form.controls.subclassificacao.disabled).toBe(true);
    expect(form.controls.descricao.enabled).toBe(true);
    expect(form.getRawValue().codigo).toBe(isencao.codigo);
  });

  it('o comando de criação leva o tipo e troca texto em branco por nulo', () => {
    const comando = comandoDeCriacao('CLASSIFICACAO', {
      ...MOTIVO_EM_BRANCO,
      codigo: 'NOTA_INSUFICIENTE',
      sentido: SentidoDoMotivoCodigo.DESFAVORAVEL,
      descricao: 'Nota abaixo do mínimo.',
    });

    expect(comando).toEqual({
      tipo: 'CLASSIFICACAO',
      codigo: 'NOTA_INSUFICIENTE',
      descricao: 'Nota abaixo do mínimo.',
      subclassificacao: null,
      sentido: SentidoDoMotivoCodigo.DESFAVORAVEL,
    });
  });

  it('o comando de atualização leva só o id e a descrição', () => {
    expect(comandoDeAtualizacao(isencao.id, valoresDoMotivo(isencao))).toEqual({
      id: isencao.id,
      descricao: isencao.descricao,
    });
  });

  it('mapeia os campos que o servidor recusa para os controles do formulário', () => {
    expect(controleDoCampoDoServidor('Codigo')).toBe('codigo');
    expect(controleDoCampoDoServidor('Subclassificacao')).toBe('subclassificacao');
    expect(controleDoCampoDoServidor('Outro')).toBeNull();
  });

  it('a regra facultativa habilita o campo sem torná-lo obrigatório', () => {
    const form = criarFormularioDeMotivo();
    ajustarAoModo(form, 'criar', 'facultativa');

    expect(form.controls.subclassificacao.enabled).toBe(true);
    expect(form.controls.subclassificacao.valid).toBe(true);
  });

  it('só a isenção exige a subclassificação, e só a análise desfavorável a admite sem exigir', () => {
    const desfavoravel = SentidoDoMotivoCodigo.DESFAVORAVEL;
    const exigem = Object.values(TipoMotivoDeDecisaoCodigo).filter(
      (tipo) => regraDaSubclassificacao(tipo, desfavoravel) === 'obrigatoria',
    );
    const admitem = Object.values(TipoMotivoDeDecisaoCodigo).filter(
      (tipo) => regraDaSubclassificacao(tipo, desfavoravel) === 'facultativa',
    );

    expect(exigem).toEqual([TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA]);
    expect(admitem).toEqual([TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL]);
    expect(
      regraDaSubclassificacao(
        TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL,
        SentidoDoMotivoCodigo.FAVORAVEL,
      ),
    ).toBe('nao-admitida');
  });

  it('o comando não leva a subclassificação que o tipo e o sentido não admitem', () => {
    const valores = {
      ...MOTIVO_EM_BRANCO,
      codigo: 'DOCUMENTO_ACEITO',
      sentido: SentidoDoMotivoCodigo.FAVORAVEL,
      subclassificacao: 'SEM_ENVIO',
      descricao: 'Documento aceito.',
    };

    expect(comandoDeCriacao('ANALISE_DOCUMENTAL', valores)?.subclassificacao).toBeNull();
  });
});
