import type { TestRequest } from '@angular/common/http/testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type FormularioDaConvocacaoDto,
  SituacaoDoVinculoAtivoCodigo as Situacao,
} from '@uniplus/shared-data/selecao';

import { campoDe } from '../formulario/inscricao-do-candidato.page.testing';
import {
  ABERTO,
  OUTRA_CONVOCACAO,
  comEnvio,
  consultaDeVinculo,
  recusaDaApi,
} from './convocacao.testing';
import {
  LAUDO,
  PaginaComDocumentos,
  abertoComDocumentos,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

const CANCELADA =
  'Esta inscrição foi cancelada. Não é mais possível enviar os documentos da habilitação.';
const RECUSAS: readonly [string, number, string][] = [
  ['uniplus.selecao.inscricao.inscricao_cancelada', 422, CANCELADA],
  [
    'uniplus.selecao.inscricao.cpf_ausente_no_token',
    403,
    'Não conseguimos identificar o seu CPF na conta em uso. Saia e entre de novo. Se continuar, procure o atendimento do processo seletivo.',
  ],
  [
    'uniplus.selecao.inscricao.dono_divergente',
    403,
    'Esta inscrição não é da conta em uso. Entre com a conta usada na inscrição.',
  ],
  [
    'uniplus.selecao.inscricao.nao_encontrada',
    404,
    'Não encontramos a sua inscrição neste processo seletivo. Volte à lista das suas inscrições.',
  ],
  [
    'uniplus.selecao.preenchimento_da_convocacao.convocacao_nao_encontrada',
    404,
    'Não encontramos esta convocação na sua inscrição. Volte à lista das suas convocações.',
  ],
];
const BOTAO = 'Verificar de novo';
const SALVAR = 'Salvar rascunho';
const SO_PARA_CONSULTA =
  'O que você digitou continua na tela para consulta, mas não pode mais ser salvo.';

const pendente = (ajustes: Partial<FormularioDaConvocacaoDto> = {}): FormularioDaConvocacaoDto =>
  abertoComDocumentos(1, { consultaDeVinculo: consultaDeVinculo(Situacao.PENDENTE), ...ajustes });

describe('a verificação do vínculo recusada pela API', () => {
  let pagina: PaginaComDocumentos;

  beforeEach(async () => {
    pagina = await PaginaComDocumentos.abrir(pendente());
  });
  afterEach(() => pagina.encerrar());

  const texto = (): string => semEspacos(pagina.avisoDoVinculo()?.querySelector('p'));
  const verificacoes = (): number =>
    pagina.cenario.pedidos.filter((p) => p.url.endsWith('/consulta-de-vinculo')).length;
  const recusar = (pedido: TestRequest, code = RECUSAS[0][0], status = 422): Promise<void> =>
    pagina.atender(
      pedido,
      ...recusaDaApi(status, 'Título da API', { code, detail: 'Detalhe da API' }),
    );
  const envioDoLaudo = (): HTMLButtonElement | null | undefined =>
    pagina.documento(LAUDO)?.querySelector<HTMLButtonElement>('.uni-uploader__drop');

  it.each(RECUSAS)('%s: diz o que fazer e tira o botão', async (code, status, esperado) => {
    const { PENDENTE } = Situacao;
    await pagina.atender(pagina.cenario.pedidoDeVerificar(), consultaDeVinculo(PENDENTE));
    pagina.botao(BOTAO)?.focus();
    pagina.clicar(BOTAO);
    await recusar(pagina.cenario.pedidoDeVerificar(), code, status);

    expect(texto()).toBe(esperado);
    expect(pagina.anuncios()).toContain(esperado);
    expect(semEspacos(pagina.tela)).not.toMatch(/Título da API|Detalhe da API/);
    expect(pagina.botao(BOTAO)).toBeUndefined();
    expect(document.activeElement).toBe(pagina.avisoDoVinculo());
    expect(verificacoes()).toBe(2);
  });

  it('impede salvar e enviar documento, e mantém o que foi digitado', async () => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    await pagina.atender(await pagina.pedidoDaPrevia(), pendente().documentos);
    expect(pagina.botao(SALVAR)).toBeDefined();
    await recusar(pagina.cenario.pedidoDeVerificar());

    expect(pagina.botao(SALVAR)).toBeUndefined();
    expect(pagina.botao('Salvar rascunho e sair')).toBeUndefined();
    expect(semEspacos(pagina.avisoDoVinculo())).toContain(SO_PARA_CONSULTA);
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    await pagina.irAosDocumentos();
    expect(envioDoLaudo()?.disabled).toBe(true);
  });

  it('sair depois da recusa não pergunta por alterações que não dá para salvar', async () => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    await pagina.atender(await pagina.pedidoDaPrevia(), pendente().documentos);
    await recusar(pagina.cenario.pedidoDeVerificar());

    expect(pagina.fixture.componentInstance.confirmarSaida()).toBe(true);
  });

  it('o salvamento que termina depois não volta a permitir salvar', async () => {
    const salvamento = pagina.salvar();
    await recusar(pagina.cenario.pedidoDeVerificar());
    await pagina.atender(salvamento, pendente({ eTag: '"revisao-2"' }));

    expect(texto()).toBe(CANCELADA);
    expect(pagina.botao(SALVAR)).toBeUndefined();
  });

  describe('o foco', () => {
    it('vai ao aviso quando estava no botão de salvar, que sai da tela', async () => {
      pagina.botao(SALVAR)?.focus();
      await recusar(pagina.cenario.pedidoDeVerificar());

      expect(document.activeElement).toBe(pagina.avisoDoVinculo());
    });

    it('vai ao aviso quando estava no envio de documento, que fica indisponível', async () => {
      await pagina.irAosDocumentos();
      envioDoLaudo()?.focus();
      expect(document.activeElement).toBe(envioDoLaudo());
      await recusar(pagina.cenario.pedidoDeVerificar());

      expect(document.activeElement).toBe(pagina.avisoDoVinculo());
    });

    it('fica no campo de quem está preenchendo', async () => {
      campoDe(pagina.tela, 'ESCOLA').focus();
      await recusar(pagina.cenario.pedidoDeVerificar());

      expect(document.activeElement).toBe(campoDe(pagina.tela, 'ESCOLA'));
    });
  });

  it('também aparece a quem já enviou o formulário, porque os documentos ficam impedidos', async () => {
    const enviado = pendente({ resumo: comEnvio(ABERTO) });
    await pagina.atender(pagina.salvar(), enviado);
    await recusar(pagina.cenario.pedidoDeVerificar());

    expect(texto()).toBe(CANCELADA);
  });

  it('não passa para a outra convocação que a pessoa abre em seguida', async () => {
    await recusar(pagina.cenario.pedidoDeVerificar());
    pagina.fixture.componentRef.setInput('convocacaoId', OUTRA_CONVOCACAO.id);
    await pagina.assentar();
    expect(pagina.anuncios()).not.toContain(CANCELADA);

    const { SEM_VINCULO } = Situacao;
    const aberto = pendente({ consultaDeVinculo: consultaDeVinculo(SEM_VINCULO) });
    pagina.cenario.responder(aberto, OUTRA_CONVOCACAO.id);
    await pagina.assentar();

    expect(pagina.avisoDoVinculo()).toBeNull();
    expect(pagina.botao(SALVAR)).toBeDefined();
    await pagina.irAosDocumentos();
    expect(envioDoLaudo()?.disabled).toBe(false);
  });

  it('não apresenta violação de acessibilidade', async () => {
    await recusar(pagina.cenario.pedidoDeVerificar());
    vi.useRealTimers();

    const { violations } = await axe.run(pagina.tela, { rules: { region: { enabled: false } } });
    expect(violations).toEqual([]);
  });
});
