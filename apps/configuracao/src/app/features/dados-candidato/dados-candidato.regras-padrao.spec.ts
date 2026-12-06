import { By } from '@angular/platform-browser';
import {
  OperadorCodigo,
  type DadoCandidatoDto,
  type DadoCandidatoView,
} from '@uniplus/shared-data/configuracao';
import { afterEach, describe, expect, it, beforeAll } from 'vitest';
import {
  CATALOGO,
  Pagina,
  montarPagina,
  problema,
  sucesso,
  urlDoDado,
  compilarPaginaUmaVez,
} from './dados-candidato.testing';
import {
  comDefinicao,
  comResolucao,
  comValoresDeclarados,
  corRaca,
  emManutencao,
  quilombola,
  variosValores,
  origemCalculada,
  tipoSimOuNao,
} from './dados-candidato.fixtures';
import { valorDeTeste } from '../../shared/contrato/valor-de-teste.testing';

const perfil: DadoCandidatoDto = {
  ...comResolucao(
    comValoresDeclarados(comDefinicao(corRaca, { cardinalidade: variosValores }), [
      { codigo: 'A', descricao: null, ordem: 0, ativo: true, orientacao: null },
    ]),
    { origem: origemCalculada, binding: 'REGRA_DE_CALCULO:PERFIL' },
  ),
  codigo: 'PERFIL',
};
const booleano: DadoCandidatoDto = comValoresDeclarados(
  comDefinicao(perfil, { dominio: tipoSimOuNao }),
  [],
  null,
);
const REGRAS = `${urlDoDado(perfil)}/regras-padrao`;
const completa = { clausula: 1, dado: 'QUILOMBOLA', operador: 'IGUAL', valor: 'true' };
const semValor = { clausula: 1, dado: 'QUILOMBOLA', operador: 'IGUAL', valor: '' };

