import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ok } from '../testes';
import {
  abrir,
  assentar,
  botao,
  escolherArquivo,
  leitura,
  presente,
  reiniciarDuplas,
} from './perfil-detalhe.testing';
import { perfilDoDetalhe } from './perfis.testing';

const ARQUIVO_INVALIDO = new File(['texto'], 'anotacoes.txt', { type: 'text/plain' });
const ERRO_DO_ARQUIVO = 'Este arquivo não está em um formato aceito. Envie um arquivo em PDF.';
const PERFIL_A = () => ok(perfilDoDetalhe());
const PERFIL_B = () => ok(perfilDoDetalhe({ id: 'p2', nome: 'Avaliador de recursos' }));

type Pagina = Awaited<ReturnType<typeof abrir>>;

async function abrirAProposta(pagina: Pagina): Promise<HTMLElement> {
  presente(botao(pagina.host, 'Propor nova versão')).click();
  await assentar(pagina.fixture);
  return presente(pagina.host.querySelector<HTMLElement>('cfg-perfil-formulario'));
}

async function trocarParaB(pagina: Pagina): Promise<void> {
  leitura.mockReturnValue(of(PERFIL_B()));
  pagina.fixture.componentRef.setInput('id', 'p2');
  await assentar(pagina.fixture);
  await assentar(pagina.fixture);
}

const campoDeArquivo = (formulario: HTMLElement): HTMLElement =>
  presente(formulario.querySelector<HTMLElement>('ui-file-upload'));

describe('PerfilDetalhePage: arquivo da proposta ao trocar de perfil', () => {
  beforeEach(reiniciarDuplas);

  it('a proposta de B abre sem a mensagem de erro nem o estado inválido do arquivo de A', async () => {
    const pagina = await abrir(PERFIL_A());
    const formularioA = await abrirAProposta(pagina);
    await escolherArquivo(pagina.fixture, 'cfg-perfil-formulario', ARQUIVO_INVALIDO);
    const campoA = campoDeArquivo(formularioA);
    expect(campoA.textContent).toContain(ERRO_DO_ARQUIVO);
    expect(campoA.textContent).toContain('com erro');
    expect(
      campoA.querySelector<HTMLInputElement>('input[type="file"]')?.getAttribute('aria-invalid'),
    ).toBe('true');

    await trocarParaB(pagina);
    const campoB = campoDeArquivo(await abrirAProposta(pagina));

    expect(campoB.textContent).not.toContain(ERRO_DO_ARQUIVO);
    expect(campoB.querySelector('[role="alert"]')).toBeNull();
    expect(campoB.querySelector('.field__error')).toBeNull();
    expect(campoB.textContent).not.toContain('com erro');
    expect(
      campoB.querySelector<HTMLInputElement>('input[type="file"]')?.getAttribute('aria-invalid'),
    ).toBeNull();
  });

  it('depois da troca, o erro do arquivo escolhido em B continua aparecendo e sendo anunciado', async () => {
    const pagina = await abrir(PERFIL_A());
    await abrirAProposta(pagina);
    await escolherArquivo(pagina.fixture, 'cfg-perfil-formulario', ARQUIVO_INVALIDO);
    await trocarParaB(pagina);
    const formularioB = await abrirAProposta(pagina);

    await escolherArquivo(pagina.fixture, 'cfg-perfil-formulario', ARQUIVO_INVALIDO);
    const campoB = campoDeArquivo(formularioB);

    expect(campoB.textContent).toContain(ERRO_DO_ARQUIVO);
    expect(campoB.textContent).toContain('com erro');
    expect(campoB.querySelector('[role="alert"]')?.textContent).toContain(ERRO_DO_ARQUIVO);
    expect(
      campoB.querySelector<HTMLInputElement>('input[type="file"]')?.getAttribute('aria-invalid'),
    ).toBe('true');
  });
});
