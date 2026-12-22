import type { CodigoDoFormato } from '../codigos-do-contrato';
import type { CampoApresentado, FormularioDoCandidato } from './formulario-do-candidato.model';
import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_COM_GRUPO_DA_FAMILIA,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  campoApresentado,
  grupoDasRegras,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

const EM_VARIAS_LINHAS = { apresentacaoDoTextoLivre: 'varias-linhas' };

const textoLivre = (outros: Parameters<typeof campoApresentado>[3] = {}): CampoApresentado =>
  campoApresentado('MOTIVO', 'Motivo', 'TEXTO', { formato: 'LIVRE', ...outros });

function formularioCom(campo: CampoApresentado, maximo?: number): FormularioDoCandidato {
  const restricoes = maximo === undefined ? [] : [{ tipo: 'TAMANHO_TEXTO' as const, maximo }];
  return {
    ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
    coleta: { itens: [campo], grupos: [] },
    regras: {
      paginas: [
        {
          codigo: CODIGO_DA_SECAO_DE_DADOS,
          itens: [itemDasRegras(campo.dadoCodigo, { restricoes })],
        },
      ],
    },
  };
}

describe('texto livre em várias linhas', () => {
  let cenario: CenarioDoFormularioDoCandidato;
  const area = (): HTMLTextAreaElement =>
    cenario.tela.querySelector('textarea') as HTMLTextAreaElement;
  const restantes = (): HTMLElement | null => cenario.tela.querySelector('[id$="-restantes"]');

  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
  });

  function escrever(texto: string): void {
    area().value = texto;
    area().dispatchEvent(new Event('input'));
    cenario.fixture.detectChanges();
  }

  async function esperarOFoco(): Promise<void> {
    cenario.fixture.detectChanges();
    await cenario.fixture.whenStable();
  }

  it('o texto livre vira uma área de várias linhas, obrigatória e sem corte do que se cola', () => {
    cenario.montar(formularioCom(textoLivre(), 2000), EM_VARIAS_LINHAS);

    expect(area().rows).toBe(8);
    expect(area().required).toBe(true);
    expect(area().getAttribute('aria-required')).toBe('true');
    expect(area().hasAttribute('maxlength')).toBe(false);
    expect(cenario.tela.querySelector(`label[for="${area().id}"]`)?.textContent).toContain(
      'Motivo',
    );
  });

  it('sem pedir várias linhas, o texto livre continua numa linha, sem contagem', () => {
    const tela = cenario.montar(formularioCom(textoLivre(), 2000));

    expect(tela.querySelector('textarea')).toBeNull();
    expect(tela.querySelector('input')).not.toBeNull();
    expect(restantes()).toBeNull();
  });

  it.each<[string, CodigoDoFormato]>([
    ['TEXTO', 'CPF'],
    ['TEXTO', 'EMAIL'],
    ['TEXTO', 'TELEFONE'],
    ['TEXTO', 'CEP'],
    ['TEXTO', 'NOME_PESSOA'],
    ['DATA', 'LIVRE'],
    ['NUMERO', 'LIVRE'],
  ])('o campo %s com formato %s continua numa linha', (tipo, formato) => {
    const campo = campoApresentado('DADO', 'Dado', tipo, { formato });
    const tela = cenario.montar(formularioCom(campo), EM_VARIAS_LINHAS);

    expect(tela.querySelector('textarea')).toBeNull();
    expect(tela.querySelector('input')).not.toBeNull();
  });

  it('o campo que pede confirmação continua numa linha', () => {
    const campo = textoLivre({ pedirConfirmacao: true });
    const tela = cenario.montar(formularioCom(campo), EM_VARIAS_LINHAS);

    expect(tela.querySelector('textarea')).toBeNull();
    expect(tela.querySelectorAll('input')).toHaveLength(2);
  });

  it('o campo de texto livre dentro de um grupo também vira área', () => {
    const base = FORMULARIO_COM_GRUPO_DA_FAMILIA;
    const tela = cenario.montar(
      {
        ...base,
        coleta: { itens: [], grupos: [{ ...base.coleta.grupos[0], subitens: [textoLivre()] }] },
        regras: {
          paginas: [
            {
              codigo: CODIGO_DA_SECAO_DE_DADOS,
              grupos: [grupoDasRegras('FAMILIA', [itemDasRegras('MOTIVO')])],
            },
          ],
        },
      },
      { ...EM_VARIAS_LINHAS, inicial: { grupos: { FAMILIA: [{ id: 'um', respostas: {} }] } } },
    );

    expect(tela.querySelector('[data-campo="FAMILIA.um.MOTIVO"] textarea')).not.toBeNull();
  });

  it('a resposta emitida mantém as quebras de linha', () => {
    cenario.montar(formularioCom(textoLivre()), EM_VARIAS_LINHAS);

    escrever('Primeiro parágrafo.\n\nSegundo parágrafo.');

    expect(cenario.respostasDaUltimaSimulacao()['MOTIVO']).toBe(
      'Primeiro parágrafo.\n\nSegundo parágrafo.',
    );
  });

  it('a tecla Enter fica com o navegador, para quebrar a linha', () => {
    cenario.montar(formularioCom(textoLivre()), EM_VARIAS_LINHAS);
    const tecla = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });

    area().dispatchEvent(tecla);

    expect(tecla.defaultPrevented).toBe(false);
    expect(area().closest('form')).toBeNull();
  });

  it('sem máximo declarado, não conta caracteres', () => {
    cenario.montar(formularioCom(textoLivre()), EM_VARIAS_LINHAS);

    escrever('Motivo.');

    expect(restantes()).toBeNull();
    expect(area().getAttribute('aria-describedby')).toBeNull();
  });

  it.each([
    ['o campo vazio', '', 'Caracteres restantes: 2.000 de 2.000.'],
    [
      'sem contar os espaços das pontas',
      `  ${'a'.repeat(1880)}\n\n`,
      'Caracteres restantes: 120 de 2.000.',
    ],
    ['no limite', 'a'.repeat(2000), 'Caracteres restantes: 0 de 2.000.'],
    ['acima do limite', 'a'.repeat(2005), 'Caracteres acima do limite: 5 (máximo de 2.000).'],
  ])('conta os caracteres que restam: %s', (_caso, texto, esperado) => {
    cenario.montar(formularioCom(textoLivre(), 2000), EM_VARIAS_LINHAS);

    escrever(texto);

    expect(restantes()?.textContent?.trim()).toBe(esperado);
  });

  it('a contagem descreve a área, sem ser anunciada a cada tecla', () => {
    cenario.montar(formularioCom(textoLivre(), 2000), EM_VARIAS_LINHAS);

    expect(area().getAttribute('aria-describedby')).toBe(restantes()?.id);
    expect(restantes()?.hasAttribute('aria-live')).toBe(false);
  });

  it('passar do máximo é anunciado enquanto se digita, uma vez só', () => {
    cenario.montar(formularioCom(textoLivre(), 2000), EM_VARIAS_LINHAS);
    const erro = (): Element | null => cenario.tela.querySelector('[id$="-erro"]');
    expect(erro()?.getAttribute('aria-live')).toBe('polite');

    escrever('a'.repeat(2000));
    expect(erro()?.textContent?.trim()).toBe('');
    escrever('a'.repeat(2001));
    const anunciado = erro()?.textContent;
    escrever('a'.repeat(2005));

    expect(anunciado).toContain('no máximo 2000 caracteres');
    expect(erro()?.textContent).toBe(anunciado);
  });

  it('a pendência leva o foco à área', async () => {
    const tela = cenario.montar(formularioCom(textoLivre()), EM_VARIAS_LINHAS);
    document.body.appendChild(tela);
    const { conferencia } = cenario.fixture.componentInstance;

    expect(conferencia.concluirTodas()).toBe(1);
    conferencia.irAPrimeiraPendencia();
    await esperarOFoco();

    expect(document.activeElement).toBe(area());
    expect(area().getAttribute('aria-invalid')).toBe('true');
    tela.remove();
  });

  it('a recusa do servidor leva o foco à área', async () => {
    const tela = cenario.montar(formularioCom(textoLivre()), EM_VARIAS_LINHAS);
    document.body.appendChild(tela);

    cenario.fixture.componentRef.setInput('errosDoServidor', [
      { campo: 'MOTIVO', mensagem: 'Explique melhor.' },
    ]);
    await esperarOFoco();

    expect(document.activeElement).toBe(area());
    expect(area().getAttribute('aria-invalid')).toBe('true');
    tela.remove();
  });
});