describe('DadosCandidatoPage — regras padrão do derivado', () => {
  beforeAll(compilarPaginaUmaVez);
  let p: Pagina;
  afterEach(() => {
    p.atenderApoios();
    p.atenderPendencias();
    p.http.verify();
  });

  const abrir = async (
    dado: DadoCandidatoDto = perfil,
    catalogo: readonly DadoCandidatoView[] = [quilombola],
  ): Promise<void> => {
    p = await montarPagina([dado]);
    await p.abrirEdicao(dado, dado, catalogo);
  };
  /** O editor de condições é um componente de apresentação: a tela o conduz pelas suas saídas. */
  const editarCondicoes = async (indice: number, condicoes: readonly unknown[]): Promise<void> => {
    const editores = p.fixture.debugElement.queryAll(By.css('insc-editor-de-condicoes'));
    editores[indice].triggerEventHandler('condicoesChange', condicoes);
    await p.propagar();
  };
  const acao = async (rotulo: string): Promise<void> => {
    await p.acionar(p.botaoPeloTexto(rotulo, p.drawerDoDado()) as HTMLButtonElement);
  };
  const contribuicao = (indice: number): HTMLSelectElement =>
    p.drawerDoDado().querySelectorAll<HTMLSelectElement>('cfg-dado-regras select')[indice];

  it('a regra incompleta é barrada na tela, e a completa vai à API com o predicado aninhado', async () => {
    await abrir();
    await acao('Acrescentar regra');

    await acao('Salvar regras');
    p.http.expectNone(REGRAS);
    expect(p.texto('#cfg-dado-regra-0-erro')).toBe('Declare ao menos uma condição.');

    contribuicao(0).value = 'A';
    contribuicao(0).dispatchEvent(new Event('change'));
    await editarCondicoes(0, [completa]);
    await acao('Salvar regras');

    const put = p.http.expectOne(REGRAS);
    expect(put.request.headers.has('Idempotency-Key')).toBe(true);
    expect(put.request.body).toEqual({
      regras: [
        {
          contribui: 'A',
          quando: [[{ dado: 'QUILOMBOLA', operador: OperadorCodigo.IGUAL, valor: true }]],
        },
      ],
    });
    put.flush(...sucesso());
    await p.recarregarODado(perfil);
  });

  it('a regra sem o valor que acrescenta é barrada no dado categórico', async () => {
    await abrir();
    await acao('Acrescentar regra');
    await editarCondicoes(0, [completa]);

    await acao('Salvar regras');

    p.http.expectNone(REGRAS);
    expect(contribuicao(0).getAttribute('aria-invalid')).toBe('true');
    expect(contribuicao(0).getAttribute('aria-describedby')).toBe('cfg-dado-regra-0-erro');
  });

  it('acrescentar o valor que falta não apaga a regra que está sendo montada', async () => {
    const semValores = comValoresDeclarados(perfil, []);
    await abrir(semValores);
    await acao('Acrescentar regra');
    p.digitar('#cfg-dado-novo-valor [formcontrolname="codigo"]', 'B');
    p.submeter('#cfg-dado-novo-valor');
    await p.propagar();

    p.http.expectOne(`${urlDoDado(perfil)}/valores`).flush(...sucesso());
    await p.recarregarODado(
      comValoresDeclarados(perfil, [
        { codigo: 'B', descricao: null, ordem: 0, ativo: true, orientacao: null },
      ]),
    );

    expect(p.drawerDoDado().querySelectorAll('insc-editor-de-condicoes')).toHaveLength(1);
  });

  it('a regra salva que cita dado desativado não trava o salvamento das demais', async () => {
    const salva: DadoCandidatoDto = {
      ...booleano,
      regrasPadrao: [
        {
          contribui: null,
          quando: [
            [{ dado: 'QUILOMBOLA', operador: valorDeTeste(OperadorCodigo.IGUAL), valor: true }],
          ],
        },
      ],
    };
    await abrir(salva, [{ ...quilombola, ativo: false }]);

    await acao('Salvar regras');

    p.http.expectOne(REGRAS).flush(...sucesso());
    await p.recarregarODado(salva);
    expect(p.erros).not.toHaveBeenCalled();
  });

  it('sem o catálogo de dados, as regras avisam e, na nova tentativa que dá certo, o foco vai ao título das regras', async () => {
    p = await montarPagina([perfil]);
    await p.acionar(p.editar(perfil));
    p.http.expectOne(urlDoDado(perfil)).flush(emManutencao(structuredClone(perfil)));
    p.http
      .expectOne((r) => r.url === CATALOGO)
      .flush(...problema(503, { code: 'uniplus.internal.unexpected' }));
    await p.propagar();

    expect(p.texto()).toContain('Catálogo de dados não carregado');
    await acao('Tentar novamente');
    p.atenderApoios([quilombola]);
    await p.propagar();
    await p.propagar();
    expect(p.texto()).not.toContain('Catálogo de dados não carregado');
    expect(document.activeElement).toBe(p.elemento('#cfg-dado-regras'));
  });

  it('o erro da condição não passa para outra depois que a regra é editada', async () => {
    await abrir(booleano);
    await acao('Acrescentar regra');
    await editarCondicoes(0, [semValor, completa]);
    await acao('Salvar regras');
    const editor = () =>
      p.fixture.debugElement.query(By.css('insc-editor-de-condicoes')).componentInstance;
    expect(Object.keys(editor().erros())).toEqual(['0']);

    await editarCondicoes(0, [completa]);

    expect(Object.keys(editor().erros())).toEqual([]);
  });

  it('a regra salva que contribui um valor já desativado o mantém na lista, marcado', async () => {
    const comDesativado: DadoCandidatoDto = {
      ...comValoresDeclarados(perfil, [
        { codigo: 'A', descricao: null, ordem: 0, ativo: true, orientacao: null },
        { codigo: 'B', descricao: null, ordem: 1, ativo: false, orientacao: null },
      ]),
      regrasPadrao: [
        {
          contribui: 'B',
          quando: [
            [{ dado: 'QUILOMBOLA', operador: valorDeTeste(OperadorCodigo.IGUAL), valor: true }],
          ],
        },
      ],
    };
    await abrir(comDesativado);

    const opcoes = [...contribuicao(0).options].map((o) => o.textContent?.trim());
    expect(opcoes).toEqual(['Selecione…', 'B (desativado)', 'A']);
    expect(contribuicao(0).value).toBe('B');
  });

  describe('a recusa da API ao salvar as regras', () => {
    const salvarComRecusa = async (corpo: object): Promise<void> => {
      await abrir(booleano);
      await acao('Acrescentar regra');
      await editarCondicoes(0, [completa]);
      await acao('Salvar regras');
      p.http
        .expectOne(REGRAS)
        .flush(...problema(422, { code: 'uniplus.validation_failed', ...corpo }));
      await p.propagar();
    };

    it('a recusa de uma regra aparece junto dela e não vira alerta geral', async () => {
      await salvarComRecusa({
        errors: [{ field: 'regras[0].quando[0][0]', code: 'x', message: 'Condição não aceita.' }],
      });

      expect(p.texto('#cfg-dado-regra-0-erro')).toBe('Condição não aceita.');
      expect(p.texto()).not.toContain('Não foi possível salvar');
    });

    it('acrescentar uma regra tira a causa geral da recusa anterior', async () => {
      await salvarComRecusa({
        traceId: 't',
        errors: [{ code: 'bloqueado', message: 'O catálogo está bloqueado.' }],
      });
      expect(p.texto()).toContain('Não foi possível salvar');

      await acao('Acrescentar regra');

      expect(p.texto()).not.toContain('Não foi possível salvar');
    });

    it('a recusa de regra que não está na tela vai ao alerta geral, sem o título', async () => {
      await salvarComRecusa({
        title: 'Título da recusa das regras',
        traceId: 't',
        errors: [{ field: 'regras[9].contribui', code: 'x', message: 'Regra inexistente.' }],
      });

      expect(p.existe('#cfg-dado-regra-0-erro')).toBe(false);
      expect(p.texto()).toContain('Regra inexistente.');
      expect(p.texto()).not.toContain('Título da recusa das regras');
    });

    it.each([
      ['de um campo que não é de regra', { errors: [{ field: 'outro', code: 'x', message: 'x' }] }],
      ['sem lista de erros', {}],
    ])('a recusa %s cai no alerta geral', async (_nome, corpo) => {
      await salvarComRecusa(corpo);

      expect(p.existe('#cfg-dado-regra-0-erro')).toBe(false);
      expect(p.texto()).toContain('Não foi possível salvar');
    });
  });

  it('a condição que cita dado fora do catálogo escolhível é conferida pela API, não pela tela', async () => {
    const citaForaDoCatalogo: DadoCandidatoDto = {
      ...booleano,
      regrasPadrao: [
        {
          contribui: null,
          quando: [
            [{ dado: 'DO_PROCESSO', operador: valorDeTeste(OperadorCodigo.IGUAL), valor: true }],
          ],
        },
      ],
    };
    await abrir(citaForaDoCatalogo, []);

    await acao('Salvar regras');

    p.http.expectOne(REGRAS).flush(...sucesso());
    await p.recarregarODado(citaForaDoCatalogo);
  });

  it('o dado que não é derivado por regra não mostra a seção de regras', async () => {
    await abrir(corRaca, []);

    expect(p.texto()).not.toContain('Regras padrão');
  });

  it('remover a regra tira só a escolhida e o texto da seção diz como o derivado vale', async () => {
    await abrir(booleano);
    expect(p.texto()).toContain('O dado vale "sim" quando alguma regra se cumpre.');
    await acao('Acrescentar regra');
    await acao('Acrescentar regra');
    expect(p.drawerDoDado().querySelectorAll('insc-editor-de-condicoes')).toHaveLength(2);

    await acao('Remover a regra 1');

    expect(p.drawerDoDado().querySelectorAll('insc-editor-de-condicoes')).toHaveLength(1);
  });

  it('a falha do servidor (5xx) ao salvar avisa por toast e a recusa 422 mostra o erro na tela', async () => {
    await abrir(booleano);
    await acao('Acrescentar regra');
    await editarCondicoes(0, [completa]);
    await acao('Salvar regras');

    p.http.expectOne(REGRAS).flush(...problema(500, { code: 'uniplus.internal.unexpected' }));
    await p.propagar();

    expect(p.erros).toHaveBeenCalledTimes(1);
    expect(p.texto()).toContain('Não foi possível salvar');
  });
});
