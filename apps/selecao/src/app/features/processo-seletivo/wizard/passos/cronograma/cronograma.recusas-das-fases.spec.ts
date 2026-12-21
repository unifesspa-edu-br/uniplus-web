import { describe, expect, it } from 'vitest';

import { ID_AVALIACAO, ID_RESULTADO } from './cronograma.testing';

import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import {
  AjudantesDeRecusasDasFases,
  PAGINAS_DE_ERRO,
} from './cronograma-recusas-das-fases.testing';

const FASE_FORA_DO_CATALOGO = '01960000-0000-7000-0000-0000000000aa';
const QUORUM = 'uniplus.selecao.banca.quorum_fora_do_intervalo';
const RECORTE = 'uniplus.selecao.fase_cronograma.categoria_documento_nao_encontrada';
const TIPO_INVALIDO = 'uniplus.selecao.motivo_de_decisao.tipo_invalido';
const PROCEDIMENTO = 'uniplus.selecao.regra_recurso_fase.procedimento_para_decisao_nao_declarada';
const SEM_PRODUTO = 'uniplus.selecao.produto_da_fase.ato_nao_encontrado_no_catalogo';
const GERAL = 'uniplus.selecao.processo_seletivo.cronograma_fases_vazio';

function textoNoResumo(mensagem: string, codigo: string): string {
  return `${mensagem} (código ${codigo}; entenda a recusa em ${PAGINAS_DE_ERRO}${codigo})`;
}

