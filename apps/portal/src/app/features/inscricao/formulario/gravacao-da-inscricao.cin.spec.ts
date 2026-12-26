import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { type ApiResult } from '@uniplus/shared-core/http';
import {
  FormatoTextoCodigo,
  OperadorCodigo,
  type InscricaoDto,
  TipoDeCampoCodigo,
  TipoObrigatoriedadeCodigo,
} from '@uniplus/shared-data/selecao';
import {
  FormularioDoCandidatoComponent,
  type SimulacaoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import { AnuncioDaInscricao } from './anuncio-da-inscricao';
import { AvaliacaoDaInscricaoEstado } from './avaliacao-da-inscricao.estado';
import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';
import { EscolhaDoCurso } from './escolha-do-curso';
import { ConferenciaDaGravacao } from './conferencia-da-gravacao';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import type { FormularioParaGravar } from './gravacao-da-inscricao.tipo';
import {
  campoColetado,
  comFormulario,
  DADOS,
  FORMULARIO_DE_INSCRICAO_MOCK,
  item,
} from './inscricao-do-candidato.testing';
import { RECIBO, RESPONDIDA, inscricao, ok } from './inscricao-do-candidato.page.testing';
import { InscricaoDoCandidatoService } from './inscricao-do-candidato.service';
import { LeituraDaInscricao, type MotivoDoRecarregar } from './leitura-da-inscricao';
import { respostasFixasDaConta } from './respostas-da-conta';

const PROCESSO = 'processo-1';
const ETAG_DA_TELA = '"inscricao-1:1"';

function prepararAGravacao() {
  const gravada = signal<InscricaoDto | null>(inscricao({ ...RESPONDIDA, eTag: ETAG_DA_TELA }));
  const processoId = signal<string | null>(PROCESSO);
  const precisaRecarregar = signal(false);
  const motivoDoRecarregar = signal<MotivoDoRecarregar | null>(null);
  const leitura = {
    processoId,
    inscricao: gravada,
    formularios: signal([{ formulario: FORMULARIO_DE_INSCRICAO_MOCK }]),
    precisaRecarregar,
    motivoDoRecarregar,
    adotar: vi.fn((adotada: InscricaoDto) => gravada.set(adotada)),
    adotarRevisao: vi.fn(),
    recarregar: vi.fn(),
  };
  const servico = { salvar: vi.fn(), submeter: vi.fn(), obter: vi.fn() };
  const avaliacao = { situacaoNoPedido: vi.fn(), aplicarDaGravacao: vi.fn() };
  const escolha = {
    respostaDaLista: () => null,
    escolhidas: vi.fn(() => ({ ofertaCursoId: 'oferta-1', ofertaCursoSegundaOpcaoId: null })),
    limparRecusas: vi.fn(),
  };
  const simulacao = vi.fn((): SimulacaoDoFormulario => ({ respostas: { NOME: 'Fernanda' } }));
  const termosAceitosPorFormulario = vi.fn(
    (): ReadonlyMap<string, readonly string[]> => new Map([['INSCRICAO', ['VERACIDADE']]]),
  );
  const concluirTodas = vi.fn(() => 0);
  const formulario: FormularioParaGravar = { simulacao, termosAceitosPorFormulario, concluirTodas };
  TestBed.configureTestingModule({
    providers: [
      ConferenciaDaGravacao,
      GravacaoDaInscricao,
      AnuncioDaInscricao,
      { provide: InscricaoDoCandidatoService, useValue: servico },
      { provide: LeituraDaInscricao, useValue: leitura },
      { provide: EscolhaDoCurso, useValue: escolha },
      { provide: AvaliacaoDaInscricaoEstado, useValue: avaliacao },
      {
        provide: EnvioDeDocumentosDaInscricao,
        useValue: { paraOProcesso: () => ({ ocupado: () => false }) },
      },
    ],
  });
  return {
    leitura,
    servico,
    avaliacao,
    escolha,
    formulario,
    leiturasDoFormulario: { simulacao, termosAceitosPorFormulario, concluirTodas },
    gravada,
    gravacao: TestBed.inject(GravacaoDaInscricao),
    anuncio: TestBed.inject(AnuncioDaInscricao),
  };
}

describe('GravacaoDaInscricao: número da CIN da conta', () => {
  it.each([
    ['CPF válido', '699.598.363-71', '69959836371'],
    ['CPF vazio', '', null],
    ['CPF inválido', '11111111111', null],
  ])('grava com %s sem inventar número nem bloquear o envio', (_caso, cpf, numero) => {
    const c = prepararAGravacao();
    const documento = item('DOCUMENTO_IDENTIFICACAO');
    const cin = item('CIN_NUMERO', FormatoTextoCodigo.CPF);
    const formulario = comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
      paginas: [FORMULARIO_DE_INSCRICAO_MOCK.formulario.paginas[0]],
      termos: [],
      coleta: {
        itens: [
          {
            ...campoColetado(
              'DOCUMENTO_IDENTIFICACAO',
              'Documento',
              TipoDeCampoCodigo.ESCOLHA_UNICA,
            ),
            valoresSelecionaveis: [{ codigo: 'CIN', descricao: 'CIN', ordem: 0 }],
          },
          campoColetado('CIN_NUMERO', 'Número da CIN', TipoDeCampoCodigo.TEXTO, {
            formato: FormatoTextoCodigo.CPF,
            ordem: 1,
          }),
        ],
        grupos: [],
      },
      regras: {
        ...FORMULARIO_DE_INSCRICAO_MOCK.formulario.regras,
        paginas: [
          {
            codigo: DADOS,
            exibicao: null,
            grupos: [],
            itens: [
              documento,
              {
                ...cin,
                regras: {
                  ...cin.regras,
                  exibicao: [
                    [
                      {
                        dado: 'DOCUMENTO_IDENTIFICACAO',
                        operador: OperadorCodigo.IGUAL,
                        valor: 'CIN',
                      },
                    ],
                  ],
                  obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.NUNCA, predicado: null },
                },
              },
            ],
          },
        ],
        termos: [],
      },
    });
    const fixture = TestBed.createComponent(FormularioDoCandidatoComponent);
    fixture.componentRef.setInput('formulario', formulario.formulario);
    fixture.componentRef.setInput('inicial', {
      respostas: { DOCUMENTO_IDENTIFICACAO: 'CIN', CIN_NUMERO: '12345678909' },
    });
    fixture.componentRef.setInput('respostasFixas', respostasFixasDaConta({ cpf }, formulario));
    fixture.detectChanges();
    const tela = fixture.componentInstance;
    c.leiturasDoFormulario.simulacao.mockImplementation(() => tela.simulacao());
    c.leiturasDoFormulario.concluirTodas.mockImplementation(() => tela.conferencia.concluirTodas());
    c.servico.salvar.mockReturnValue(ok(inscricao()));
    c.servico.submeter.mockReturnValue(ok(RECIBO));
    c.servico.obter.mockReturnValue(new Subject<ApiResult<InscricaoDto>>());

    c.gravacao.salvar(c.formulario);
    expect(c.servico.salvar).toHaveBeenCalledOnce();
    expect(c.servico.salvar.mock.calls[0][1].respostas).toEqual(
      expect.objectContaining({ DOCUMENTO_IDENTIFICACAO: 'CIN', CIN_NUMERO: numero }),
    );
    c.gravacao.enviar(c.formulario);
    expect(c.servico.submeter).toHaveBeenCalledOnce();
    expect(c.servico.submeter.mock.calls[0][1].respostas).toEqual(
      expect.objectContaining({ DOCUMENTO_IDENTIFICACAO: 'CIN', CIN_NUMERO: numero }),
    );
  });
});
