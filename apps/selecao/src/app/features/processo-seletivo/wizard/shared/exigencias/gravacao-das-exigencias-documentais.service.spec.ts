import { HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk, ProblemI18nService } from '@uniplus/shared-core/http';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { ProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { detalhe } from '../../../processo-seletivo.retomada.testing';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { rascunhoInicial } from '../../rascunho-inicial';
import { CadastroInicial } from '../cadastro-inicial.service';
import {
  recusaComReferencia,
  REFERENCIA_DA_RECUSA_DE_TESTE,
} from '../gravacao/recusa-do-servidor.testing';
import { GravacaoDosCamposPressupostos } from '../campos-pressupostos.service';
import { exigencia, rascunho } from './exigencias.testing';
import { GravacaoDasExigenciasDocumentais } from './gravacao-das-exigencias-documentais.service';

const headers = new HttpHeaders();
const problema = { type: '', title: '', status: 500, code: '', traceId: '' };
const obter = vi.fn();
const garantirCampos = vi.fn();
const definirDocumentosExigidos = vi.fn();
const aguardando = signal(false);
const DOCUMENTOS_PADRAO = rascunho(exigencia({ faseCodigo: 'HABILITACAO' }));
let documentos = DOCUMENTOS_PADRAO;
const FASE_ID = '01960000-0000-7000-0000-0000000000f2';

function processoComFormularioNaFase(formularios: readonly string[]): ProcessoSeletivoDto {
  return detalhe({
    cronogramaFases: [{ id: FASE_ID, codigo: 'HABILITACAO' }],
    formularios: formularios.map((codigo) => ({ codigo, faseId: FASE_ID })),
  } as unknown as Partial<ProcessoSeletivoDto>);
}

beforeEach(() => {
  documentos = DOCUMENTOS_PADRAO;
  aguardando.set(false);
  obter.mockReset();
  garantirCampos.mockReset();
  definirDocumentosExigidos.mockReset();
  TestBed.configureTestingModule({
    providers: [
      GravacaoDasExigenciasDocumentais,
      {
        provide: ProcessoSeletivoStore,
        useValue: {
          geracao: () => 1,
          draft: () => ({ ...rascunhoInicial(), documentos }),
          modalidadesDoProcesso: () => [],
          documentosExigidosAguardandoFormulario: aguardando,
        },
      },
      { provide: ProcessosSeletivosApi, useValue: { obter } },
      { provide: CadastroInicial, useValue: { definirDocumentosExigidos } },
      {
        provide: GravacaoDosCamposPressupostos,
        useValue: { garantirCampos, coletaTudo: () => false },
      },
      { provide: ProblemI18nService, useValue: { resolve: () => ({ title: 'Falha' }) } },
    ],
  });
});

describe('gravação das exigências documentais', () => {
  it('orienta nova tentativa quando a releitura das fases falha', async () => {
    obter.mockReturnValue(of(apiFailure(problema, 500, headers)));
    const resultado = await TestBed.inject(GravacaoDasExigenciasDocumentais).gravar(
      'processo',
      'Gravado.',
      'Cronograma',
    );
    expect(resultado.valid).toBe(false);
    expect(resultado.messages).toEqual(['Gravado. Falha']);
    expect(garantirCampos).not.toHaveBeenCalled();
  });

  it('pede fase de inscrição quando um dado necessário não é coletado', async () => {
    obter.mockReturnValue(of(apiOk(processoComFormularioNaFase([]), 200, headers)));
    garantirCampos.mockResolvedValue({ tipo: 'semFaseDeInscricao' });
    const resultado = await TestBed.inject(GravacaoDasExigenciasDocumentais).gravar(
      'processo',
      'Gravado.',
      'Cronograma',
    );
    expect(resultado.valid).toBe(false);
    expect(resultado.messages).toEqual([
      'Gravado. Uma exigência documental depende de um dado que o formulário de inscrição precisa coletar, e o cronograma não tem fase em que a inscrição é respondida. Acrescente a fase de inscrição.',
    ]);
    expect(resultado.referenciaAoSuporte).toBeUndefined();
    expect(definirDocumentosExigidos).not.toHaveBeenCalled();
  });

  it('recusa a gravação e não envia nada quando um documento não tem fase no processo', async () => {
    obter.mockReturnValue(of(apiOk(detalhe(), 200, headers)));
    const resultado = await TestBed.inject(GravacaoDasExigenciasDocumentais).gravar(
      'processo',
      'Gravado.',
      'Cronograma',
    );
    expect(resultado.valid).toBe(false);
    expect(resultado.messages).toEqual(['Gravado. Escolha a fase em que o documento é exigido.']);
    expect(garantirCampos).not.toHaveBeenCalled();
    expect(definirDocumentosExigidos).not.toHaveBeenCalled();
  });

  it('recusa no campo as datas de referência sem tipo, juntas, e não envia nada', async () => {
    const semTipo = { tipo: null, data: null, faseCodigo: null, faseIdLido: null };
    documentos = rascunho(
      exigencia({
        faseCodigo: 'HABILITACAO',
        prazoDeEmissao: {
          escolha: 'COM_PRAZO',
          valor: 3,
          unidade: 'DIAS',
          referencia: semTipo,
          efeitoForaDoPrazo: null,
        },
        validade: {
          escolha: 'EXIGE_DOCUMENTO_VALIDO',
          referencia: semTipo,
          efeitoDoVencimento: null,
        },
      }),
    );
    obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['F']), 200, headers)));
    const resultado = await TestBed.inject(GravacaoDasExigenciasDocumentais).gravar(
      'processo',
      'Gravado.',
      'Cronograma',
    );
    expect(resultado.valid).toBe(false);
    expect(resultado.messages).toEqual(['Gravado. Escolha a data de referência.']);
    expect(resultado.recusas?.map((recusa) => recusa.campo)).toEqual([
      'documento.requisitos.prazoDeEmissao.referencia.tipo',
      'documento.requisitos.validade.referencia.tipo',
    ]);
    expect(garantirCampos).not.toHaveBeenCalled();
    expect(definirDocumentosExigidos).not.toHaveBeenCalled();
  });

  describe('formulário que o documento exige', () => {
    const gravar = () =>
      TestBed.inject(GravacaoDasExigenciasDocumentais).gravar('processo', 'Gravado.', 'Cronograma');

    beforeEach(() => {
      garantirCampos.mockResolvedValue({ tipo: 'ok' });
      definirDocumentosExigidos.mockResolvedValue({ ok: true });
    });

    it('não envia os documentos quando a fase não tem formulário no servidor, e deixa o aviso ligado', async () => {
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase([]), 200, headers)));
      const resultado = await gravar();
      expect(resultado.valid).toBe(true);
      expect(definirDocumentosExigidos).not.toHaveBeenCalled();
      expect(aguardando()).toBe(true);
    });

    it('envia o conjunto quando a fase já tem formulário no servidor, e desliga o aviso', async () => {
      aguardando.set(true);
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      const resultado = await gravar();
      expect(resultado.valid).toBe(true);
      expect(definirDocumentosExigidos).toHaveBeenCalledTimes(1);
      expect(aguardando()).toBe(false);
    });

    it('não envia os documentos quando a fase tem mais de um formulário e o documento não escolheu', async () => {
      obter.mockReturnValue(
        of(apiOk(processoComFormularioNaFase(['HABILITACAO', 'ISENCAO']), 200, headers)),
      );
      const resultado = await gravar();
      expect(resultado.valid).toBe(true);
      expect(definirDocumentosExigidos).not.toHaveBeenCalled();
      expect(aguardando()).toBe(true);
    });

    it('não envia os documentos quando falta o formulário de inscrição que receberia o campo', async () => {
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      garantirCampos.mockResolvedValue({ tipo: 'semFormularioDeInscricao' });
      const resultado = await gravar();
      expect(resultado.valid).toBe(true);
      expect(definirDocumentosExigidos).not.toHaveBeenCalled();
      expect(aguardando()).toBe(true);
    });

    it('diz o que o passo de quem chama já gravou quando o servidor recusa o conjunto', async () => {
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      definirDocumentosExigidos.mockResolvedValue({
        ok: false,
        problem: { code: '', title: 'Recusa', errors: [] },
      });
      const resultado = await gravar();
      expect(resultado.valid).toBe(false);
      expect(resultado.messages).toEqual(['Gravado. Recusa']);
      expect(aguardando()).toBe(false);
    });

    it('mostra o detalhe da recusa quando não há causas', async () => {
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      definirDocumentosExigidos.mockResolvedValue({
        ok: false,
        problem: { status: 422, code: '', title: 'Recusa', detail: 'Confira os documentos.' },
      });
      const resultado = await gravar();
      expect(resultado.messages).toEqual(['Gravado. Confira os documentos.']);
    });

    it('mostra causas de campo e gerais na ordem, sem repetir linhas', async () => {
      documentos = rascunho(exigencia({ tipoDocumentoNome: 'Identidade' }));
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      const campo = {
        field: 'regrasDeComprovacao[0].documento.indeferimento.obrigatorio',
        code: 'CAMPO',
        message: 'Confira a entrega.',
      };
      definirDocumentosExigidos.mockResolvedValue({
        ok: false,
        problem: {
          status: 422,
          code: '',
          errors: [campo, { code: 'GERAL', message: 'Confira os documentos.' }, campo],
        },
      });
      const resultado = await gravar();
      expect(resultado.messages).toEqual([
        'Gravado. Identidade — Entrega: Confira a entrega. (código CAMPO)',
        'Confira os documentos. (código GERAL)',
      ]);
      expect(resultado.recusas).toHaveLength(3);
      expect(resultado.recusas?.[0].campo).toBe('documento.indeferimento.obrigatorio');
    });

    it('associa a recusa à segunda exigência do mesmo tipo', async () => {
      documentos = rascunho(exigencia(), exigencia());
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      definirDocumentosExigidos.mockResolvedValue({
        ok: false,
        problem: {
          code: '',
          errors: [
            {
              field: 'regrasDeComprovacao[1].documento.indeferimento.obrigatorio',
              code: 'erro',
              message: 'Confira',
            },
          ],
        },
      });
      const resultado = await gravar();
      expect(resultado.recusas?.[0].identificadorDaRegra).toBe(
        documentos.regrasDeComprovacao[1].identificadorNoRascunho,
      );
    });

    it('mostra as duas exigências do mesmo tipo com suas posições', async () => {
      documentos = rascunho(
        exigencia({ tipoDocumentoNome: 'Identidade' }),
        exigencia({ tipoDocumentoNome: 'Identidade' }),
      );
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      const errors = [0, 1].map((indice) => ({
        field: `regrasDeComprovacao[${indice}].documento.requisitos.prazoDeEmissao.referencia`,
        code: 'CAMPO',
        message: 'Confira o prazo.',
      }));
      definirDocumentosExigidos.mockResolvedValue({
        ok: false,
        problem: { status: 422, code: '', errors },
      });
      const resultado = await gravar();
      expect(resultado.messages).toEqual([
        'Gravado. Identidade (1º de 2) — HABILITACAO — Prazo de emissão: Confira o prazo. (código CAMPO)',
        'Identidade (2º de 2) — HABILITACAO — Prazo de emissão: Confira o prazo. (código CAMPO)',
      ]);
      expect(resultado.recusas).toHaveLength(2);
    });

    it('apresenta a orientação do código na linha da causa', async () => {
      documentos = rascunho(exigencia({ tipoDocumentoNome: 'Identidade' }));
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      const code = 'uniplus.selecao.documento_exigido.tipo_documento_com_protecao_pendente';
      definirDocumentosExigidos.mockResolvedValue({
        ok: false,
        problem: {
          status: 422,
          code: '',
          errors: [
            {
              field: 'regrasDeComprovacao[0].documento.indeferimento.obrigatorio',
              code,
              message: 'Mensagem da API',
            },
          ],
        },
      });
      const resultado = await gravar();
      expect(resultado.messages).toEqual([
        `Gravado. Identidade — Entrega: Um documento exigido é de um tipo que aguarda a aprovação da proteção de dados e não aceita vínculo novo. Retire o documento da lista, ou espere a proteção de dados aprovar o tipo ou o administrador do catálogo aceitar a recomendação dela. (código ${code})`,
      ]);
    });

    it('apresenta a orientação da raiz sem causas quando o código é conhecido', async () => {
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      const code = 'uniplus.selecao.documento_exigido.tipo_documento_com_protecao_pendente';
      definirDocumentosExigidos.mockResolvedValue({
        ok: false,
        problem: { status: 422, code, title: 'Recusa', detail: 'Detalhe da recusa.' },
      });
      const resultado = await gravar();
      expect(resultado.messages).toEqual([
        'Gravado. Um documento exigido é de um tipo que aguarda a aprovação da proteção de dados e não aceita vínculo novo. Retire o documento da lista, ou espere a proteção de dados aprovar o tipo ou o administrador do catálogo aceitar a recomendação dela.',
      ]);
    });

    it('apresenta o detalhe da raiz sem causas quando o código é desconhecido', async () => {
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      definirDocumentosExigidos.mockResolvedValue({
        ok: false,
        problem: {
          status: 422,
          code: 'DESCONHECIDO',
          title: 'Recusa',
          detail: 'Detalhe da recusa.',
        },
      });
      const resultado = await gravar();
      expect(resultado.messages).toEqual(['Gravado. Detalhe da recusa.']);
    });

    it('não repete mensagens iguais na falha do servidor', async () => {
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      definirDocumentosExigidos.mockResolvedValue({
        ok: false,
        problem: {
          status: 503,
          code: '',
          errors: [
            { code: 'ERRO', message: 'Falha' },
            { code: 'ERRO', message: 'Falha' },
          ],
        },
      });
      const resultado = await gravar();
      expect(resultado.messages).toEqual(['Gravado. Falha']);
    });

    it('preserva a referência da recusa do servidor ao dizer o que já foi gravado', async () => {
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      const recusa = recusaComReferencia(422, 'Recusa').corpo;
      definirDocumentosExigidos.mockResolvedValue({ ok: false, problem: recusa });
      const resultado = await gravar();
      expect(resultado.messages).toEqual(['Gravado. Recusa']);
      expect(resultado.referenciaAoSuporte).toEqual(REFERENCIA_DA_RECUSA_DE_TESTE);
    });

    it('leva a referência da recusa do servidor ao gravar os campos, e pede ao suporte o passo que grava', async () => {
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      garantirCampos.mockResolvedValue({
        tipo: 'recusados',
        motivo: 'Recusa',
        referenciaAoSuporte: REFERENCIA_DA_RECUSA_DE_TESTE,
      });
      const resultado = await gravar();
      expect(resultado.messages).toEqual(['Gravado. Recusa']);
      expect(resultado.referenciaAoSuporte).toEqual(REFERENCIA_DA_RECUSA_DE_TESTE);
      expect(garantirCampos.mock.calls[0][3]).toBe('Cronograma');
    });

    it('a recusa dos campos decidida pela própria tela segue sem referência', async () => {
      obter.mockReturnValue(of(apiOk(processoComFormularioNaFase(['HABILITACAO']), 200, headers)));
      garantirCampos.mockResolvedValue({ tipo: 'recusados', motivo: 'Recusa' });
      const resultado = await gravar();
      expect(resultado.referenciaAoSuporte).toBeUndefined();
    });

    it('leva a referência da falha do servidor ao reler as fases', async () => {
      const recusa = recusaComReferencia(503, 'Indisponível').corpo;
      obter.mockReturnValue(of(apiFailure(recusa, 503, headers)));
      const resultado = await gravar();
      expect(resultado.referenciaAoSuporte).toEqual(REFERENCIA_DA_RECUSA_DE_TESTE);
    });
  });
});
