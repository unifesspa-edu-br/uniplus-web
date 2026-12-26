import { type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ArquivoDoDocumento, DocumentoAvaliado } from './documentos-avaliados';
import { documento, ou } from './documentos-avaliados.testing';
import {
  arquivoVerificado,
  bloco,
  configurarOBloco,
  entradasDoBloco,
  FORMULARIO,
  montarOBloco,
  naTela,
  nestaFase,
} from './documentos-da-inscricao.testing';
import { COMPOSICAO_FAMILIAR, daPessoa, TRES_PESSOAS } from './documentos-por-pessoa.testing';
import { EnvioDoDocumentoComponent } from './envio-do-documento';
import { arquivo, CenarioDoEnvio, CONFIRMADO } from './envio-do-documento.testing';
import type { FormularioDoCandidatoComponent } from './formulario-do-candidato';
import type { FormularioDoCandidato } from './formulario-do-candidato.model';
import { PermissaoDeEdicao } from './permissao-de-edicao';
import { exigenciasPedidas, regrasDeDocumentos } from './regras-de-documentos';

const AVISO = 'Assine a declaração antes de enviar.';

const comAFamilia = (aviso: string | null): FormularioDoCandidato => ({
  ...FORMULARIO,
  paginas: [
    FORMULARIO.paginas[0],
    {
      ...FORMULARIO.paginas[1],
      apresentacao: { ...FORMULARIO.paginas[1].apresentacao, aviso },
    },
  ],
  coleta: { ...FORMULARIO.coleta, grupos: [COMPOSICAO_FAMILIAR] },
});

const enviado = (nome: string, ocorrenciaId: string) =>
  daPessoa(nome, ocorrenciaId, {
    situacao: 'SATISFEITA',
    arquivos: [arquivoVerificado(`${nome}-${ocorrenciaId}`)],
  });

const recusado: ArquivoDoDocumento = {
  ...arquivoVerificado('recusado'),
  situacao: 'RECUSADO',
  mensagem: 'O arquivo foi recusado.',
};

const SETE_DA_MARINA = ['CPF', 'RG', 'Contracheque', 'Extrato'].map((n) => enviado(n, 'o2'));
const QUE_FALTAM = ['Carteira de trabalho', 'Pensão', 'Empresa'];

