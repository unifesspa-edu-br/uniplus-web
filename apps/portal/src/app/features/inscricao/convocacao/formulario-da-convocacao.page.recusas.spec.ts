import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { campoDe } from '../formulario/inscricao-do-candidato.page.testing';
import { ABERTO, ENCERRADO, comEnvio, recusaDaApi } from './convocacao.testing';
import {
  PaginaDaConvocacao,
  abertoComFamilia,
  semEspacos,
} from './formulario-da-convocacao.page.testing';

const FORA_DO_PRAZO = 'uniplus.selecao.formulario_processo.envio_fora_do_prazo';
const PRAZO_ENCERRADO = {
  code: FORA_DO_PRAZO,
  message: 'O envio deste formulário se encerrou em 04/02/2027 às 18:00.',
};
const NASCIMENTO = { field: 'DATA_NASCIMENTO', code: 'teste.data', message: 'Data no futuro.' };
const ESCOLA = { field: 'ESCOLA', code: 'teste.escola', message: 'Escola não encontrada.' };
const RENDA = { field: 'FAMILIA.dois.RENDA', code: 'teste.renda', message: 'Renda negativa.' };
const DESCONHECIDA = {
  field: 'FAMILIA.nove.RENDA',
  code: 'teste.outra',
  message: 'Pessoa ausente.',
};

