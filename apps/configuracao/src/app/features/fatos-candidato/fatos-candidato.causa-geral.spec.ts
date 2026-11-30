import { seletorDoCampo } from './seletor-do-campo.testing';
import {
  CAUSAS_SEM_LUGAR_NA_TELA,
  MENSAGENS_DO_CAMPO,
  TEXTO_DAS_CAUSAS_SEM_LUGAR,
  duasCausasDoCampo,
  mensagensDoControle,
  recusaComCausas,
} from '../../shared/formulario/recusas.testing';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  LISTA,
  Pagina,
  compilarPaginaUmaVez,
  montarPagina,
  problema,
} from './fatos-candidato.testing';

const CAUSA_GERAL = {
  code: 'uniplus.configuracao.fato_candidato.ciclo_entre_derivados',
  message: 'As regras fecham ciclo entre derivados.',
};
const CODIGO_JA_EXISTE = 'uniplus.configuracao.fato_candidato.codigo_ja_existe';
/** O código repetido que traz também uma causa geral: as causas decidem, e o código não marca. */
const CODIGO_REPETIDO_COM_CAUSA_GERAL = {
  code: CODIGO_JA_EXISTE,
  title: 'O código já existe.',
  traceId: 'trace-409',
  errors: [CAUSA_GERAL],
};
const CRIACAO = '#cfg-fato-criacao';
const campo = (nome: string): string => seletorDoCampo(nome);

const PREENCHIMENTO_DO_DERIVADO: Record<string, string> = {
  nome: 'Perfil socioeconômico',
  descricao: 'Perfil que define a reserva de vagas.',
  codigo: 'PERFIL',
  dominio: 'SIM_OU_NAO',
  pontoResolucao: 'INSCRICAO',
  classificacaoProtecao: 'PESSOAL',
  finalidadeTratamento: 'Classificar a reserva de vagas.',
  hipoteseLegal: 'EXECUCAO_POLITICAS_PUBLICAS',
};

const CONFLITO_COM_CAUSAS = recusaComCausas('Nome');

describe('FatosCandidatoPage — causa geral sem tratamento próprio na recusa da criação', () => {
  beforeAll(compilarPaginaUmaVez);
  let p: Pagina;
  afterEach(() => {
    p.atenderApoios();
    p.atenderPendencias();
    p.http.verify();
  });

  const enviarDerivado = async () => {
    p = await montarPagina([]);
    await p.abrirCriacao();
    await p.acionar(p.elemento('input[type="radio"][value="DERIVADO"]'));
    p.atenderApoios();
    await p.propagar();
    for (const [nome, valor] of Object.entries(PREENCHIMENTO_DO_DERIVADO)) {
      p.digitar(campo(nome), valor);
    }
    await p.propagar();
    p.submeter(CRIACAO);
    await p.propagar();
    return p.http.expectOne(`${LISTA}/derivados`);
  };

  it('o código repetido com causa geral mostra só a causa, sem marcar o código nem dar o título', async () => {
    const pedido = await enviarDerivado();

    pedido.flush(...problema(409, CODIGO_REPETIDO_COM_CAUSA_GERAL));
    await p.propagar();

    expect(p.elemento(campo('codigo')).getAttribute('aria-invalid')).toBeNull();
    expect(p.edicao.erro()).toBe('As regras fecham ciclo entre derivados.');
    expect(p.erros).not.toHaveBeenCalled();
  });

  it('a recusa só de causa geral mostra a causa no lugar do título, sem marcar campo', async () => {
    const pedido = await enviarDerivado();

    pedido.flush(
      ...problema(422, {
        code: 'uniplus.validation_failed',
        title: 'Requisição inválida',
        errors: [CAUSA_GERAL],
      }),
    );
    await p.propagar();

    expect(p.texto()).toContain('As regras fecham ciclo entre derivados.');
    expect(p.raiz().querySelector('.field.is-error')).toBeNull();
  });

  it('a falha 5xx com causa geral mostra o texto geral, sem a causa, e avisa por toast', async () => {
    const pedido = await enviarDerivado();

    pedido.flush(...problema(500, { code: 'uniplus.internal.unexpected', errors: [CAUSA_GERAL] }));
    await p.propagar();

    expect(p.texto()).not.toContain('As regras fecham ciclo entre derivados.');
    expect(p.edicao.erro()).toBe('Falha');
    expect(p.erros).toHaveBeenCalledTimes(1);
  });

  it('marca todas as recusas do campo e mostra no alerta as que a tela não tem onde marcar', async () => {
    const pedido = await enviarDerivado();
    const errors = [...duasCausasDoCampo('Nome'), ...CAUSAS_SEM_LUGAR_NA_TELA];

    pedido.flush(...problema(422, { code: 'uniplus.validation_failed', errors }));
    await p.propagar();

    const doNome = p.elemento(campo('nome')).closest('.field')?.querySelector('.field__error');
    for (const mensagem of MENSAGENS_DO_CAMPO) expect(doNome?.textContent).toContain(mensagem);
    for (const causa of CAUSAS_SEM_LUGAR_NA_TELA) expect(p.texto()).toContain(causa.message);
  });

  it('o 409 com causas mostra cada causa no seu lugar, sem o título', async () => {
    const pedido = await enviarDerivado();
    pedido.flush(...problema(409, CONFLITO_COM_CAUSAS));
    await p.propagar();

    expect(mensagensDoControle(p.edicao.form.controls.nome)).toEqual(MENSAGENS_DO_CAMPO);
    expect(p.elemento(campo('nome')).getAttribute('aria-invalid')).toBe('true');
    expect(p.edicao.erro()).toBe(TEXTO_DAS_CAUSAS_SEM_LUGAR);
  });
});
