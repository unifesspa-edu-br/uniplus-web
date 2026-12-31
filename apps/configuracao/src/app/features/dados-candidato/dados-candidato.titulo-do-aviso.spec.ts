import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { seletorDoCampo } from './seletor-do-campo.testing';
import { ConducaoDaDefinicao } from './dados-candidato.definicao.testing';
import { ConducaoDoDescritivo } from './dados-candidato.edicao.testing';
import { corRaca } from './dados-candidato.fixtures';
import {
  LISTA,
  Pagina,
  compilarPaginaUmaVez,
  montarPagina,
  problema,
} from './dados-candidato.testing';

const DERIVADO: Record<string, string> = {
  nome: 'Perfil socioeconômico',
  descricao: 'Perfil que define a reserva de vagas.',
  codigo: 'PERFIL',
  dominio: 'SIM_OU_NAO',
  pontoResolucao: 'INSCRICAO',
  classificacaoProtecao: 'PESSOAL',
  finalidadeTratamento: 'Classificar a reserva de vagas.',
  hipoteseLegal: 'EXECUCAO_POLITICAS_PUBLICAS',
};
const SEM_RESPOSTA = 'Sem resposta do servidor';
/** A causa de um campo que a tela não marca: é o que o aviso da definição mostra. */
const SEM_LUGAR = [{ field: 'campoDesconhecido', code: 'x', message: 'A tela não mostra.' }];

describe('DadosCandidatoPage — título do aviso de um envio', () => {
  beforeAll(compilarPaginaUmaVez);
  let p: Pagina;
  afterEach(() => {
    p.atenderApoios();
    p.atenderPendencias();
    p.http.verify();
  });
  const definicao = new ConducaoDaDefinicao(() => p);
  const descritivo = new ConducaoDoDescritivo(() => p);

  async function enviarDerivado() {
    p = await montarPagina([]);
    await p.abrirCriacao();
    await p.acionar(p.elemento('input[type="radio"][value="DERIVADO"]'));
    p.atenderApoios();
    await p.propagar();
    for (const [nome, valor] of Object.entries(DERIVADO)) p.digitar(seletorDoCampo(nome), valor);
    await p.propagar();
    p.submeter('#cfg-dado-criacao');
    await p.propagar();
    return p.http.expectOne(`${LISTA}/derivados`);
  }

  async function salvarDescricao() {
    p = await montarPagina([corRaca]);
    await p.abrirEdicao(corRaca);
    await descritivo.salvarDescritivo();
    return descritivo.putDoDado();
  }

  async function salvarDefinicao() {
    p = await montarPagina([corRaca]);
    await p.abrirEdicao(corRaca);
    await definicao.enviar();
    return definicao.definir(corRaca);
  }

  const envios = [
    ['criação', enviarDerivado, 'Não foi possível criar o dado', []],
    ['edição', salvarDescricao, 'Não foi possível salvar', []],
    ['definição', salvarDefinicao, 'A definição não foi salva', SEM_LUGAR],
  ] as const;

  const titulos = () =>
    [...p.raiz().querySelectorAll('.alert--danger .alert__title')].map((t) =>
      t.textContent?.trim(),
    );

  it.each(envios)('%s sem resposta não afirma a falha', async (_envio, enviar) => {
    (await enviar()).error(new ProgressEvent('error'));
    await p.propagar();

    expect(titulos()).toEqual([SEM_RESPOSTA]);
  });

  it.each(envios)('%s recusada mantém o título da tela', async (_envio, enviar, titulo, errors) => {
    const corpo = { code: 'uniplus.recusada', title: 'Recusado', errors };
    (await enviar()).flush(...problema(422, corpo));
    await p.propagar();

    expect(titulos()).toEqual([titulo]);
  });
});
