import { beforeEach, describe, expect, it } from 'vitest';
import {
  URL_DOS_PARECERES,
  atualizar,
  carregar,
  comParecer,
  configurarTela,
  inscricaoFavoravel,
  leitura,
  lerParecer,
  parecerRelido,
  pedidoDaLeitura,
  situacaoDe,
  textoDaLeitura,
  type TelaDeTeste,
} from './parecer-da-classificacao.testing';

const COM_PARECER = comParecer(inscricaoFavoravel('001'), 'VALE');

async function abrirLeitura(resposta = parecerRelido()): Promise<TelaDeTeste> {
  const tela = await carregar([COM_PARECER]);
  await lerParecer(tela);
  pedidoDaLeitura(tela).flush(resposta);
  await atualizar(tela);
  return tela;
}

/** Os pares lidos no diálogo, do rótulo ao valor. */
function campos(tela: TelaDeTeste): Record<string, string> {
  const pares: NodeListOf<HTMLElement> = (leitura(tela) as HTMLElement).querySelectorAll('.dado');
  return Object.fromEntries(
    Array.from(pares, (par) => [
      par.querySelector('dt')?.textContent?.trim() ?? '',
      par.querySelector('dd')?.textContent?.trim() ?? '',
    ]),
  );
}

function botoesDeLer(tela: TelaDeTeste): (string | null)[] {
  const botoes: NodeListOf<HTMLButtonElement> =
    tela.fixture.nativeElement.querySelectorAll('tbody button');
  return Array.from(botoes)
    .filter((botao) => botao.textContent?.trim().startsWith('Ver os dados'))
    .map((botao) => botao.getAttribute('aria-label'));
}

describe('parecer da classificação: ler o parecer já dado', () => {
  beforeEach(() => configurarTela());

  it('oferece a leitura em todas as linhas, mesmo depois da publicação', async () => {
    const tela = await carregar(
      [COM_PARECER, inscricaoFavoravel('002')],
      situacaoDe({ resultadoPublicado: true, aceitaParecer: false }),
    );

    expect(botoesDeLer(tela)).toEqual([
      'Ver os dados e o parecer da inscrição 2027-001',
      'Ver os dados da inscrição 2027-002',
    ]);
    expect(tela.fixture.nativeElement.querySelector('th:last-child').textContent).toBe('Parecer');
  });

  it('não pede o texto antes do clique e pede só o da inscrição escolhida', async () => {
    const tela = await carregar([COM_PARECER]);
    tela.http.expectNone((req) => req.url.startsWith(`${URL_DOS_PARECERES}/0`));
    expect(leitura(tela)).toBeNull();

    await lerParecer(tela);

    expect(pedidoDaLeitura(tela).request.params.toString()).toBe('calculoId=calculo-1');
    expect(textoDaLeitura(tela)).toContain('Dados e parecer da inscrição 2027-001');
    expect(leitura(tela)?.querySelector('[role="status"]')?.textContent).toContain('Carregando');
    tela.http.verify();
  });

  it('mostra sentido, motivo, itens, texto com as quebras, quem registrou e quando', async () => {
    const texto = 'Primeira linha.\nSegunda linha.';
    const resposta = parecerRelido(
      { itensDescumpridos: ['3.8', '9.2.1'], decididoPorNome: 'Pessoa Fictícia' },
      texto,
    );

    const tela = await abrirLeitura(resposta);

    expect(campos(tela)).toEqual({
      Sentido: 'Favorável',
      Motivo: 'Cálculo confere',
      'Itens do edital': '3.89.2.1',
      'Texto complementar': texto,
      'Registrado por': 'Pessoa Fictícia',
      'Registrado em': '23/12/2026, 09:00',
    });
    expect(leitura(tela)?.querySelectorAll('dd li')).toHaveLength(2);
  });

  it('sem itens, sem texto e sem nome de quem registrou, diz que não há', async () => {
    const tela = await abrirLeitura();

    expect(campos(tela)).toMatchObject({
      'Itens do edital': 'Nenhum',
      'Texto complementar': 'Nenhum',
      'Registrado por': 'Não informado',
    });
  });

  it('diz por que o parecer deixou de valer', async () => {
    const tela = await abrirLeitura(
      parecerRelido({
        situacao: { codigo: 'DEIXOU_DE_VALER', rotulo: 'Deixou de valer' },
        motivoDeNaoValer: { codigo: 'CALCULO_REFEITO', rotulo: 'O cálculo foi refeito' },
      }),
    );

    expect(campos(tela)['Deixou de valer']).toBe('O cálculo foi refeito');
  });
});
