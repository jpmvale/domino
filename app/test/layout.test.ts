import { describe, expect, it } from 'vitest';
import {
  applyMove,
  createMatch,
  createRng,
  jogadasLegais,
  opcoesDoModo,
  type Placement,
} from '@domino/rules';
import {
  FORMATOS,
  FORMATO_PADRAO,
  formatoParaProporcao,
  layoutDaMesa,
  percorrerLayout,
  type Formato,
  type Layout,
  type Retangulo,
} from '../src/layout';

/** Joga uma mão inteira ao acaso e devolve a mesa do fim dela. */
function maoAleatoria(seed: string, jogadores: number, abrem: boolean): Placement[] {
  let m = createMatch({
    matchId: seed, seed, playerIds: ['a', 'b', 'c', 'd'].slice(0, jogadores),
    options: { ...opcoesDoModo('MULTIPLO_DE_5'), carrocasAbrem: abrem, meta: 300 },
  });
  const rng = createRng(seed);
  while (m.mao.fase === 'JOGANDO' && m.endReason === null) {
    const legais = jogadasLegais(m, m.mao.vez!);
    const j = legais[rng.nextInt(legais.length)]!;
    const r = applyMove(m, { playerId: m.mao.vez!, mao: m.mao.numero, ...j });
    if (!r.ok) throw new Error(r.motivo);
    m = r.state;
  }
  return m.mao.mesa;
}

const sobrepoe = (a: Retangulo, b: Retangulo) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Quanto o retângulo passa da área útil, em meias-unidades (0 = cabe). */
const excesso = (r: Retangulo, f: Formato) =>
  Math.max(0, -f.meiaLargura - r.x, r.x + r.w - f.meiaLargura, -f.meiaAltura - r.y, r.y + r.h - f.meiaAltura);

/** Algum par de pedras se cruza? */
function temSobreposicao(pedras: readonly Retangulo[]): boolean {
  for (let a = 0; a < pedras.length; a++) {
    for (let b = a + 1; b < pedras.length; b++) if (sobrepoe(pedras[a]!, pedras[b]!)) return true;
  }
  return false;
}

// 2.400 mãos: 2, 3 e 4 jogadores, metade com carroças abrindo, 400 em cada formato.
const MAOS = 2400;
const amostra = Array.from({ length: MAOS }, (_, i) => {
  const abrem = i % 2 === 0;
  return { seed: `lay-${i}`, abrem, formato: FORMATOS[i % FORMATOS.length]!, mesa: maoAleatoria(`lay-${i}`, 2 + (i % 3), abrem) };
});

