import type { CertamePublicadoDto } from '@uniplus/shared-data/selecao';
import { API_URL } from './backend-real';

export async function lerCertame(processoId: string): Promise<CertamePublicadoDto> {
  const resposta = await fetch(`${API_URL}/api/selecao/certames/${processoId}`, {
    headers: { Accept: 'application/vnd.uniplus.certame.v1+json' },
  });
  const certame = (await resposta.json()) as CertamePublicadoDto;
  if (Number.isNaN(Date.parse(certame.periodo?.fim ?? ''))) {
    throw new Error(
      `O certame ${processoId} não publica o fim do período de inscrição (${resposta.status}).`,
    );
  }
  return certame;
}

export async function fimDaInscricao(processoId: string): Promise<number> {
  const certame = await lerCertame(processoId);
  return Date.parse(certame.periodo.fim);
}

export function periodoDaClassificacao(certame: CertamePublicadoDto):
  | {
      inicio: number;
      fim: number;
    }
  | undefined {
  const fase = certame.cronogramaFases?.find((item) => item.codigo === 'CLASSIFICACAO');
  if (!fase) return undefined;
  const inicio = Date.parse(fase.inicio ?? '');
  const fim = Date.parse(fase.fim ?? '');
  if (Number.isNaN(inicio) || Number.isNaN(fim)) {
    return undefined;
  }
  return { inicio, fim };
}

export function faseAbertaComFolga(
  periodo: { inicio: number; fim: number },
  agora: number,
  folgaEmMinutos: number,
): boolean {
  return periodo.inicio <= agora && agora + folgaEmMinutos * 60_000 <= periodo.fim;
}

export async function aguardarFimDaInscricao(processoId: string): Promise<void> {
  const falta = (await fimDaInscricao(processoId)) - Date.now() + 2_000;
  if (falta > 0) await new Promise((resolver) => setTimeout(resolver, falta));
}