describe('as recusas da API ao salvar o rascunho', () => {
  let pagina: PaginaDaConvocacao;

  beforeEach(() => {
    pagina = new PaginaDaConvocacao();
    pagina.abrir();
  });
  afterEach(() => pagina.encerrar());

  function recusar(errors: readonly object[], code = 'teste.recusa'): void {
    pagina.digitar('ESCOLA', 'Escola Nova');
    pagina.responder(pagina.salvar(), ...recusaDaApi(422, 'Resposta recusada', { code, errors }));
  }
  const resumo = (): readonly string[] =>
    [...(pagina.resultado()?.querySelectorAll('ptl-pendencias-da-inscricao li') ?? [])].map(
      semEspacos,
    );
  const erroDe = (dado: string): string => {
    const ids = campoDe(pagina.tela, dado).getAttribute('aria-describedby')?.split(' ') ?? [];
    return ids.map((id) => semEspacos(document.getElementById(id))).join(' ');
  };
  const alerta = (titulo: string): Element | undefined =>
    [...pagina.tela.querySelectorAll('.alert')].find(
      (a) => semEspacos(a.querySelector('.alert__title')) === titulo,
    );

  it('aparecem todas juntas, cada uma na sua pergunta, com o foco no resumo', () => {
    recusar([NASCIMENTO, ESCOLA, RENDA]);

    // Na ordem da tela, em que o grupo da família vem antes da data de nascimento.
    expect(resumo()).toEqual([
      'Renda (Integrante 2): Renda negativa.',
      'Data de nascimento: Data no futuro.',
      'Escola do ensino médio: Escola não encontrada.',
    ]);
    expect(erroDe('DATA_NASCIMENTO')).toContain('Data no futuro.');
    expect(erroDe('ESCOLA')).toContain('Escola não encontrada.');
    expect(erroDe('FAMILIA.dois.RENDA')).toContain('Renda negativa.');
    expect(erroDe('FAMILIA.um.RENDA')).not.toContain('Renda negativa.');
    expect(document.activeElement).toBe(pagina.resultado());
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    expect(alerta('Resposta recusada')).toBeUndefined();
  });

  it('o resumo leva à pergunta recusada', () => {
    recusar([NASCIMENTO, ESCOLA]);
    pagina.clicar('Escola do ensino médio: Escola não encontrada.');

    expect(document.activeElement).toBe(campoDe(pagina.tela, 'ESCOLA'));
  });

  it('mudar a resposta desfaz só a recusa dela, sem tirar o foco do campo', () => {
    recusar([NASCIMENTO, ESCOLA]);
    campoDe(pagina.tela, 'ESCOLA').focus();
    pagina.digitar('ESCOLA', 'Escola Certa');

    expect(resumo()).toEqual(['Data de nascimento: Data no futuro.']);
    expect(erroDe('ESCOLA')).not.toContain('Escola não encontrada.');
    expect(document.activeElement).toBe(campoDe(pagina.tela, 'ESCOLA'));
  });

  it('a mesma recusa, recebida de novo, volta à pergunta', () => {
    recusar([ESCOLA]);
    recusar([ESCOLA]);

    expect(resumo()).toEqual(['Escola do ensino médio: Escola não encontrada.']);
    expect(erroDe('ESCOLA')).toContain('Escola não encontrada.');
    expect(document.activeElement).toBe(pagina.resultado());
  });

  it('a recusa que não aponta uma pergunta da tela aparece só no resumo', () => {
    recusar([DESCONHECIDA]);

    expect(resumo()).toEqual(['Resposta recusada: Pessoa ausente.']);
  });

  it('com o prazo encerrado no meio, relê, mostra encerrado e mantém o que foi digitado', () => {
    recusar([PRAZO_ENCERRADO, NASCIMENTO], FORA_DO_PRAZO);
    pagina.responder(
      pagina.cenario.pedidoDoFormulario(),
      abertoComFamilia(1, { resumo: ENCERRADO }),
    );

    expect(semEspacos(alerta('O rascunho não foi salvo'))).toContain(PRAZO_ENCERRADO.message);
    expect(resumo()).toEqual(['Data de nascimento: Data no futuro.']);
    expect(semEspacos(alerta('O prazo terminou e o formulário não foi enviado'))).toContain(
      'O que você digitou continua na tela para consulta, mas não pode mais ser salvo.',
    );
    expect(pagina.anuncios()).toContain('O prazo terminou e o formulário não foi enviado.');
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    expect(pagina.botao('Salvar rascunho')).toBeUndefined();
  });

  it('com uma só causa geral, mostra o título da API', () => {
    pagina.responder(
      pagina.salvar(),
      ...recusaDaApi(422, 'O formulário já foi enviado', {
        code: 'uniplus.selecao.preenchimento_da_convocacao.rascunho_so_antes_do_envio',
      }),
    );
    pagina.responder(
      pagina.cenario.pedidoDoFormulario(),
      abertoComFamilia(2, { resumo: comEnvio(ABERTO) }),
    );

    expect(alerta('O formulário já foi enviado')).toBeDefined();
    expect(alerta('Formulário enviado')).toBeDefined();
    expect(pagina.botao('Salvar rascunho')).toBeUndefined();
  });

  it('a situação relida não troca a versão: o que mudou no servidor ainda pede conferência', () => {
    recusar([PRAZO_ENCERRADO, NASCIMENTO], FORA_DO_PRAZO);
    pagina.responder(pagina.cenario.pedidoDoFormulario(), abertoComFamilia(8));

    const pedido = pagina.salvar();
    expect(pedido.request.headers.get('If-Match')).toBe('"revisao-1"');
    pagina.responder(pedido, abertoComFamilia(9));
  });

  it('se a releitura do prazo falha, a recusa continua na tela', () => {
    recusar([PRAZO_ENCERRADO, NASCIMENTO], FORA_DO_PRAZO);
    pagina.responder(pagina.cenario.pedidoDoFormulario(), ...recusaDaApi(503, 'Ocupado.'));

    expect(alerta('O rascunho não foi salvo')).toBeDefined();
    expect(pagina.botao('Salvar rascunho')).toBeDefined();
  });

  it('não apresentam violação de acessibilidade', async () => {
    recusar([NASCIMENTO, ESCOLA, RENDA]);

    const { violations } = await axe.run(pagina.tela, { rules: { region: { enabled: false } } });
    expect(violations).toEqual([]);
  });
});
