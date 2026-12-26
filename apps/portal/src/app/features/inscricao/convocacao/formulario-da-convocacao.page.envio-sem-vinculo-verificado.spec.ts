import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SituacaoDoVinculoAtivoCodigo as Situacao } from '@uniplus/shared-data/selecao';

import { consultaDeVinculo, recusaDaApi } from './convocacao.testing';
import {
  PaginaDaConvocacao,
  abertoComFamilia,
  semEspacos,
} from './formulario-da-convocacao.page.testing';

const PENDENTE =
  'Ainda não conseguimos verificar se você tem vínculo ativo de graduação na Unifesspa. Você pode continuar preenchendo. Se algum documento obrigatório depender dessa resposta, o envio só será aceito depois da verificação: use «Verificar de novo».';
const BOTAO = 'Verificar de novo';
const TITULO = 'Vínculo de graduação ainda não verificado';
const DETALHE =
  'Ainda não conseguimos verificar se você tem vínculo ativo de graduação na Unifesspa. Use «Verificar de novo» e envie depois da verificação.';
const CODIGO = 'uniplus.selecao.preenchimento_da_convocacao.vinculo_nao_verificado';
const DO_VINCULO = { code: CODIGO, message: DETALHE };
const DA_ESCOLA = {
  field: 'ESCOLA',
  code: 'uniplus.selecao.resposta_de_teste',
  message: 'Informe o nome completo da escola.',
};
const ESCOLA_NO_RESUMO = `Escola do ensino médio: ${DA_ESCOLA.message}`;
const COM_AS_DUAS = 'O formulário não foi enviado';

describe('o envio recusado porque o vínculo de graduação não foi verificado', () => {
  let pagina: PaginaDaConvocacao;

  beforeEach(() => {
    pagina = new PaginaDaConvocacao();
    const consulta = consultaDeVinculo(Situacao.PENDENTE);
    pagina.abrir(abertoComFamilia(1, { consultaDeVinculo: consulta }));
    pagina.responder(pagina.cenario.pedidoDeVerificar(), consulta);
  });
  afterEach(() => pagina.encerrar());

  const resultado = (): HTMLElement | null => pagina.resultado('Resultado do envio');
  const resumo = (): readonly string[] =>
    [...(resultado()?.querySelectorAll('ptl-pendencias-da-inscricao li') ?? [])].map(semEspacos);

  it.each([
    [
      'só a do vínculo, no topo',
      recusaDaApi(422, TITULO, { code: CODIGO, detail: DETALHE }),
      TITULO,
      [],
    ],
    [
      'a de uma pergunta no topo e a do vínculo por último entre as recusas',
      recusaDaApi(422, 'Resposta recusada', {
        code: DA_ESCOLA.code,
        detail: DA_ESCOLA.message,
        errors: [DA_ESCOLA, DO_VINCULO],
      }),
      COM_AS_DUAS,
      [ESCOLA_NO_RESUMO],
    ],
  ])('%s: mostra o que a API recusou e deixa verificar de novo', (_, recusa, titulo, outras) => {
    pagina.responder(pagina.enviar(), ...recusa);

    expect(semEspacos(pagina.alerta(titulo))).toContain(DETALHE);
    expect(resultado()?.contains(pagina.alerta(titulo) ?? null)).toBe(true);
    expect(resumo()).toEqual(outras);
    expect(semEspacos(pagina.avisoDoVinculo()?.querySelector('p'))).toBe(PENDENTE);
    expect(pagina.botao(BOTAO)?.getAttribute('aria-disabled')).toBeNull();

    pagina.clicar(BOTAO);
    pagina.responder(pagina.cenario.pedidoDeVerificar(), consultaDeVinculo(Situacao.PENDENTE));
  });
});
