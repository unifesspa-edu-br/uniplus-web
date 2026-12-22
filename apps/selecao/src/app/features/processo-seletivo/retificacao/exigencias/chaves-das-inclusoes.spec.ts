import { describe, expect, it } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { comDocumentosExigidos } from '../../wizard/documento/exigencias/exigencias.testing';
import { reservasComAsChavesDe } from '../../wizard/documento/chaves-tomadas';
import {
  exigenciaNova,
  regraDeDocumento,
} from '../../wizard/shared/exigencias/exigencias-documentais';
import { exigenciasNovasNoDocumento } from './exigencias-novas-no-documento';
import { recusasPorExigencia } from './recusas-por-exigencia';
import { ResumoDaPublicacaoComponent } from '../resumo-da-publicacao.component';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';

const base = comDocumentosExigidos({}, [
  { chave: 'fase_a', tipoFaseCodigo: 'INSCRICAO' },
  { chave: 'fase_b', tipoFaseCodigo: 'MATRICULA' },
]);
const processo = {
  cronogramaFases: [],
  etapas: [],
  formularios: [],
} as unknown as ProcessoSeletivoDto;
const dados = {
  base,
  processo,
  tiposDeDocumento: [{ id: 'tipo', codigo: 'DOC' }],
  chavesDeVersoesAnteriores: [],
  modalidadesOfertadas: [],
};
const primeira = regraDeDocumento(exigenciaNova('tipo', 'INSCRICAO'));
const segunda = regraDeDocumento(exigenciaNova('tipo', 'MATRICULA'));
const rascunho = { regrasDeComprovacao: [primeira, segunda], emTodasAsFases: [] };

