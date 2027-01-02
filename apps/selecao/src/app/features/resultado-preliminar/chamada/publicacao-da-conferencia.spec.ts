import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  CAMPOS,
  CONFERENCIA,
  ENDERECO_DA_CHAMADA,
  PESSOAS,
  PREVISTOS,
  abrirResultadoPreliminar,
  type TelaDoResultado,
} from '../resultado-preliminar.testing';
import { DOCUMENTO, abrirConferencia, comLista } from './lista-da-chamada.testing';
import {
  ATO,
  DOCUMENTOS_DA_FASE,
  TEXTO_DO_RESULTADO,
  formulario,
  listaAssinada,
  prontaParaPublicar,
  publicado,
  secaoDaPublicacao,
  tituloDoResultado,
} from './publicacao-da-conferencia.testing';

const impedimento = (codigo: string, mensagem: string) => ({ codigo, mensagem });

const itensDoImpedimento = (tela: TelaDoResultado) =>
  [...secaoDaPublicacao(tela).querySelectorAll('li')].map((item) =>
    item.textContent?.replace(/\s+/g, ' ').trim(),
  );

describe('Publicação na conferência da chamada', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.inject(HttpTestingController).verify({ ignoreCancelled: true });
  });

  it.each([
    ['omitido', {}],
    ['falso', { podePublicar: false }],
  ])('sem poder publicar na resposta (%s), não oferece o botão', async (_, extra) => {
    const tela = await abrirConferencia(comLista(listaAssinada(), extra));

    expect(tela.botao('Publicar resultado')).toBeUndefined();
    expect(formulario(tela)).toBeNull();
  });

  it('com o que a API permite, oferece publicar e só monta o formulário a pedido', async () => {
    const tela = await abrirConferencia(prontaParaPublicar());

    expect(tela.botao('Publicar resultado')?.hasAttribute('aria-disabled')).toBe(false);
    expect(formulario(tela)).toBeNull();

    await tela.clicar('Publicar resultado');

    expect(formulario(tela)?.querySelector('dialog')?.open).toBe(true);
    expect(formulario(tela)?.textContent).toContain('Publicar Resultado preliminar da habilitação');
  });

  it('mostra todos os impedimentos de uma vez, com o que fazer nos que conhece', async () => {
    const impedimentos = [
      impedimento('uniplus.selecao.resultado_da_chamada.envio_em_aberto', 'Envio aberto.'),
      impedimento('uniplus.selecao.resultado_da_chamada.encaminhamento_pendente', '2 sem banca.'),
      impedimento('uniplus.selecao.resultado_da_chamada.avaliacao_pendente', 'Faltam 2.'),
      impedimento('uniplus.selecao.documento_do_resultado.sem_arquivo_assinado', 'Faltam 1.'),
      impedimento('uniplus.selecao.documento_do_resultado.documento_desatualizado', 'Velha.'),
      impedimento('uniplus.selecao.documento_do_resultado.documento_nao_gerado', 'Sem lista.'),
      impedimento('uniplus.selecao.documento_do_resultado.arquivo_apagado', 'Apagado.'),
      impedimento('uniplus.selecao.recurso.calendario_sem_cobertura', 'Sem calendário.'),
      impedimento('uniplus.selecao.outra.nova', 'Algo que a tela não conhece.'),
    ];
    const tela = await abrirConferencia(comLista(listaAssinada(), { impedimentos }));

    expect(itensDoImpedimento(tela)).toEqual([
      'Envio aberto. Aguarde o fim do envio e use Conferir de novo.',
      '2 sem banca. Confira as bancas desta chamada e, depois do encaminhamento, use Conferir de novo.',
      'Faltam 2. A tabela Bancas, abaixo, mostra onde falta.',
      'Faltam 1. Envie e confirme os arquivos assinados antes de publicar.',
      'Velha. Feche a lista de novo e colha novas assinaturas.',
      'Sem lista. Feche a lista da chamada e aguarde ela ficar pronta.',
      'Apagado. Avise a equipe do sistema.',
      'Sem calendário. Avise a equipe do sistema.',
      'Algo que a tela não conhece.',
    ]);
    expect(tela.botao('Publicar resultado')).toBeUndefined();
  });

  it('com o ato publicado, mostra número, data, prazo e documento, sem botão nem envio', async () => {
    const tela = await abrirConferencia(publicado());
    const secao = secaoDaPublicacao(tela);
    const texto = secao.textContent?.replace(/\s+/g, ' ') ?? '';

    expect(texto).toContain('Resultado preliminar nº 07/2027');
    expect(texto).toContain('10/02/2027');
    expect(texto).toMatch(
      /Recurso aceito a partir de 10\/02\/2027.{0,3}09:00 e antes de 16\/02\/2027.{0,3}00:00\./,
    );
    expect(texto).toContain('Lista da habilitação');
    expect(tela.botao('Publicar resultado')).toBeUndefined();
    expect(secao.querySelector('sel-o-que-impede-publicar')).toBeNull();
    expect(tela.raiz().querySelector('input[type="file"]')).toBeNull();
    expect(tela.botao('Fechar a lista de novo')).toBeUndefined();
    expect(document.activeElement).not.toBe(tituloDoResultado());
  });

  it('abre o documento do ato pela rota da fase e não oferece abrir os anexos', async () => {
    const aba = { close: vi.fn(), location: { href: '' }, opener: {} } as unknown as Window;
    vi.spyOn(window, 'open').mockReturnValue(aba);
    const tela = await abrirConferencia(publicado());
    const botoes = secaoDaPublicacao(tela).querySelectorAll<HTMLButtonElement>('button');

    expect(botoes).toHaveLength(1);
    botoes[0].click();
    await tela.responder(`${DOCUMENTOS_DA_FASE}/${TEXTO_DO_RESULTADO}/acesso`, {
      url: 'https://arquivos.exemplo/texto.pdf',
      expiraEm: '2099-01-01T00:00:00Z',
    });

    expect(aba.location.href).toBe('https://arquivos.exemplo/texto.pdf');
    expect(ATO.anexos).toHaveLength(1);
  });

  it('sem os dados que o resultado pode divulgar, diz por que ainda não publica', async () => {
    const tela = await abrirResultadoPreliminar(ENDERECO_DA_CHAMADA);
    await tela.responder(PREVISTOS, { nomeDoProcesso: 'Processo seletivo 2027', fases: [] });
    await tela.responder(CONFERENCIA, prontaParaPublicar({ contaPodeVerPessoas: false }));
    await tela.responder(CAMPOS, { title: 'Indisponível', status: 500 }, { status: 500 });

    const botao = tela.botao('Publicar resultado');
    expect(botao?.getAttribute('aria-describedby')).toBe('publicacao-sem-dados');
    await tela.clicar('Publicar resultado');
    expect(formulario(tela)).toBeNull();
  });

  it('avisa quando o documento do ato não abre', async () => {
    const aba = { close: vi.fn(), location: { href: '' }, opener: {} } as unknown as Window;
    vi.spyOn(window, 'open').mockReturnValue(aba);
    const tela = await abrirConferencia(publicado());

    secaoDaPublicacao(tela).querySelector('button')?.click();
    const recusa = { title: 'Documento não encontrado', status: 404 };
    await tela.responder(`${DOCUMENTOS_DA_FASE}/${TEXTO_DO_RESULTADO}/acesso`, recusa, {
      status: 404,
    });

    expect(secaoDaPublicacao(tela).querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível abrir o documento',
    );
  });

  it('enquanto relê a conferência, o botão diz por que está indisponível', async () => {
    const tela = await abrirConferencia(prontaParaPublicar());

    await tela.clicar('Conferir de novo');
    const botao = tela.botao('Publicar resultado');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.getAttribute('aria-describedby')).toBe('conferencia-em-andamento');
    await tela.clicar('Publicar resultado');
    expect(formulario(tela)).toBeNull();

    await tela.responder(CONFERENCIA, prontaParaPublicar());
    await tela.responder(DOCUMENTO, listaAssinada());
    await tela.responder(PESSOAS, []);
  });

  it('publicado por outra pessoa, anuncia, mostra o ato e leva o foco a ele', async () => {
    const tela = await abrirConferencia(prontaParaPublicar());
    await tela.clicar('Publicar resultado');

    await tela.clicar('Conferir de novo');
    await tela.responder(CONFERENCIA, publicado());
    await tela.responder(DOCUMENTO, listaAssinada());
    await tela.responder(PESSOAS, []);

    expect(secaoDaPublicacao(tela).querySelector('[role="status"]')?.textContent).toBe(
      'O resultado desta chamada já foi publicado. Veja o ato abaixo.',
    );
    expect(formulario(tela)?.querySelector('dialog')?.open).toBe(false);
    expect(document.activeElement).toBe(tituloDoResultado());
  });
});