describe('Bloco de documentos agrupado por pessoa', () => {
  let fixture: ComponentFixture<FormularioDoCandidatoComponent>;
  let envio: CenarioDoEnvio['envio'];

  beforeEach(() => {
    configurarOBloco();
    envio = new CenarioDoEnvio().envio;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fixture.nativeElement.remove();
  });

  const montar = (
    documentos: readonly DocumentoAvaliado[],
    entradas: Readonly<Record<string, unknown>> = {},
    aviso: string | null = null,
  ): HTMLElement => {
    fixture = montarOBloco(
      {
        ...entradasDoBloco(naTela(nestaFase(...documentos)), envio, null),
        inicial: { grupos: TRES_PESSOAS },
        ...entradas,
      },
      comAFamilia(aviso),
    );
    const tela = fixture.nativeElement as HTMLElement;
    document.body.append(tela);
    return tela;
  };
  const atualizar = (...documentos: DocumentoAvaliado[]): void => {
    fixture.componentRef.setInput('avaliacao', naTela(nestaFase(...documentos)));
    fixture.detectChanges();
  };
  const grupos = (tela: HTMLElement) => [...bloco(tela).querySelectorAll('ui-recolhivel')];
  const botaoDe = (grupo: Element) => grupo.querySelector('button') as HTMLButtonElement;
  const titulos = (tela: HTMLElement) =>
    grupos(tela).map((g) => botaoDe(g).textContent?.trim() ?? '');
  const abertos = (tela: HTMLElement) =>
    grupos(tela).map((g) => botaoDe(g).getAttribute('aria-expanded') === 'true');
  const clicar = async (elemento: HTMLElement): Promise<void> => {
    elemento.click();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  /** O jsdom foca o que está escondido: anota se cada foco chegou a algo à vista. */
  const anotarFocos = (): boolean[] => {
    const aVista: boolean[] = [];
    const focar = HTMLElement.prototype.focus;
    vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement) {
      aVista.push(this.closest('[hidden]') === null);
      focar.call(this);
    });
    return aVista;
  };

  it('junta os documentos de um familiar num grupo só, com quantos faltam', () => {
    const tela = montar([...SETE_DA_MARINA, ...QUE_FALTAM.map((n) => daPessoa(n, 'o2'))]);

    expect(titulos(tela)).toEqual(['Marina Exemplo: faltam 3 de 7']);
    const nomes = [...grupos(tela)[0].querySelectorAll('h4')].map((h) => h.textContent);
    expect(nomes).toHaveLength(7);
    expect(nomes).toContain('Pensão — Marina Exemplo');
  });

  it('põe o documento sem pessoa antes dos grupos, sem título que diga de quem é', () => {
    const tela = montar([daPessoa('CPF', 'o2'), documento('Foto de Helena')]);

    const [primeiro] = bloco(tela).querySelectorAll('h4');
    expect(primeiro.textContent).toBe('Foto de Helena');
    expect(primeiro.closest('ui-recolhivel')).toBeNull();
    expect(primeiro.compareDocumentPosition(grupos(tela)[0])).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(titulos(tela)).toEqual(['Marina Exemplo: falta 1 de 1']);
    expect(bloco(tela).textContent).not.toContain('Você não envia');
    expect(bloco(tela).textContent?.toLowerCase()).not.toContain('família');
  });

  it('anuncia a pessoa no nível 4 e o documento dela no nível 5', () => {
    const tela = montar([documento('Foto'), daPessoa('CPF', 'o1')]);

    expect(grupos(tela)[0].querySelector('h3')?.getAttribute('aria-level')).toBe('4');
    const niveis = [...bloco(tela).querySelectorAll('h4')].map((h) => h.getAttribute('aria-level'));
    expect(niveis).toEqual([null, '5']);
    expect(titulos(tela)).toEqual(['Você: falta 1 de 1']);
  });

  it('diz só o nome na tela que não envia arquivo', () => {
    const tela = montar([daPessoa('CPF', 'o2')], { envioDeDocumentos: null });

    expect(titulos(tela)).toEqual(['Marina Exemplo']);
  });

  it('muda a contagem ao anexar, ao remover e quando muda o que se pede', () => {
    const tela = montar([daPessoa('CPF', 'o2'), daPessoa('RG', 'o2')]);

    atualizar(enviado('CPF', 'o2'), daPessoa('RG', 'o2'));
    expect(titulos(tela)).toEqual(['Marina Exemplo: falta 1 de 2']);

    atualizar(daPessoa('CPF', 'o2'), daPessoa('RG', 'o2'));
    expect(titulos(tela)).toEqual(['Marina Exemplo: faltam 2 de 2']);

    atualizar(daPessoa('CPF', 'o2'));
    expect(titulos(tela)).toEqual(['Marina Exemplo: falta 1 de 1']);
  });

  it('conta o arquivo que o envio confirmou antes da nova avaliação', () => {
    const tela = montar([daPessoa('CPF', 'o2')]);

    envio.arquivos.set([{ ...CONFIRMADO, chave: 'exigencia-CPF:o2', situacao: 'EM_VERIFICACAO' }]);
    fixture.detectChanges();

    expect(titulos(tela)).toEqual(['Marina Exemplo: 1 de 1 enviado, 1 em verificação']);
  });

  it('repete o aviso da página no alto e em cada pessoa', () => {
    const tela = montar([daPessoa('CPF', 'o2'), daPessoa('CPF', 'o3')], {}, AVISO);

    const avisos = [...tela.querySelectorAll('ui-alert')].filter((a) =>
      a.textContent?.includes(AVISO),
    );
    expect(avisos.map((a) => a.closest('ui-recolhivel'))).toEqual([null, ...grupos(tela)]);
  });

  it('sem aviso na página, o grupo não mostra nenhum', () => {
    const tela = montar([daPessoa('CPF', 'o2')]);

    expect(bloco(tela).querySelector('ui-alert')).toBeNull();
  });

  it('abre o grupo de quem é a única pessoa e fecha os demais', () => {
    expect(abertos(montar([daPessoa('CPF', 'o2')]))).toEqual([true]);
    fixture.nativeElement.remove();

    expect(abertos(montar([daPessoa('CPF', 'o2'), daPessoa('CPF', 'o3')]))).toEqual([false, false]);
  });

  it('abre o grupo com arquivo recusado e diz quantos', () => {
    const tela = montar([daPessoa('CPF', 'o2'), daPessoa('CPF', 'o3', { arquivos: [recusado] })]);

    expect(abertos(tela)).toEqual([false, true]);
    expect(titulos(tela)[1]).toBe('Caio Exemplo: falta 1 de 1, 1 recusado');
  });

  it('diz quantos foram enviados quando o que resta só se lê, sem barrar o envio', () => {
    const permissao = new PermissaoDeEdicao(new Set(), 'Só para consulta.');
    const documentos = [
      ...[...SETE_DA_MARINA, ...QUE_FALTAM.map((n) => enviado(n, 'o2'))],
      daPessoa('Laudo', 'o2'),
    ];

    const inicial = { respostas: { PCD: 'Não' }, grupos: TRES_PESSOAS };

    const tela = montar(documentos, { permissao, inicial });

    expect(titulos(tela)).toEqual(['Marina Exemplo: 7 de 8 enviados']);
    expect(fixture.componentInstance.pendenciasPorSecao()).toEqual([]);
  });

  it.each([
    ['atendida', enviado('CNH', 'o2')],
    [
      'em verificação',
      daPessoa('CNH', 'o2', {
        arquivos: [{ ...arquivoVerificado('cnh'), situacao: 'EM_VERIFICACAO' }],
      }),
    ],
  ])('a alternativa recusada com outra %s não se diz nem abre o grupo', (_, outra) => {
    const grupos = [ou('identidade', 1, 'FAMILIA')];
    const rg = daPessoa('RG', 'o2', { grupos, arquivos: [recusado] });

    const tela = montar([rg, { ...outra, grupos }, daPessoa('CPF', 'o3')]);

    expect(titulos(tela)[0]).toContain('1 de 1 enviado');
    expect(titulos(tela)[0]).not.toContain('recusado');
    expect(abertos(tela)).toEqual([false, false]);
  });

  it('diz o facultativo recusado no título e abre o grupo dele', () => {
    const extrato = daPessoa('Extrato', 'o2', { obrigatorio: false, arquivos: [recusado] });

    const tela = montar([extrato, daPessoa('CPF', 'o3')]);

    expect(titulos(tela)[0]).toBe('Marina Exemplo: 1 recusado');
    expect(abertos(tela)).toEqual([true, false]);
  });

  it('abre o grupo com correção pedida', () => {
    const pedidos = new Set(['documentos.exigencia-CPF.o3']);
    const permissao = new PermissaoDeEdicao(pedidos, 'Só o que foi pedido.');
    const tela = montar([daPessoa('CPF', 'o2'), daPessoa('CPF', 'o3')], { permissao });

    expect(abertos(tela)).toEqual([false, true]);
  });

  it('não fecha o grupo quando a causa se resolve, e respeita quem o fechou', async () => {
    const tela = montar([daPessoa('CPF', 'o2'), daPessoa('CPF', 'o3', { arquivos: [recusado] })]);

    atualizar(daPessoa('CPF', 'o2'), enviado('CPF', 'o3'));
    expect(abertos(tela)).toEqual([false, true]);

    await clicar(botaoDe(grupos(tela)[1]));
    atualizar(daPessoa('CPF', 'o2'), daPessoa('CPF', 'o3', { arquivos: [recusado] }));
    expect(abertos(tela)).toEqual([false, false]);
  });

  it('o item da lista do que falta abre o grupo e leva o foco ao documento', async () => {
    const tela = montar([daPessoa('CPF', 'o2'), daPessoa('CPF', 'o3')], {
      exigirSecaoValida: true,
      inicial: { respostas: { PCD: 'Não' }, grupos: TRES_PESSOAS },
    });
    fixture.componentInstance.conferencia.irAPrimeiraPendencia();
    fixture.detectChanges();
    await fixture.whenStable();
    await clicar(botaoDe(grupos(tela)[0]));
    const aVista = anotarFocos();
    const itens = tela.querySelectorAll<HTMLButtonElement>('.alert li button');

    await clicar(itens[0]);

    expect(abertos(tela)[0]).toBe(true);
    expect(document.activeElement?.textContent).toBe('CPF — Marina Exemplo');
    expect(aVista.at(-1)).toBe(true);
  });

  it('ir ao documento abre o grupo, também depois de a pessoa o fechar', async () => {
    const tela = montar([daPessoa('CPF', 'o2'), daPessoa('CPF', 'o3')]);
    const aVista = anotarFocos();
    const irAoDoCaio = async (): Promise<void> => {
      fixture.componentInstance.irAoDocumento('documentos.exigencia-CPF.o3');
      fixture.detectChanges();
      await fixture.whenStable();
    };

    await irAoDoCaio();
    await clicar(botaoDe(grupos(tela)[1]));
    await irAoDoCaio();

    expect(abertos(tela)).toEqual([false, true]);
    expect(document.activeElement?.textContent).toBe('CPF — Caio Exemplo');
    expect(aVista).toEqual([true, true]);
  });

  it('ir ao documento a partir de outra seção chega com o grupo dele aberto', async () => {
    const tela = montar([daPessoa('CPF', 'o2'), daPessoa('CPF', 'o3')]);
    fixture.componentInstance.navegacao.irPara(0);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(tela.querySelector('insc-documentos-da-inscricao')).toBeNull();
    const aVista = anotarFocos();

    fixture.componentInstance.irAoDocumento('documentos.exigencia-CPF.o3');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(abertos(tela)).toEqual([false, true]);
    expect(document.activeElement?.textContent).toBe('CPF — Caio Exemplo');
    expect(aVista.at(-1)).toBe(true);
  });

  it('a recusa do servidor abre o grupo e leva o foco ao campo do documento', async () => {
    const tela = montar([daPessoa('CPF', 'o2'), daPessoa('CPF', 'o3')]);
    const aVista = anotarFocos();
    const campo = 'documentos.exigencia-CPF.o3';

    fixture.componentRef.setInput('errosDoServidor', [{ campo, mensagem: 'Falta o CPF.' }]);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(abertos(tela)).toEqual([false, true]);
    expect(document.activeElement?.closest(`[data-campo="${campo}"]`)).not.toBeNull();
    expect(aVista.at(-1)).toBe(true);
  });

  it('o atalho «usa o arquivo enviado em» abre o grupo do documento que o recebe', async () => {
    const peloDaMarina = daPessoa('Prova de idade', 'o2', {
      exigenciaDeEnvioId: 'exigencia-RG',
      grupos: [ou('unica')],
    });
    const tela = montar([daPessoa('RG', 'o2'), daPessoa('CPF', 'o3'), peloDaMarina]);
    const aVista = anotarFocos();
    expect(abertos(tela)[0]).toBe(false);

    await clicar(
      bloco(tela).querySelector('.documentos-da-inscricao__de-outro button') as HTMLElement,
    );

    expect(abertos(tela)).toEqual([true, false]);
    expect(document.activeElement?.textContent).toBe('RG — Marina Exemplo');
    expect(aVista).toEqual([true]);
  });

  it('fechar o grupo não perde o envio em andamento', async () => {
    envio.enviar.mockImplementation(() => new Promise<never>(() => undefined));
    const tela = montar([daPessoa('CPF', 'o2')]);
    const campo = () =>
      fixture.debugElement.query(By.directive(EnvioDoDocumentoComponent)).nativeElement as Element;
    const entrada = campo().querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(entrada, 'files', { value: [arquivo('cpf.pdf')] });
    await clicar(entrada);
    entrada.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const antes = campo();

    await clicar(botaoDe(grupos(tela)[0]));
    await clicar(botaoDe(grupos(tela)[0]));

    expect(campo()).toBe(antes);
    expect(campo().textContent).toContain('cpf.pdf');
    expect(envio.enviar).toHaveBeenCalledTimes(1);
  });

  it('oferece os mesmos envios e mostra os mesmos arquivos de antes de agrupar', () => {
    const documentos = [
      documento('Foto'),
      enviado('CPF', 'o2'),
      daPessoa('CPF', 'o3'),
      daPessoa('RG', 'o2', { grupos: [ou('unica')] }),
      daPessoa('RG', 'o3', { grupos: [ou('unica')] }),
    ];
    montar(documentos);

    const envios = fixture.debugElement
      .queryAll(By.directive(EnvioDoDocumentoComponent))
      .map((e) => e.componentInstance as EnvioDoDocumentoComponent);
    const regras = regrasDeDocumentos(documentos, [COMPOSICAO_FAMILIAR], TRES_PESSOAS);
    const antes = exigenciasPedidas(regras).map((e) => [e.chave, e.ocorrenciaId, e.texto]);
    const depois = envios.map(({ alvo }) => [alvo().chave, alvo().ocorrenciaId, alvo().nome]);

    expect(depois.sort()).toEqual(antes.sort());
    expect(envios.flatMap((c) => c.arquivos().map((a) => a.arquivoId))).toEqual(['CPF-o2']);
  });
});