describe('CronogramaPassoComponent: recusas da gravação das fases', () => {
  let comFases: ContextoDoCronograma['comFases'];
  let comEtapasEmFases: ContextoDoCronograma['comEtapasEmFases'];
  let recusarFases: AjudantesDeRecusasDasFases['recusarFases'];
  let bloco: AjudantesDeRecusasDasFases['bloco'];

  usarCronograma((tela) => {
    ({ comFases, comEtapasEmFases } = tela);
    ({ recusarFases, bloco } = new AjudantesDeRecusasDasFases(tela));
  });

  it('leva a recusa da regra da banca ao bloco das bancas, com mensagem, código e página', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);

    await recusarFases([
      {
        field: 'fases[0].bancasRequeridas[0].regraDeDeliberacao.quorum',
        code: QUORUM,
        message: 'O quórum fica entre 1 e o número de integrantes.',
      },
    ]);

    expect(bloco('fase-AVALIACAO-bancas-erro')).toContain('O quórum fica entre 1 e o número');
    expect(bloco('fase-AVALIACAO-bancas-erro')).toContain(QUORUM);
    expect(document.querySelector(`a[href="${PAGINAS_DE_ERRO}${QUORUM}"]`)).not.toBeNull();
  });

  it('mostra a recusa sem tratamento próprio de categoria não encontrada pela mensagem da API', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);

    await recusarFases([
      {
        field: 'fases[0].bancasRequeridas[0]',
        code: RECORTE,
        message: 'A categoria de documento da banca não foi encontrada.',
      },
    ]);

    expect(bloco('fase-AVALIACAO-bancas-erro')).toContain(
      'A categoria de documento da banca não foi encontrada',
    );
  });

  it('põe no topo da fase a recusa que a tela não liga a um controle', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);

    const resultado = await recusarFases([
      { field: 'fases[0].tiposDeDecisao[0]', code: TIPO_INVALIDO, message: 'Tipo desconhecido.' },
    ]);

    expect(bloco('fase-AVALIACAO-recusas')).toContain('Tipo desconhecido.');
    expect(resultado.messages).toEqual([
      textoNoResumo('1. Avaliação: Tipo desconhecido.', TIPO_INVALIDO),
    ]);
  });

  it('mostra no topo da fase as recusas de dois tipos de decisão com o mesmo código', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);

    await recusarFases([
      { field: 'fases[0].tiposDeDecisao[0]', code: TIPO_INVALIDO, message: 'Primeiro tipo.' },
      { field: 'fases[0].tiposDeDecisao[1]', code: TIPO_INVALIDO, message: 'Segundo tipo.' },
    ]);

    expect(bloco('fase-AVALIACAO-recusas')).toContain('Primeiro tipo.');
    expect(bloco('fase-AVALIACAO-recusas')).toContain('Segundo tipo.');
  });

  it('resume a recusa de campo que a fase não conhece, e não a põe no topo da fase', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);

    const resultado = await recusarFases([
      { field: 'fases[0].codigo', code: TIPO_INVALIDO, message: 'Campo sem lugar.' },
      { field: 'fases[0].bancas[x]', code: QUORUM, message: 'Banca sem lugar.' },
    ]);

    expect(bloco('fase-AVALIACAO-recusas')).toBeNull();
    expect(resultado.messages).toEqual([
      textoNoResumo('1. Avaliação: Campo sem lugar.', TIPO_INVALIDO),
      textoNoResumo('1. Avaliação: Banca sem lugar.', QUORUM),
    ]);
  });

  it('põe no bloco da regra de recurso a recusa dela, mesmo sem regra declarada', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);

    await recusarFases([
      { field: 'fases[0].regraRecurso', code: PROCEDIMENTO, message: 'Marque o tipo de novo.' },
    ]);

    expect(bloco('fase-AVALIACAO-recurso-recusa')).toContain('Marque o tipo de novo.');
  });

  it('abre a fase que recebeu a recusa, e só ela', async () => {
    comFases(ID_AVALIACAO, ID_RESULTADO);
    comEtapasEmFases(['AVALIACAO']);

    await recusarFases([{ field: 'fases[1].produtos[0]', code: SEM_PRODUTO, message: 'Sem ato.' }]);

    expect(bloco('fase-RESULTADO_FINAL-produtos-erro')).toContain('Sem ato.');
    expect(bloco('fase-AVALIACAO-produtos-erro')).toBeNull();
  });

  it('resume, com mensagem, código e página, a recusa de fase que o envio não tinha', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);

    const resultado = await recusarFases([
      { field: 'fases[5].produtos[0]', code: SEM_PRODUTO, message: 'Sem ato.' },
    ]);

    expect(resultado.messages).toEqual([
      `Sem ato. (código ${SEM_PRODUTO}; entenda a recusa em ${PAGINAS_DE_ERRO}${SEM_PRODUTO})`,
    ]);
  });

  it('resume as causas que encontraram seus campos na ordem recebida', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);

    const resultado = await recusarFases([
      { field: 'fases[0].produtos[0]', code: SEM_PRODUTO, message: 'Sem ato.' },
      { field: 'fases[0].inicio', code: 'uniplus.x', message: 'Início inválido.' },
    ]);

    expect(bloco('fase-AVALIACAO-produtos-erro')).toContain('Sem ato.');
    expect(resultado.messages).toEqual([
      textoNoResumo('1. Avaliação — Publicação 1: Sem ato.', SEM_PRODUTO),
      textoNoResumo('1. Avaliação — Início: Início inválido.', 'uniplus.x'),
    ]);
  });

  it('leva ao suporte o código e o identificador do pedido que a API recusou', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);

    const resultado = await recusarFases([
      { code: GERAL, message: 'O processo deve ter ao menos uma fase no cronograma.' },
    ]);

    expect(resultado.referenciaAoSuporte).toEqual({
      origem: 'servidor',
      codigoDoErro: 'uniplus.validacao',
      identificadorDoPedido: '00000000000000000000000000000009',
    });
  });

  it('resume a causa geral sem tratamento próprio com mensagem, código e página', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);

    const resultado = await recusarFases([
      { code: GERAL, message: 'O processo deve ter ao menos uma fase no cronograma.' },
    ]);

    expect(resultado.messages).toEqual([
      textoNoResumo('O processo deve ter ao menos uma fase no cronograma.', GERAL),
    ]);
  });

  it('resume as recusas de campo, de fase ausente e a causa geral na ordem recebida', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);

    const resultado = await recusarFases([
      { field: 'fases[0].produtos[0]', code: SEM_PRODUTO, message: 'Sem ato.' },
      { field: 'fases[5].produtos[0]', code: SEM_PRODUTO, message: 'Fase que o envio não tinha.' },
      { code: GERAL, message: 'O processo deve ter ao menos uma fase no cronograma.' },
    ]);

    expect(bloco('fase-AVALIACAO-produtos-erro')).toContain('Sem ato.');
    expect(resultado.messages).toEqual([
      textoNoResumo('1. Avaliação — Publicação 1: Sem ato.', SEM_PRODUTO),
      textoNoResumo('Fase que o envio não tinha.', SEM_PRODUTO),
      textoNoResumo('O processo deve ter ao menos uma fase no cronograma.', GERAL),
    ]);
  });

  it('mostra no campo o início recusado quando o período da fase não é obrigatório', async () => {
    comFases(ID_RESULTADO);
    comEtapasEmFases(['RESULTADO_FINAL']);

    const resultado = await recusarFases([
      { field: 'fases[0].inicio', code: 'uniplus.x', message: 'Início inválido.' },
    ]);

    expect(bloco('cr-inicio-erro-0')).toContain('Início inválido.');
    expect(resultado.messages).toEqual([
      textoNoResumo('1. Resultado final — Início: Início inválido.', 'uniplus.x'),
    ]);
  });

  it('mostra no campo o fim recusado, mesmo quando o período da fase não é obrigatório', async () => {
    comFases(ID_RESULTADO);
    comEtapasEmFases(['RESULTADO_FINAL']);

    const resultado = await recusarFases([
      { field: 'fases[0].fim', code: 'uniplus.y', message: 'Fim inválido.' },
    ]);

    expect(bloco('cr-fim-erro-0')).toContain('Fim inválido.');
    expect(resultado.messages).toEqual([
      textoNoResumo('1. Resultado final — Fim: Fim inválido.', 'uniplus.y'),
    ]);
  });

  it('resume a unidade recusada quando a tela não mostra o que a fase exige', async () => {
    comFases(FASE_FORA_DO_CATALOGO);

    const resultado = await recusarFases([
      { field: 'fases[0].unidadeResponsavelId', code: 'uniplus.x', message: 'Unidade inválida.' },
    ]);

    expect(bloco('cr-unidade-erro-0')).toBeNull();
    expect(resultado.messages).toEqual([
      textoNoResumo('1. — Unidade responsável: Unidade inválida.', 'uniplus.x'),
    ]);
  });

  it('continua mostrando no campo o início recusado quando o período é obrigatório', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);

    const resultado = await recusarFases([
      { field: 'fases[0].inicio', code: 'uniplus.x', message: 'Início inválido.' },
    ]);

    expect(bloco('cr-inicio-erro-0')).toContain('Início inválido.');
    expect(resultado.messages).toEqual([
      textoNoResumo('1. Avaliação — Início: Início inválido.', 'uniplus.x'),
    ]);
  });
});