describe('chaves das inclusões', () => {
  it('mantém a chave da segunda inclusão e reserva a primeira após sua retirada', () => {
    const inicial = exigenciasNovasNoDocumento(rascunho, dados);
    const reservas = reservasComAsChavesDe(
      { original: base, criadas: [] },
      { ...base, documentosExigidos: { exigencias: inicial.exigencias } },
    );
    const seguinte = exigenciasNovasNoDocumento(
      { ...rascunho, regrasDeComprovacao: [segunda] },
      { ...dados, anteriores: inicial, reservas },
    );
    expect(seguinte.exigencias[0].chave).toBe(inicial.exigencias[1].chave);
    expect(seguinte.exigencias[0].chave).not.toBe(inicial.exigencias[0].chave);
    const terceira = regraDeDocumento(exigenciaNova('tipo', 'INSCRICAO'));
    const acrescida = exigenciasNovasNoDocumento(
      { ...rascunho, regrasDeComprovacao: [segunda, terceira] },
      { ...dados, anteriores: seguinte, reservas },
    );
    expect(acrescida.exigencias[1].chave).not.toBe(inicial.exigencias[0].chave);
    const recusas = recusasPorExigencia(
      [
        {
          campo: '/documentosExigidos/exigencias/0',
          codigo: 'outro',
          mensagem: '',
          pagina: null,
          ordem: 0,
          identificadores: [],
        },
      ],
      { ...base, documentosExigidos: { exigencias: inicial.exigencias } },
      'Confira',
    );
    expect(recusas[0].chaves).toEqual([inicial.exigencias[0].chave]);
    expect(recusas[0].chaves).not.toContain(seguinte.exigencias[0].chave);
    expect(recusas).toHaveLength(1);
    TestBed.configureTestingModule({
      imports: [ResumoDaPublicacaoComponent],
      providers: [
        {
          provide: PublicacaoDaRetificacao,
          useValue: {
            recusasDasExigencias: signal(recusas),
            documentoDasRecusas: signal(base),
            nomeDoCampo: () => 'Documento fictício',
          },
        },
      ],
    });
    const resumo = TestBed.createComponent(ResumoDaPublicacaoComponent);
    resumo.componentRef.setInput('problema', {
      type: 'about:blank',
      traceId: '',
      title: 'Confira',
      code: 'uniplus.selecao.recusa',
      status: 422,
      errors: [{ field: recusas[0].recusa.campo, code: 'outro', message: '' }],
    });
    resumo.detectChanges();
    expect(resumo.nativeElement.querySelector('#resumo-da-falha').textContent).toContain(
      'Documento fictício',
    );
  });

  it('preserva a chave ao editar e substitui a chave tomada pela nova base', () => {
    const inicial = exigenciasNovasNoDocumento(rascunho, dados);
    const editada = {
      ...primeira,
      documento: primeira.documento && { ...primeira.documento, obrigatorio: false },
    };
    const alterado = { ...rascunho, regrasDeComprovacao: [editada, segunda] };
    const atualizado = exigenciasNovasNoDocumento(alterado, { ...dados, anteriores: inicial });
    expect(atualizado.chavePorIdentificador.get(primeira.identificadorNoRascunho)).toBe(
      inicial.exigencias[0].chave,
    );
    const novaBase = { ...base, documentosExigidos: { exigencias: [inicial.exigencias[0]] } };
    const trocado = exigenciasNovasNoDocumento(alterado, {
      ...dados,
      base: novaBase,
      anteriores: atualizado,
    });
    expect(trocado.chavePorIdentificador.get(primeira.identificadorNoRascunho)).not.toBe(
      inicial.exigencias[0].chave,
    );
    expect(trocado.chavePorIdentificador.get(segunda.identificadorNoRascunho)).toBe(
      inicial.exigencias[1].chave,
    );
  });

  it('associa as chaves na ordem das regras, inclusive dentro de grupo', () => {
    const grupo = {
      ...primeira,
      forma: 'QUANTIDADE_MINIMA_DE_ITENS' as const,
      documento: null,
      quantidadeMinima: 1,
      itens: [segunda, primeira],
    };
    const resultado = exigenciasNovasNoDocumento(
      { ...rascunho, regrasDeComprovacao: [grupo] },
      dados,
    );
    expect(resultado.chavePorIdentificador.get(segunda.identificadorNoRascunho)).toBe(
      resultado.regras[0].itens?.[0].exigenciaChave,
    );
    expect(resultado.chavePorIdentificador.get(primeira.identificadorNoRascunho)).toBe(
      resultado.regras[0].itens?.[1].exigenciaChave,
    );
  });

  it('substitui a chave que passou a pertencer a uma versão anterior', () => {
    const inicial = exigenciasNovasNoDocumento(rascunho, dados);
    const convertido = exigenciasNovasNoDocumento(rascunho, {
      ...dados,
      anteriores: inicial,
      chavesDeVersoesAnteriores: [inicial.exigencias[0].chave],
    });
    expect(convertido.chavePorIdentificador.get(primeira.identificadorNoRascunho)).not.toBe(
      inicial.exigencias[0].chave,
    );
    expect(convertido.chavePorIdentificador.get(segunda.identificadorNoRascunho)).toBe(
      inicial.exigencias[1].chave,
    );
  });

  it('zera reservas e identificadores ao descartar, fechar e abrir', () => {
    TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
    const edicao = TestBed.inject(RetificacaoEmEdicao);
    const versao = baseDaRetificacao();
    edicao.abrir(versao);
    const novas = exigenciasNovasNoDocumento(rascunho, dados);
    edicao.alterarExigencias((atuais) => ({ ...atuais, novas }));
    edicao.reservas.update((atuais) => atuais && { ...atuais, criadas: ['reservada'] });
    edicao.trocarBase(versao);
    expect(edicao.reservas()?.criadas).toEqual(['reservada']);
    edicao.descartar();
    expect(edicao.reservas()?.criadas).toEqual([]);
    expect(edicao.alteracoesDasExigencias().novas.chavePorIdentificador.size).toBe(0);
    edicao.alterarExigencias((atuais) => ({ ...atuais, novas }));
    edicao.fechar();
    expect(edicao.reservas()).toBeNull();
    edicao.abrir(versao);
    expect(edicao.alteracoesDasExigencias().novas.chavePorIdentificador.size).toBe(0);
  });
});

describe('envio entre duas incluídas', () => {
  it('troca o identificador da regra que recebe o arquivo pela chave dela', () => {
    const recebe = regraDeDocumento(exigenciaNova('tipo', 'INSCRICAO'));
    const usa = regraDeDocumento({
      ...exigenciaNova('tipo', 'INSCRICAO'),
      exigenciaDeEnvioChave: recebe.identificadorNoRascunho,
    });

    const { exigencias } = exigenciasNovasNoDocumento(
      { regrasDeComprovacao: [recebe, usa], emTodasAsFases: [] },
      dados,
    );

    expect(exigencias[1].exigenciaDeEnvioChave).toBe(exigencias[0].chave);
    expect(exigencias[0].exigenciaDeEnvioChave).toBeUndefined();
  });
});
