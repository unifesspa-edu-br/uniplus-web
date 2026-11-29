import { EscopoFatoCodigo } from '@uniplus/shared-data/configuracao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { BlocoSistemaCodigo } from '@uniplus/shared-data/selecao';
import {
  ORIGEM_DECLARADA,
  VALORES_MODALIDADE,
  VALOR_UNICO,
} from '../../shared/valores-do-catalogo.testing';
import { FAIXA_ETARIA, MODALIDADE } from '../../shared/gatilho-de-exigencia.testing';
import { TestBed } from '@angular/core/testing';
import { type ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { conteudoInicial } from '@uniplus/shared-inscricao/formulario';
import { GravacaoDosCamposPressupostos } from '../../shared/campos-pressupostos.service';
import { faseDoServidor } from '../../shared/cronograma-do-servidor.testing';
import {
  campoDoServidor,
  paginaDoServidor,
  formularioDoServidor,
} from '../../shared/formulario-do-servidor.testing';
import { CatalogoDeFatos } from './catalogos/catalogo-de-fatos.service';
import {
  BASE,
  PROCESSO_ID,
  ROTA_PROCESSO,
  ROTA_DOCUMENTOS,
  PROBLEM_JSON,
  ID_AVALIACAO,
  ID_RESULTADO,
  PROCESSO_COM_ETAPA_GRAVADA,
  FORMULARIO_NA_AVALIACAO,
} from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { AjudantesDeExigencias } from './cronograma-exigencias.testing';
import { formularioDoRascunho } from '../formulario/formulario-de-inscricao.testing';

describe('CronogramaPassoComponent: conferência da norma', () => {
  let exigencias: ContextoDoCronograma['exigencias'];
  let conferencia: ContextoDoCronograma['conferencia'];
  let store: ContextoDoCronograma['store'];
  let controller: ContextoDoCronograma['controller'];
  let detectar: ContextoDoCronograma['detectar'];
  let proximoPasso: ContextoDoCronograma['proximoPasso'];
  let comFases: ContextoDoCronograma['comFases'];
  let comExigenciaDeclarada: AjudantesDeExigencias['comExigenciaDeclarada'];

  usarCronograma((tela) => {
    ({ exigencias, conferencia, store, controller, detectar, proximoPasso, comFases } = tela);
    ({ comExigenciaDeclarada } = new AjudantesDeExigencias(tela));
  });

  /**
   * A prontidão do passo espelha a recusa da publicação sobre a norma da exigência. A
   * conferência em si é função pura e tem teste próprio; aqui se prova que o componente de fato
   * ENXERGA as exigências declaradas, para a ligação entre o rascunho e ela não quebrar em
   * silêncio.
   */
  describe('conferência da norma das exigências', () => {
    it('acusa o gatilho que cita dado conhecido só depois da fase da exigência, com o que fazer', () => {
      TestBed.inject(CatalogoDeFatos).fatos.set([
        {
          ...MODALIDADE,
          cardinalidade: VALOR_UNICO,
          fonteValores: VALORES_MODALIDADE,
          codigo: 'MODALIDADE_CONVOCACAO',
          nome: 'Modalidade da convocação',
          binding: 'CLASSIFICACAO:MODALIDADE_CONVOCACAO',
          pontoResolucao: 'RESULTADO_FINAL',
        },
      ]);
      comExigenciaDeclarada(
        [
          {
            referencia: 'Lei 12.711/2012',
            abrangencia: 'FEDERAL',
            situacao: 'RESOLVIDO',
            observacao: '',
          },
        ],
        {
          aplicabilidade: 'CONDICIONAL',
          condicoes: [
            { clausula: 1, fato: 'MODALIDADE_CONVOCACAO', operador: 'IGUAL', valor: '"AC"' },
          ],
        },
      );
      comFases(ID_AVALIACAO, ID_RESULTADO);

      expect(conferencia.problemas()).toContainEqual(
        expect.stringContaining(
          '“Modalidade da convocação” só é conhecido na fase Resultado final, depois da fase em que o documento é exigido. Como resolver: exija o documento na fase Resultado final.',
        ),
      );
    });

    /**
     * A repetição pelo grupo do formulário é conferida antes do envio, como o gatilho: o grupo que
     * saiu do formulário depois de escolhido derrubaria a gravação de todas as regras.
     */
    it('acusa a repetição por grupo que nenhum formulário tem, com o que fazer', () => {
      comExigenciaDeclarada([
        {
          referencia: 'Lei 12.711/2012',
          abrangencia: 'FEDERAL',
          situacao: 'RESOLVIDO',
          observacao: '',
        },
      ]);
      const documentos = store.draft().documentos;
      store.patchSection('documentos', {
        ...documentos,
        regrasDeComprovacao: documentos.regrasDeComprovacao.map((no) => ({
          ...no,
          grupoDoFormularioParaRepeticao: 'FAMILIA',
        })),
      });
      detectar();

      expect(conferencia.problemas()).toContainEqual(
        expect.stringContaining(
          'Nenhum formulário do processo tem mais o grupo “FAMILIA”, pelo qual o documento se repete.',
        ),
      );
    });

    it('diz o que fazer quando o servidor recusa o gatilho pela fase', async () => {
      comExigenciaDeclarada([
        {
          referencia: 'Lei 12.711/2012',
          abrangencia: 'FEDERAL',
          situacao: 'RESOLVIDO',
          observacao: '',
        },
      ]);

      const gravacao = exigencias.gravar(PROCESSO_ID, 'Gravado.', 'Cronograma');
      controller.expectOne(ROTA_PROCESSO).flush({
        ...PROCESSO_COM_ETAPA_GRAVADA,
        cronogramaFases: [{ id: ID_AVALIACAO, codigo: 'AVALIACAO', faseCanonica: {} }],
        formularios: [FORMULARIO_NA_AVALIACAO],
      });
      await proximoPasso();
      controller.expectOne(ROTA_DOCUMENTOS).flush(
        {
          type: 'about:blank',
          title:
            'O fato citado na condição de gatilho só é conhecido numa fase posterior à fase em que o documento é exigido',
          status: 422,
          code: 'uniplus.selecao.documento_exigido.fato_resolvido_em_fase_posterior',
        },
        { status: 422, statusText: 'Unprocessable Content', headers: PROBLEM_JSON },
      );

      expect((await gravacao).messages?.[0]).toContain(
        'Exija o documento numa fase em que o dado já seja conhecido, ou colete o dado num formulário respondido até a fase da exigência.',
      );
    });

    it('não põe na inscrição o fato que outro formulário do rascunho, ainda não gravada, já coleta', async () => {
      TestBed.inject(CatalogoDeFatos).fatos.set([
        {
          ...FAIXA_ETARIA,
          origem: ORIGEM_DECLARADA,
          escopo: codigoComRotulo(EscopoFatoCodigo.CANDIDATO, 'Candidato'),
          codigo: 'RENDA_FAMILIAR',
          nome: 'Renda familiar',
          binding: 'CAMPO_FORMULARIO:RENDA_FAMILIAR',
        },
      ]);
      comExigenciaDeclarada(
        [
          {
            referencia: 'Lei 12.711/2012',
            abrangencia: 'FEDERAL',
            situacao: 'RESOLVIDO',
            observacao: '',
          },
        ],
        {
          aplicabilidade: 'CONDICIONAL',
          condicoes: [
            { clausula: 0, ordem: 0, fato: 'RENDA_FAMILIAR', operador: 'MENOR_QUE', valor: '1500' },
          ],
        },
      );
      const habilitacao = {
        ...conteudoInicial(),
        itens: [{ fatoCodigo: 'RENDA_FAMILIAR', ordem: 0, paginaCodigo: null } as never],
      };
      store.patchObjectSection('formulario', {
        formularios: [
          formularioDoRascunho(habilitacao, { codigo: 'HABILITACAO', faseCodigo: 'HABILITACAO' }),
        ],
      });

      const resultado = await TestBed.inject(GravacaoDosCamposPressupostos).garantirCampos(
        PROCESSO_ID,
        {
          formularios: [],
          cronogramaFases: [],
          regrasDerivacao: [],
        } as unknown as ProcessoSeletivoDto,
        new Set(['RENDA_FAMILIAR']),
        'Cronograma',
      );

      expect(resultado, 'nada a acrescentar: nenhuma gravação').toEqual({ tipo: 'garantidos' });
    });

    /**
     * Processo novo: o formulário de inscrição ainda não existe, e os itens só se gravam nele. O
     * cronograma o cria pelo cabeçalho (a seção dos outros dados, a revisão e aceite e a fase que
     * coleta inscrição), relê para ter a seção dos dados básicos que a API acrescenta, e só então
     * manda os itens — sem os dados básicos. O campo que entrou sozinho fica registrado como tal:
     * é esse registro que autoriza tirá-lo quando o gatilho sair.
     */
    it('cria o formulário de inscrição que falta, relê e grava os campos que as exigências pressupõem', async () => {
      const catalogos = TestBed.inject(CatalogoDeFatos);
      catalogos.fatos.set([
        {
          ...FAIXA_ETARIA,
          origem: ORIGEM_DECLARADA,
          escopo: codigoComRotulo(EscopoFatoCodigo.CANDIDATO, 'Candidato'),
          codigo: 'RENDA_FAMILIAR',
          nome: 'Renda familiar',
          binding: 'CAMPO_INSCRICAO:RENDA_FAMILIAR',
        },
      ]);

      comExigenciaDeclarada(
        [
          {
            referencia: 'Lei 12.711/2012',
            abrangencia: 'FEDERAL',
            situacao: 'RESOLVIDO',
            observacao: '',
          },
        ],
        {
          aplicabilidade: 'CONDICIONAL',
          condicoes: [
            { clausula: 0, ordem: 0, fato: 'RENDA_FAMILIAR', operador: 'MENOR_QUE', valor: '1500' },
          ],
        },
      );

      const FASE = faseDoServidor({
        id: 'F-INSCRICAO',
        codigo: 'INSCRICAO',
        faseCanonica: { coletaInscricao: true },
      });
      const criado = formularioDoServidor({
        faseId: FASE.id,
        paginas: [
          paginaDoServidor('DADOS_BASICOS', 0),
          paginaDoServidor('OUTROS_DADOS_EXIGIDOS', 1),
          paginaDoServidor('REVISAO_E_ACEITE', 2, BlocoSistemaCodigo.REVISAO_E_ACEITE),
        ],
        coleta: { itens: [campoDoServidor('NOME', 0, 'DADOS_BASICOS')], grupos: [] },
      });
      store.patchObjectSection('formulario', {
        formularios: [
          formularioDoRascunho(conteudoInicial(), {
            codigo: 'INSCRICAO',
            faseCodigo: 'INSCRICAO',
            gravado: false,
          }),
        ],
      });
      const ROTA_INSCRICAO = `${BASE}/api/selecao/admin/processos-seletivos/${PROCESSO_ID}/formularios/INSCRICAO`;

      const garantir = TestBed.inject(GravacaoDosCamposPressupostos).garantirCampos(
        PROCESSO_ID,
        {
          formularios: [],
          cronogramaFases: [FASE],
          regrasDerivacao: [],
        } as unknown as ProcessoSeletivoDto,
        new Set(['RENDA_FAMILIAR']),
        'Cronograma',
      );

      const cabecalho = controller.expectOne((r) => r.method === 'PUT' && r.url === ROTA_INSCRICAO);
      expect(cabecalho.request.body).toMatchObject({ faseId: FASE.id });
      expect(cabecalho.request.body.paginas.map((e: { codigo: string }) => e.codigo)).toEqual([
        'OUTROS_DADOS_EXIGIDOS',
        'REVISAO_E_ACEITE',
      ]);
      cabecalho.flush(null, { status: 204, statusText: 'No Content' });
      await proximoPasso();

      controller.expectOne(ROTA_PROCESSO).flush({ formularios: [criado], cronogramaFases: [FASE] });
      await proximoPasso();

      const itens = controller.expectOne(
        (r) => r.method === 'PUT' && r.url === `${ROTA_INSCRICAO}/itens`,
      );
      expect(
        itens.request.body.itens.map((i: { fatoCodigo: string; paginaCodigo: string }) => [
          i.fatoCodigo,
          i.paginaCodigo,
        ]),
      ).toEqual([['RENDA_FAMILIAR', 'OUTROS_DADOS_EXIGIDOS']]);
      expect(itens.request.body.grupos).toEqual([]);
      itens.flush(null, { status: 204, statusText: 'No Content' });
      await proximoPasso();

      const comCampo = {
        ...criado,
        coleta: {
          ...criado.coleta,
          itens: [
            ...criado.coleta.itens,
            campoDoServidor('RENDA_FAMILIAR', 1, 'OUTROS_DADOS_EXIGIDOS'),
          ],
        },
      };
      controller
        .expectOne(ROTA_PROCESSO)
        .flush({ formularios: [comCampo], cronogramaFases: [FASE] });
      await garantir;

      const inscricao = store.draft().formulario.formularios.find((f) => f.codigo === 'INSCRICAO');
      expect(inscricao?.conteudo.itens?.map((c) => c.fatoCodigo)).toEqual([
        'NOME',
        'RENDA_FAMILIAR',
      ]);
      expect(inscricao?.faseCodigo).toBe('INSCRICAO');
      expect(store.camposPostosPelasExigencias().contem('RENDA_FAMILIAR')).toBe(true);
    });
  });
});
