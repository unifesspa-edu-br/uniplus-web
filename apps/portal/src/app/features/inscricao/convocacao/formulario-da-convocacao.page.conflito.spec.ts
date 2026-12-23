import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FormularioDaConvocacaoDto } from '@uniplus/shared-data/selecao';

import { comFormulario } from '../formulario/inscricao-do-candidato.testing';
import { ABERTO, comEnvio, recusaDaApi } from './convocacao.testing';
import {
  COM_FAMILIA,
  PaginaDaConvocacao,
  abertoComFamilia,
  corpoDe,
  semEspacos,
} from './formulario-da-convocacao.page.testing';

const VERSAO_ANTIGA = recusaDaApi(412, 'A inscrição foi alterada depois que você a abriu', {
  code: 'uniplus.selecao.inscricao.precondicao_falhou',
});
const GRAVACAO_SIMULTANEA = recusaDaApi(409, 'Esta inscrição foi alterada por outra operação', {
  code: 'uniplus.selecao.inscricao.conflito_de_concorrencia',
});

describe('o formulário que mudou depois que a pessoa o abriu', () => {
  let pagina: PaginaDaConvocacao;

  beforeEach(() => {
    pagina = new PaginaDaConvocacao();
    pagina.abrir();
  });
  afterEach(() => pagina.encerrar());

  /** Salva, recebe o conflito e relê o que a outra gravação deixou. */
  function salvarEReler(relido: FormularioDaConvocacaoDto, conflito = VERSAO_ANTIGA): void {
    pagina.responder(pagina.salvar(), ...conflito);
    pagina.responder(pagina.cenario.pedidoDoFormulario(), relido);
  }

  const gravacoes = (): number => pagina.cenario.pedidos.filter((p) => p.method === 'PUT').length;
  const itens = (): readonly string[] =>
    [
      ...(pagina
        .resultado()
        ?.querySelectorAll('.alert > .alert__body > * > ul > li, .alert ul > li') ?? []),
    ]
      .filter((li) => !li.parentElement?.closest('li'))
      .map(semEspacos);

  it.each([
    ['412', VERSAO_ANTIGA],
    ['409', GRAVACAO_SIMULTANEA],
  ])('com %s, relê, mantém o que foi digitado, avisa e não regrava sozinho', (_, conflito) => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    salvarEReler(abertoComFamilia(5, { respostas: { DATA_NASCIMENTO: '1970-02-03' } }), conflito);

    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    expect(pagina.valorDe('DATA_NASCIMENTO')).toBe('1970-02-03');
    expect(semEspacos(pagina.resultado())).toContain(
      'O rascunho não foi salvo, porque o formulário mudou depois que você o abriu. ' +
        'O que você digitou continua na tela. Confira suas respostas e salve de novo.',
    );
    expect(document.activeElement).toBe(pagina.resultado());
    expect(gravacoes()).toBe(1);
  });

  it('salvar depois de conferir leva a versão relida e as duas mudanças', () => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    salvarEReler(abertoComFamilia(5, { respostas: { DATA_NASCIMENTO: '1970-02-03' } }));

    const pedido = pagina.salvar();

    expect(pedido.request.headers.get('If-Match')).toBe('"revisao-5"');
    expect(corpoDe(pedido).respostas).toMatchObject({
      ESCOLA: 'Escola Nova',
      DATA_NASCIMENTO: '1970-02-03',
    });
    expect(pagina.resultado()).toBeNull();
    pagina.responder(pedido, abertoComFamilia(6));
  });

  it('a pessoa da família incluída na outra gravação não se perde ao salvar de novo', () => {
    pagina.digitar('FAMILIA.um.RENDA', '150');
    const tres = { id: 'tres', respostas: { RENDA: 300 } };
    const FAMILIA = [...(abertoComFamilia(5).grupos['FAMILIA'] ?? []), tres];
    salvarEReler(abertoComFamilia(5, { grupos: { FAMILIA } }));

    const pedido = pagina.salvar();

    expect(corpoDe(pedido).grupos).toEqual({
      FAMILIA: [
        { id: 'um', respostas: { RENDA: 150 } },
        { id: 'dois', respostas: { RENDA: 200 } },
        tres,
      ],
    });
    pagina.responder(pedido, abertoComFamilia(6));
  });

  it('a resposta mudada nos dois lugares fica como a pessoa digitou, com a gravada para conferir', () => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    pagina.digitar('FAMILIA.dois.RENDA', '250');
    const FAMILIA = [
      { id: 'um', respostas: { RENDA: 100 } },
      { id: 'dois', respostas: { RENDA: 900 } },
    ];
    salvarEReler(
      abertoComFamilia(5, { respostas: { ESCOLA: 'Outra Escola' }, grupos: { FAMILIA } }),
    );

    expect(itens()).toEqual([
      'Escola do ensino médio Já estava salvo: Outra Escola',
      expect.stringMatching(/^Integrante — 2º registro — Renda Já estava salvo: 900/),
    ]);
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');

    pagina.clicar('Escola do ensino médio');
    expect((document.activeElement as HTMLInputElement).value).toBe('Escola Nova');
    pagina.clicar('Integrante — 2º registro — Renda');
    expect((document.activeElement as HTMLInputElement).value).toBe('250');
  });

  it('o registro removido pela pessoa e alterado na outra gravação mostra os dados gravados', () => {
    [...pagina.tela.querySelectorAll('button')]
      .find((b) => /^Remover/.test(semEspacos(b)))
      ?.click();
    pagina.fixture.detectChanges();
    const FAMILIA = [
      { id: 'um', respostas: { RENDA: 777 } },
      { id: 'dois', respostas: { RENDA: 200 } },
    ];
    salvarEReler(abertoComFamilia(5, { grupos: { FAMILIA } }));

    expect(itens()).toEqual([
      expect.stringMatching(
        /^Integrante — 1º registro Você removeu este registro\. Já estava salvo: Renda: 777/,
      ),
    ]);
    pagina.clicar('Integrante — 1º registro');
    expect(document.activeElement?.tagName).toBe('LEGEND');
  });

  it('diz o que não pôde ser mantido quando a pergunta saiu do formulário', () => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    const { coleta, regras } = COM_FAMILIA.formulario;
    const semEscola = comFormulario(COM_FAMILIA, {
      coleta: { ...coleta, itens: coleta.itens.filter((i) => i.dadoCodigo !== 'ESCOLA') },
      regras: {
        ...regras,
        paginas: regras.paginas.map((p) => ({
          ...p,
          itens: p.itens.filter((i) => i.dadoCodigo !== 'ESCOLA'),
        })),
      },
    });
    salvarEReler(abertoComFamilia(5, { formulario: semEscola }));

    expect(semEspacos(pagina.resultado())).toContain('Estas alterações não foram mantidas:');
    expect(itens()).toEqual(['Escola do ensino médio: Esta pergunta foi retirada.']);
    expect(semEspacos(pagina.resultado())).toContain(
      'O restante do que você digitou continua na tela.',
    );
  });

  it('o termo que mudou volta sem aceite, e o aviso leva a ele', () => {
    pagina.irAoPasso('Revisão');
    pagina.tela.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
    pagina.fixture.detectChanges();
    const [termo] = COM_FAMILIA.formulario.termos;
    const formulario = comFormulario(COM_FAMILIA, { termos: [{ ...termo, versaoId: 'nova' }] });
    salvarEReler(abertoComFamilia(5, { formulario, aceites: [] }));

    expect(itens()).toEqual([
      `${termo.conteudo.nome} O termo mudou. Leia o novo texto e escolha se aceita.`,
    ]);
    pagina.clicar(termo.conteudo.nome);
    expect((document.activeElement as HTMLInputElement).type).toBe('checkbox');
    expect((document.activeElement as HTMLInputElement).checked).toBe(false);
  });

  it('já enviado em outra aba, mantém o digitado e deixa de oferecer salvar', () => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    salvarEReler(abertoComFamilia(5, { resumo: comEnvio(ABERTO) }));

    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    expect(pagina.botao('Salvar rascunho')).toBeUndefined();
    expect(semEspacos(pagina.resultado())).toContain('O que você digitou continua na tela.');
    expect(semEspacos(pagina.resultado())).not.toContain('salve de novo');
  });

  it('se a releitura falha, mostra a falha e mantém o que foi digitado', () => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    pagina.responder(pagina.salvar(), ...VERSAO_ANTIGA);
    pagina.responder(
      pagina.cenario.pedidoDoFormulario(),
      ...recusaDaApi(503, 'O sistema está ocupado.'),
    );

    expect(semEspacos(pagina.resultado()?.querySelector('.alert__title'))).toBe(
      'O sistema está ocupado.',
    );
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    expect(pagina.botao('Salvar rascunho')?.getAttribute('aria-disabled')).toBeNull();
  });

  it('não apresenta violação de acessibilidade com o que conferir na tela', async () => {
    pagina.digitar('ESCOLA', 'Escola Nova');
    salvarEReler(abertoComFamilia(5, { respostas: { ESCOLA: 'Outra Escola' } }));

    const { violations } = await axe.run(pagina.tela, { rules: { region: { enabled: false } } });
    expect(violations).toEqual([]);
  });
});
