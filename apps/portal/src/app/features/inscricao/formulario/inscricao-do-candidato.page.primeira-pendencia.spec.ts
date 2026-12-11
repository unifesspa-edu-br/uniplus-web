import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { DOIS_FORMULARIOS, RESPONDIDA_NOS_DOIS } from './formularios-da-inscricao.testing';
import {
  CenarioDaInscricao,
  botao,
  campoDe,
  MEDICINA,
  DIREITO,
  inscricao,
} from './inscricao-do-candidato.page.testing';

function observarAnuncios(tela: HTMLElement, anuncios: string[]): MutationObserver {
  const observador = new MutationObserver(() => {
    for (const regiao of tela.querySelectorAll('[aria-live], [role="alert"], [role="status"]')) {
      const texto = regiao.textContent ?? '';
      if (/pendências da inscrição|a corrigir na seção/i.test(texto)) anuncios.push(texto);
    }
  });
  observador.observe(tela, { childList: true, characterData: true, subtree: true });
  return observador;
}

function conferirResumoSemAnuncio(tela: HTMLElement): void {
  const resumo = tela.querySelector('#inscricao-pendencias-lista');
  const regiao = '[aria-live], [role="alert"], [role="status"]';
  expect(resumo?.textContent).toContain('Nome');
  expect(resumo?.closest(regiao)).toBeNull();
  expect(resumo?.querySelector(regiao)).toBeNull();
}

