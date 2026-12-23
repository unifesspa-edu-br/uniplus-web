import axe from 'axe-core';
import { beforeEach, describe, expect, it } from 'vitest';

import { CONFIRMADO, arquivo, CenarioDoEnvio } from './envio-do-documento.testing';

describe('Situação e remoção de arquivo de documento exigido', () => {
  let cenario: CenarioDoEnvio;
  let envio: CenarioDoEnvio['envio'];
  let montar: CenarioDoEnvio['montar'];
  let escolher: CenarioDoEnvio['escolher'];

  beforeEach(() => {
    cenario = new CenarioDoEnvio();
    envio = cenario.envio;
    montar = cenario.montar.bind(cenario);
    escolher = cenario.escolher.bind(cenario);
  });

  it('remove o arquivo enviado pela API e avisa quem hospeda', async () => {
    const tela = montar();
    envio.arquivos.set([CONFIRMADO]);
    cenario.fixture.detectChanges();

    (tela.querySelector('button[aria-label^="Remover"]') as HTMLButtonElement).click();
    await cenario.fixture.whenStable();
    cenario.fixture.detectChanges();

    expect(envio.remover).toHaveBeenCalledWith('arquivo-1');
    expect(tela.querySelector('.uni-uploader__item')).toBeNull();
  });

  it('mantém o arquivo sem remoção até a avaliação trazer a retirada pendente', async () => {
    const tela = montar({ arquivos: [CONFIRMADO] });
    (tela.querySelector('button[aria-label^="Remover"]') as HTMLButtonElement).click();
    await cenario.fixture.whenStable();
    cenario.fixture.detectChanges();
    expect(tela.querySelector('.uni-uploader__item')).not.toBeNull();
    expect(tela.querySelector('button[aria-label^="Remover"]')).toBeNull();
    cenario.fixture.componentRef.setInput('arquivos', [
      {
        ...CONFIRMADO,
        retiradoNaCorrecaoPendente: true,
        acoes: { podeRemover: false },
      },
    ]);
    cenario.fixture.detectChanges();
    expect(tela.textContent).toContain('Retirado: continua valendo');
    cenario.fixture.componentRef.setInput('arquivos', []);
    cenario.fixture.detectChanges();
    expect(tela.querySelector('.uni-uploader__item')).toBeNull();
  });

  it.each(['VERIFICADO', 'EM_VERIFICACAO'] as const)(
    'apresenta a retirada pendente de arquivo %s',
    (situacao) => {
      const tela = montar({
        arquivos: [
          {
            ...CONFIRMADO,
            situacao,
            retiradoNaCorrecaoPendente: true,
            acoes: { podeRemover: false },
          },
        ],
      });
      const texto = 'Retirado: continua valendo até você enviar a inscrição de novo.';
      expect(tela.textContent).toContain(texto);
      expect(tela.querySelector('[role="status"]')?.textContent).toContain(`Arquivo 1: ${texto}`);
      expect(tela.querySelector('button[aria-label^="Remover"]')).toBeNull();
      expect(!!tela.querySelector('button[aria-label^="Baixar"]')).toBe(situacao === 'VERIFICADO');
      expect(tela.querySelector('[role="progressbar"]')).toBeNull();
    },
  );

  it('mantém a remoção indisponível se a avaliação mudar durante o pedido', async () => {
    let concluir: (resultado: { ok: true }) => void = () => undefined;
    envio.remover.mockImplementationOnce(() => new Promise((resolve) => (concluir = resolve)));
    const tela = montar({ arquivos: [CONFIRMADO] });
    (tela.querySelector('button[aria-label^="Remover"]') as HTMLButtonElement).click();
    cenario.fixture.componentRef.setInput('arquivos', [{ ...CONFIRMADO }]);
    cenario.fixture.detectChanges();
    expect(tela.querySelector('button[aria-label^="Remover"]')).toBeNull();
    concluir({ ok: true });
    await cenario.fixture.whenStable();
    cenario.fixture.detectChanges();
    expect(tela.querySelector('button[aria-label^="Remover"]')).toBeNull();
    cenario.fixture.componentRef.setInput('arquivos', [
      { ...CONFIRMADO, retiradoNaCorrecaoPendente: true, acoes: { podeRemover: false } },
    ]);
    cenario.fixture.detectChanges();
    expect(tela.textContent).toContain('Retirado: continua valendo');
    expect(tela.querySelector('button[aria-label^="Remover"]')).toBeNull();
  });

  it('não oferece Remover enquanto a gravação ou o envio da inscrição está em curso', () => {
    const tela = montar({ arquivos: [CONFIRMADO], podeEnviar: false });
    expect(tela.querySelector('button[aria-label^="Remover"]')).toBeNull();
    cenario.fixture.componentRef.setInput('podeEnviar', true);
    cenario.fixture.detectChanges();
    expect(tela.querySelector('button[aria-label^="Remover"]')).not.toBeNull();
  });

  it('mantém a apresentação de um arquivo verificado comum', () => {
    const tela = montar({ arquivos: [CONFIRMADO] });
    expect(tela.textContent).toContain('Envio concluído');
    expect(tela.querySelector('button[aria-label^="Remover"]')).not.toBeNull();
  });

  it('identifica por texto o arquivo novo ainda não enviado', () => {
    const tela = montar({ arquivos: [{ ...CONFIRMADO, daCorrecaoPendente: true }] });
    const texto = 'Novo: só vale depois que você enviar a inscrição de novo.';
    expect(tela.textContent).toContain(texto);
    expect(tela.querySelector('[role="status"]')?.textContent).toContain(texto);
    expect(tela.querySelector('button[aria-label^="Remover"]')).not.toBeNull();
  });

  it('restaura o foco ao remover um arquivo novo verificado', async () => {
    let concluir: () => void = () => undefined;
    envio.remover.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          concluir = () => {
            envio.arquivos.set([]);
            resolve({ ok: true });
          };
        }),
    );
    const novo = { ...CONFIRMADO, daCorrecaoPendente: true };
    envio.arquivos.set([novo]);
    const tela = montar();
    document.body.appendChild(tela);
    const remover = tela.querySelector<HTMLButtonElement>('button[aria-label^="Remover"]');
    remover?.focus();
    remover?.click();
    cenario.fixture.detectChanges();
    await cenario.fixture.whenStable();
    concluir();
    await cenario.fixture.whenStable();
    cenario.fixture.detectChanges();
    await cenario.fixture.whenStable();
    expect(tela.querySelector('.uni-uploader__item')).toBeNull();
    expect(document.activeElement).toBe(tela.querySelector('.uni-uploader__drop'));
    tela.remove();
  });

  it.each([
    'PENDENTE',
    'EM_VERIFICACAO',
    'RECUSADO',
    'REENVIO_NECESSARIO',
    'SUBSTITUIDO',
    'RETIRADO',
  ] as const)('mantém a situação %s do arquivo novo', (situacao) => {
    const tela = montar({
      arquivos: [
        {
          ...CONFIRMADO,
          situacao,
          mensagem: 'Aguarde ou confira a recusa.',
          daCorrecaoPendente: true,
        },
      ],
    });
    expect(tela.textContent).not.toContain('Novo: só vale depois');
    expect(tela.querySelector('button[aria-label^="Remover"]')).not.toBeNull();
    if (
      situacao === 'EM_VERIFICACAO' ||
      situacao === 'RECUSADO' ||
      situacao === 'REENVIO_NECESSARIO'
    ) {
      expect(tela.textContent).toContain('Aguarde ou confira a recusa.');
    }
  });

  it('não oferece remover quando a API não permite', () => {
    const tela = montar({ arquivos: [{ ...CONFIRMADO, acoes: { podeRemover: false } }] });

    expect(tela.querySelector('button[aria-label^="Remover"]')).toBeNull();
    expect((tela.querySelector('input[type="file"]') as HTMLInputElement).disabled).toBe(false);
  });

  it.each(['SUBSTITUIDO', 'RETIRADO'] as const)('respeita a ação recebida para %s', (situacao) => {
    const tela = montar({ arquivos: [{ ...CONFIRMADO, situacao }] });
    expect(tela.querySelector('button[aria-label^="Remover"]')).not.toBeNull();
  });

  it('a avaliação refeita prevalece sobre as ações do arquivo confirmado', () => {
    envio.arquivos.set([CONFIRMADO]);
    const tela = montar();
    expect(tela.querySelector('button[aria-label^="Remover"]')).not.toBeNull();

    cenario.fixture.componentRef.setInput('arquivos', [
      { ...CONFIRMADO, acoes: { podeRemover: false } },
    ]);
    cenario.fixture.detectChanges();
    expect(tela.querySelector('button[aria-label^="Remover"]')).toBeNull();
  });

  it('com a inscrição sendo enviada, não deixa enviar', () => {
    const tela = montar({ podeEnviar: false });

    expect((tela.querySelector('input[type="file"]') as HTMLInputElement).disabled).toBe(true);
  });

  it('com mínimo acima de 1, diz quantos arquivos enviar e liga a dica ao campo', () => {
    const tela = montar({ quantidadeMinima: 2 });

    const dica = tela.querySelector('.envio-do-documento__dica') as HTMLElement;
    expect(dica.textContent).toContain('Envie 2 arquivos');
    expect(
      (tela.querySelector('input[type="file"]') as HTMLInputElement).getAttribute(
        'aria-describedby',
      ),
    ).toContain(dica.id);
  });

  it('escreve a situação da exigência quando a avaliação a informa', () => {
    const tela = montar({ situacao: { rotulo: 'Pendente', variante: 'warning', atendido: false } });

    expect(tela.querySelector('ui-tag')?.textContent?.trim()).toBe('Pendente');
  });

  it('não tem violação de acessibilidade com o arquivo enviado, a situação e a dica', async () => {
    document.body.appendChild(
      montar({
        situacao: { rotulo: 'Pendente', variante: 'warning', atendido: false },
        quantidadeMinima: 2,
      }),
    );
    await escolher(arquivo('laudo.pdf'));

    // O contraste depende dos estilos globais do design system, que o teste de unidade não carrega.
    const resultado = await axe.run(cenario.fixture.nativeElement, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      rules: { 'color-contrast': { enabled: false } },
    });

    expect(resultado.violations.map((v) => v.id)).toEqual([]);
    cenario.fixture.nativeElement.remove();
  });

  it.each(['a inscrição', 'o formulário'] as const)(
    'nos três textos sobre quando o arquivo vale, fala de %s',
    (oQueSeEnvia) => {
      envio.oQueSeEnvia = oQueSeEnvia;
      const retirado = { ...CONFIRMADO, arquivoId: 'arquivo-2', retiradoNaCorrecaoPendente: true };
      const tela = montar({
        arquivos: [{ ...CONFIRMADO, daCorrecaoPendente: true }, retirado],
        soValeNoReenvio: true,
      });

      expect(tela.textContent).toContain(
        `Novo: só vale depois que você enviar ${oQueSeEnvia} de novo.`,
      );
      expect(tela.textContent).toContain(
        `Retirado: continua valendo até você enviar ${oQueSeEnvia} de novo.`,
      );
      expect(tela.textContent).toContain(
        `O arquivo só vale depois que você enviar ${oQueSeEnvia} de novo.`,
      );
    },
  );
});