describe('layout da mesa', () => {
  // Como a pedra jogada não muda de lugar (teste de estabilidade, abaixo), a
  // mesa do fim da mão sem nenhum par cruzado garante todos os estados
  // intermediários: cada um deles é um pedaço dela.
  it('nenhuma pedra fica por cima de outra, em 2.400 mãos', () => {
    const ruins: string[] = [];
    let pedras = 0; let fora = 0; let excessoMaximo = 0; let remendos = 0;
    for (const { seed, abrem, formato, mesa } of amostra) {
      const l = layoutDaMesa(mesa, { ...formato, carrocasAbrem: abrem });
      if (l.pedras.length !== mesa.length || temSobreposicao(l.pedras)) {
        ruins.push(`${seed}@${formato.meiaLargura}x${formato.meiaAltura}`);
      }
      remendos += l.remendos;
      for (const p of l.pedras) {
        pedras++;
        const e = excesso(p, formato);
        if (e > 0) { fora++; excessoMaximo = Math.max(excessoMaximo, e); }
      }
    }
    expect(ruins).toEqual([]);
    // Tetos com folga sobre o medido (fora do formato 1,4–2,7% das pedras, com
    // excesso máximo de 7–9 meias-unidades; remendos em ~3% das mãos). Sair do
    // formato e remendar são as saídas de último caso para não sobrepor: se
    // crescerem, a geometria piorou.
    expect(fora / pedras).toBeLessThan(0.05);
    expect(excessoMaximo).toBeLessThanOrEqual(12);
    expect(remendos / MAOS).toBeLessThan(0.08);
  }, 30_000);

  it('a cada jogada, a mesa segue inteira e os alvos caem em lugar vago', () => {
    const ruins: string[] = [];
    let pontas = 0; let semComum = 0; let semCarroca = 0;
    for (let i = 0; i < MAOS; i += 5) {
      const { seed, abrem, formato, mesa } = amostra[i]!;
      let ruim = false;
      percorrerLayout(mesa, { ...formato, carrocasAbrem: abrem }, (l, quantas) => {
        if (l.pedras.length !== quantas) ruim = true;
        const nova = l.pedras[l.pedras.length - 1]!;
        if (l.pedras.some((p) => p !== nova && sobrepoe(p, nova))) ruim = true;
        for (const s of l.saidas) {
          pontas++;
          if (!s.comum.limpo) semComum++;
          if (!s.carroca.limpo) semCarroca++;
          // O fantasma do alvo nunca aponta para cima de uma pedra.
          if (l.pedras.some((p) => sobrepoe(p, s.comum) || sobrepoe(p, s.carroca))) ruim = true;
        }
      });
      if (ruim) ruins.push(`${seed}@${formato.meiaLargura}x${formato.meiaAltura}`);
    }
    expect(ruins).toEqual([]);
    // Pontas sem encaixe de face inteira, medido: comum 0,6–0,9%, carroça 3,9–6,1%.
    expect(semComum / pontas).toBeLessThan(0.025);
    expect(semCarroca / pontas).toBeLessThan(0.10);
  }, 30_000);

  it('pedra jogada não muda de lugar: o layout de um prefixo é prefixo do layout', () => {
    for (let i = 0; i < 90; i++) {
      const { abrem, formato, mesa } = amostra[i * 7]!;
      const op = { ...formato, carrocasAbrem: abrem };
      const fim = layoutDaMesa(mesa, op).pedras;
      for (const k of [1, Math.ceil(mesa.length / 3), Math.ceil((2 * mesa.length) / 3), mesa.length - 1]) {
        if (k < 1 || k >= mesa.length) continue;
        expect(layoutDaMesa(mesa.slice(0, k), op).pedras).toEqual(fim.slice(0, k));
      }
    }
  });

  it('o mesmo estado, no mesmo formato, desenha sempre a mesma mesa', () => {
    for (const { abrem, formato, mesa } of amostra.slice(0, 24)) {
      const op = { ...formato, carrocasAbrem: abrem };
      const a = layoutDaMesa(mesa, op);
      expect(layoutDaMesa(mesa, op)).toEqual(a);
      // O passo a passo chega no mesmo desenho que a conta direta.
      let ultimo: Layout | null = null;
      percorrerLayout(mesa, op, (l) => { ultimo = l; });
      expect(ultimo).toEqual(a);
    }
  });

  it('a caixa do layout contém as pedras e os lugares das próximas', () => {
    for (const { abrem, formato, mesa } of amostra.slice(0, 60)) {
      const l = layoutDaMesa(mesa.slice(0, 9), { ...formato, carrocasAbrem: abrem });
      for (const r of [...l.pedras, ...l.saidas.flatMap((s) => [s.comum, s.carroca])]) {
        expect(r.x).toBeGreaterThanOrEqual(l.minX);
        expect(r.y).toBeGreaterThanOrEqual(l.minY);
        expect(r.x + r.w).toBeLessThanOrEqual(l.maxX);
        expect(r.y + r.h).toBeLessThanOrEqual(l.maxY);
      }
    }
  });

  it('mesa vazia e primeira pedra', () => {
    const vazia = layoutDaMesa([]);
    expect(vazia.pedras).toEqual([]);
    expect(vazia.formato).toEqual(FORMATO_PADRAO);
    const uma = layoutDaMesa(amostra[0]!.mesa.slice(0, 1));
    expect(uma.pedras).toHaveLength(1);
    expect(uma.saidas.length).toBeGreaterThanOrEqual(2);
  });

  it('o formato segue a proporção do feltro, com histerese na fronteira', () => {
    expect(formatoParaProporcao(330 / 520)).toEqual({ meiaLargura: 11, meiaAltura: 20 });
    expect(formatoParaProporcao(1)).toEqual(FORMATO_PADRAO);
    expect(formatoParaProporcao(1000 / 400)).toEqual({ meiaLargura: 23, meiaAltura: 10 });
    expect(formatoParaProporcao(Number.NaN)).toEqual(FORMATO_PADRAO);
    // Do mais em pé ao mais largo, sem pular faixa.
    const larguras = [0.4, 0.7, 1, 1.4, 1.9, 3].map((r) => formatoParaProporcao(r).meiaLargura);
    expect(larguras).toEqual(FORMATOS.map((f) => f.meiaLargura));
    // Logo depois da fronteira, quem já estava num formato fica nele.
    const emPe = formatoParaProporcao(0.6);
    expect(formatoParaProporcao(0.66, emPe)).toEqual(emPe);
    expect(formatoParaProporcao(0.66)).not.toEqual(emPe);
    expect(formatoParaProporcao(0.8, emPe)).not.toEqual(emPe);
  });
});