function preencherNome(tela: HTMLElement): void {
  const nome = campoDe(tela, 'NOME');
  nome.value = 'Maria da Silva';
  nome.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('primeira pendência da inscrição', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    cenario.servico.formularios = DOIS_FORMULARIOS;
  });
  afterEach(() => cenario.encerrar());
  const aberto = (tela: HTMLElement, titulo: string): boolean =>
    tela.querySelector(titulo)?.closest('[hidden]') === null;
  const escolher = (tela: HTMLElement, posicao: number) =>
    cenario.clicar(
      tela.querySelectorAll<HTMLElement>('nav[aria-label="Formulários da inscrição"] button')[
        posicao
      ],
    );
  const abrirPendencias = async (tela: HTMLElement): Promise<void> => {
    const controle = tela.querySelector(
      '#inscricao-pendencias-titulo .recolhivel__alternar',
    ) as HTMLButtonElement;
    expect(controle.textContent).toMatch(/Falt(a 1 resposta|am \d+ respostas)/);
    if (controle.getAttribute('aria-expanded') === 'false') await cenario.clicar(controle);
  };

  it('mostra pendências na abertura e não as anuncia ao abrir ou editar', async () => {
    cenario.abrirSemAtender();
    const tela = cenario.fixture.nativeElement as HTMLElement;
    const anuncios: string[] = [];
    const observador = observarAnuncios(tela, anuncios);
    await cenario.atenderOFormulario();
    const controle = tela.querySelector('#inscricao-pendencias-titulo .recolhivel__alternar');
    expect(controle?.getAttribute('aria-expanded')).toBe('false');
    expect(
      tela.querySelector('#inscricao-pendencias-titulo .recolhivel__corpo')?.hasAttribute('hidden'),
    ).toBe(true);
    const quantidade = Number(controle?.textContent?.match(/\d+/)?.[0]);
    await abrirPendencias(tela);
    expect(controle?.getAttribute('aria-expanded')).toBe('true');
    expect(
      tela.querySelector('#inscricao-pendencias-titulo .recolhivel__corpo')?.hasAttribute('hidden'),
    ).toBe(false);
    expect(tela.querySelectorAll('#inscricao-pendencias-lista button')).toHaveLength(quantidade);
    conferirResumoSemAnuncio(tela);
    preencherNome(tela);
    await cenario.atenderOFormulario();
    expect(tela.querySelector('#inscricao-pendencias-lista')?.textContent).not.toContain(
      'Nome completo',
    );
    expect(anuncios).toEqual([]);
    observador.disconnect();
  });

  it('não mostra a lista na abertura sem pendências', async () => {
    cenario.servico.inscricao = inscricao(RESPONDIDA_NOS_DOIS);
    const tela = await cenario.abrir();
    expect(tela.querySelector('#inscricao-pendencias-titulo')).toBeNull();
  });

  it('ao enviar abre o primeiro formulário pendente, foca o primeiro campo e anuncia uma vez', async () => {
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA_NOS_DOIS,
      respostas: { INSTITUICAO_DE_ORIGEM: 'Escola de teste' },
    });
    const tela = await cenario.abrir();
    await escolher(tela, 1);
    const anuncios: string[] = [];
    const regioes = [...tela.querySelectorAll<HTMLElement>('[aria-live]')];
    const observador = new MutationObserver((mutacoes) => {
      for (const mutacao of mutacoes) {
        const regiao = regioes.find((elemento) => elemento.contains(mutacao.target));
        const texto = regiao?.textContent?.trim() ?? '';
        if (texto.includes('a corrigir na seção')) anuncios.push(texto);
      }
    });
    regioes.forEach((regiao) =>
      observador.observe(regiao, { childList: true, characterData: true, subtree: true }),
    );
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    observador.disconnect();
    expect(aberto(tela, '#inscricao-INSCRICAO-formulario')).toBe(true);
    expect(document.activeElement).toBe(campoDe(tela, 'NOME'));
    expect(anuncios).toHaveLength(1);
    await abrirPendencias(tela);
    const resumo = tela.querySelector('#inscricao-pendencias-lista');
    expect(resumo?.querySelectorAll('button').length).toBeGreaterThan(1);
    expect(resumo?.textContent).toContain('Nome');
    expect(cenario.servico.enviados).toEqual([]);
  });
  it('cada pendência da mesma seção foca seu campo no formulário oculto', async () => {
    const tela = await cenario.abrir();
    await escolher(tela, 1);
    await abrirPendencias(tela);
    const resumo = tela.querySelector('#inscricao-pendencias-lista') as HTMLElement;
    for (const [rotulo, codigo] of [
      ['Nome completo', 'NOME'],
      ['Data de nascimento', 'DATA_NASCIMENTO'],
    ]) {
      const pendencia = [...resumo.querySelectorAll<HTMLButtonElement>('button')].find((item) =>
        item.textContent?.includes(rotulo),
      );
      expect(pendencia).toBeDefined();
      await cenario.clicar(pendencia as HTMLButtonElement);
      expect(document.activeElement).toBe(campoDe(tela, codigo));
      await escolher(tela, 1);
    }
  });

  it('lista e abre uma pendência de formulário oculto', async () => {
    const tela = await cenario.abrir();
    await abrirPendencias(tela);
    const botoes = [
      ...tela.querySelectorAll<HTMLButtonElement>('#inscricao-pendencias-lista button'),
    ];
    const oculto =
      botoes.find((item) => item.textContent?.includes('Questionário')) ?? botoes.at(-1);
    expect(oculto).toBeDefined();
    await cenario.clicar(oculto as HTMLButtonElement);
    expect(aberto(tela, '#inscricao-INSCRICAO-formulario')).toBe(false);
    expect(document.activeElement?.closest('[hidden]')).toBeNull();
    expect(document.activeElement?.tagName).toBe('INPUT');
  });

  it('apresenta recusas iguais sem localização separadamente', async () => {
    const tela = await cenario.abrir();
    const gravacao = cenario.fixture.debugElement.injector.get(GravacaoDaInscricao);
    const recusa = { campo: 'DESCONHECIDO', mensagem: 'Recusa geral.' };
    gravacao.errosDoServidor.set([recusa, recusa]);
    cenario.fixture.detectChanges();
    await cenario.fixture.whenStable();
    cenario.fixture.detectChanges();
    expect(tela.querySelectorAll('#inscricao-recusas-titulo + ul li')).toHaveLength(2);
  });

  it('mostra curso ausente e pendências de campo juntos', async () => {
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    const tela = await cenario.abrir();
    await abrirPendencias(tela);
    const lista = tela.querySelector('#inscricao-pendencias-lista');
    expect(lista?.textContent).not.toMatch(/curso|lista de espera/i);
    await cenario.clicar(tela.querySelector('#inscricao-motivo-envio button') as HTMLButtonElement);
    expect(tela.querySelector('#inscricao-motivo-envio')?.textContent).toContain('Escolha o curso');
    expect(tela.querySelector('#inscricao-pendencias-lista')?.textContent).toContain('Nome');
    expect(document.activeElement).toBe(tela.querySelector('#inscricao-oferta input'));
    expect(cenario.servico.enviados).toEqual([]);
  });
});
