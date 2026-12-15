/**
 * Onde cada pedra fica na mesa desenhada.
 *
 * A regra (o que encosta em quê) é do motor; aqui é só geometria. A mesa é
 * desenhada em meias-unidades: uma pedra deitada ocupa 4×2, em pé 2×4, e a
 * carroça fica atravessada na fila, como manda o costume.
 *
 * Cada braço anda reto enquanto pode e faz a curva quando chega na beirada ou
 * em outra pedra. Toda pedra encosta na anterior de face inteira, pelo número
 * que casa: ou segue reto, ou dobra em L (a metade que casa fica na frente e o
 * resto vira), ou pendura de lado na última metade.
 *
 * O lugar de cada pedra é escolhido por custo, olhando à frente: um braço não
 * entra num beco onde a próxima pedra não cabe, não fecha a saída de outro
 * braço e não para onde uma carroça não teria como atravessar. É isso que
 * mantém a mesa sem pedra por cima de pedra mesmo com várias carroças abertas.
 *
 * Determinístico e estável: o mesmo estado, com o mesmo formato, desenha
 * sempre a mesma mesa, e a pedra já jogada não sai do lugar quando entra a
 * próxima (o lugar de cada uma só depende das anteriores).
 *
 * O formato (meia largura × meia altura da área útil) é escolhido pela
 * PROPORÇÃO do feltro de quem olha, não pelo aparelho: num feltro em pé a fila
 * dobra mais cedo e ocupa a altura; num feltro largo, estende. Largura fixa
 * deixava a mesa minúscula no celular, com metade do feltro vazia. Então todo
 * mundo com a mesma proporção de feltro vê a mesma fila no mesmo lugar; entre
 * proporções diferentes, o encaixe é o mesmo e muda só onde a fila dobra.
 */

import type { Placement, Slot } from '@domino/rules';

export interface Dir { dx: number; dy: number }

const R: Dir = { dx: 1, dy: 0 };
const L: Dir = { dx: -1, dy: 0 };

const neg = (d: Dir): Dir => ({ dx: -d.dx, dy: -d.dy });
/** Um quarto de volta no sentido horário, na tela (y cresce para baixo). */
const perp = (d: Dir): Dir => ({ dx: -d.dy, dy: d.dx });

interface Ponto { x: number; y: number }
const mais = (p: Ponto, d: Dir, k: number): Ponto => ({ x: p.x + d.dx * k, y: p.y + d.dy * k });

export interface Retangulo { x: number; y: number; w: number; h: number }

/** Uma pedra desenhada: retângulo em meias-unidades e o que mostra em cada metade. */
export interface PedraDesenhada extends Retangulo {
  idx: number;
  tileId: string;
  /** Número na metade de cima/esquerda e na de baixo/direita. */
  primeiro: number;
  segundo: number;
  vertical: boolean;
}

/** Onde a próxima pedra cairia numa ponta: o fantasma do alvo. */
export interface Lugar extends Retangulo {
  vertical: boolean;
  /** O número que encosta fica na metade de cima/esquerda (senão, na outra). */
  entradaPrimeiro: boolean;
  /** Encosta de face inteira na ponta (o normal). Falso só no remendo. */
  limpo: boolean;
  /** Cabe inteira dentro do formato. */
  dentro: boolean;
}

/** Uma ponta aberta: de onde sai a próxima pedra e onde ela cairia. */
export interface Saida {
  endId: string;
  x: number;
  y: number;
  dir: Dir;
  /** O número exposto na ponta. */
  valor: number;
  /** Onde cairia uma pedra comum. */
  comum: Lugar;
  /** Onde cairia uma carroça (atravessada). */
  carroca: Lugar;
}

/** A área útil da mesa, centrada na primeira pedra, em meias-unidades. */
export interface Formato {
  meiaLargura: number;
  meiaAltura: number;
}

export interface OpcoesDoLayout extends Formato {
  /**
   * Se as carroças abrem as laterais nesta partida. Com isso os braços guardam
   * lugar para os dois lados de uma carroça futura. Sem informar, vale o que a
   * própria mesa mostra (passa a valer quando a primeira carroça abre).
   */
  carrocasAbrem?: boolean;
}

export interface Layout {
  pedras: PedraDesenhada[];
  saidas: Saida[];
  /** Caixa que contém as pedras e os lugares das próximas. */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  formato: Formato;
  /** Pedras que não acharam encaixe de face inteira. O esperado é zero. */
  remendos: number;
}

/** Meia largura do formato padrão, em meias-unidades. ~7 pedras de ponta a ponta. */
export const LARGURA = 15;

/** Quantas pedras à frente um braço olha antes de escolher para onde ir. */
export const CURVA = 3;

export const FORMATO_PADRAO: Formato = { meiaLargura: LARGURA, meiaAltura: 14 };

/**
 * Os formatos, do feltro mais em pé ao mais largo. Todos têm área parecida
 * (cabe uma mão inteira com braços abertos); muda a proporção. São poucos e
 * discretos de propósito: a mesa não se rearruma a cada pixel de
 * redimensionamento, só quando a proporção muda de faixa.
 */
export const FORMATOS: readonly (Formato & { ate: number })[] = [
  { meiaLargura: 11, meiaAltura: 20, ate: 0.64 },
  { meiaLargura: 13, meiaAltura: 17, ate: 0.88 },
  { meiaLargura: 15, meiaAltura: 14, ate: 1.22 },
  { meiaLargura: 17, meiaAltura: 12, ate: 1.62 },
  { meiaLargura: 20, meiaAltura: 11, ate: 2.15 },
  { meiaLargura: 23, meiaAltura: 10, ate: Infinity },
];

/**
 * O formato para um feltro de proporção `largura / altura`. `atual` dá
 * histerese: perto da fronteira entre dois formatos, fica o que já estava
 * (a barra do navegador some e volta no celular e muda a altura um pouco).
 */
export function formatoParaProporcao(proporcao: number, atual?: Formato): Formato {
  const r = Number.isFinite(proporcao) && proporcao > 0 ? proporcao : 1;
  const i = FORMATOS.findIndex((f) => r <= f.ate);
  if (atual) {
    const j = FORMATOS.findIndex((f) => f.meiaLargura === atual.meiaLargura && f.meiaAltura === atual.meiaAltura);
    if (j >= 0 && j !== i) {
      const de = j === 0 ? 0 : FORMATOS[j - 1]!.ate;
      const ate = FORMATOS[j]!.ate;
      if (r > de * 0.93 && r <= ate * 1.07) return paraFormato(FORMATOS[j]!);
    }
  }
  return paraFormato(FORMATOS[i]!);
}

const paraFormato = (f: Formato): Formato => ({ meiaLargura: f.meiaLargura, meiaAltura: f.meiaAltura });

// ---------------------------------------------------------------------------

/** Lado da grade de ocupação. Cabe com sobra a fila mais comprida possível. */
const T = 256;
const OFF = T / 2;
/** Marca na grade da fila imaginada ao olhar à frente. */
const TEMP = 255;
/** Marca na grade da pedra candidata enquanto se mede o que ela causa. */
const CAND = 254;

// Custos. A ordem de grandeza é o que importa: sobrepor é proibido; depois,
// do pior para o melhor: fechar uma ponta, sair do formato, deixar uma ponta
// sem lugar para carroça, apertar, encostar em vizinho, fazer curva.
const C_BECO = [3000, 500, 100, 0] as const; // por profundidade livre à frente
const C_APERTO = [240, 120, 40, 0] as const; // idem, sem encostar em vizinho
const C_RETA = [250, 100, 0] as const; // pista reta livre à frente de outra ponta
const C_SEM_CARROCA = 1500;
// Ponta morta: nem saindo do formato sobra encaixe de face inteira. Custa bem
// mais que sair do formato; senão o braço da beirada, para não sair, fechava
// a ponta de outro, e a pedra seguinte dali ficava de meia face ou solta.
const C_MORTA = 9000;
const C_CARROCA_MORTA = 2500;
const C_CARROCA_APERTADA = 1500;
const C_FORA = 800;
const C_FORA_POR_UNIDADE = 200;
const C_CONTATO = 70;
const C_L = 40;
const C_PENDURADA = 50;
const C_CARROCA_DE_LADO = 60;
const C_CONTRA_MAO = 25;
const C_REMENDO = 20000;
/** Distância a partir da qual uma pedra nova não muda o futuro de uma ponta. */
const ALCANCE = 4 * CURVA + 3;

interface Ponta { p: Ponto; d: Dir; lados: boolean }
interface SaidaInterna extends Ponta {
  endId: string;
  /** Pedra dona da ponta. */
  idx: number;
  valor: number;
  /** Custo de saúde da ponta no estado atual (0 = livre e folgada). */
  custo: number;
}
interface Cand { r: Retangulo; s: Ponto; c: Dir; forma: number }
interface Escolha { cand: Cand; custo: number; limpo: boolean }

/** Retângulo de uma pedra que começa em `s` e anda em `c`. */
function retangulo(s: Ponto, c: Dir, comprimento: number, meia: number): Retangulo {
  const fim = mais(s, c, comprimento);
  const p = perp(c);
  const a = mais(s, p, meia);
  const b = mais(fim, p, -meia);
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

/**
 * Os encaixes de face inteira numa ponta, do preferido ao menos preferido.
 * Na dúvida a curva é sempre no sentido horário: com todos os braços girando
 * para o mesmo lado, a mesa vira um cata-vento e os braços não se cruzam.
 */
function candidatos(e: Ponta, carroca: boolean): Cand[] {
  const { p, d } = e;
  const h = perp(d);
  const a = neg(h);
  const out: Cand[] = [];
  if (carroca) {
    out.push({ s: p, c: d, r: retangulo(p, d, 2, 2), forma: 0 });
    if (e.lados) {
      // Na curva, a carroça atravessa o novo sentido, centrada na última metade.
      for (const [c, extra] of [[h, 0], [a, C_CONTRA_MAO]] as const) {
        const s = mais(mais(p, d, -1), c, 1);
        out.push({ s, c, r: retangulo(s, c, 2, 2), forma: C_CARROCA_DE_LADO + extra });
      }
    }
    return out;
  }
  out.push({ s: p, c: d, r: retangulo(p, d, 4, 1), forma: 0 });
  // Em L: a metade que casa fica de frente para a ponta e o resto dobra.
  for (const [c, extra] of [[h, 0], [a, C_CONTRA_MAO]] as const) {
    const s = mais(mais(p, d, 1), c, -1);
    out.push({ s, c, r: retangulo(s, c, 4, 1), forma: C_L + extra });
  }
  if (e.lados) {
    // Pendurada: a metade que casa encosta no lado da última metade.
    for (const [c, extra] of [[h, 0], [a, C_CONTRA_MAO]] as const) {
      const s = mais(mais(p, d, -1), c, 1);
      out.push({ s, c, r: retangulo(s, c, 4, 1), forma: C_PENDURADA + extra });
    }
  }
  return out;
}

/** Encaixes de meia face: só quando não sobra nenhum de face inteira. */
function remendos(e: Ponta, carroca: boolean): Cand[] {
  const { p, d } = e;
  const h = perp(d);
  const out: Cand[] = [];
  const comp = carroca ? 2 : 4;
  const meia = carroca ? 2 : 1;
  for (const k of carroca ? [1, -1, 2, -2] : [1, -1]) {
    const s = mais(p, h, k);
    out.push({ s, c: d, r: retangulo(s, d, comp, meia), forma: 10 * Math.abs(k) });
  }
  for (const c of [h, neg(h)]) {
    for (const s of carroca
      ? [mais(mais(p, d, -2), c, 1), mais(p, c, 1)]
      : [mais(p, d, 1), mais(mais(p, d, 1), c, -2), mais(p, c, 1), mais(mais(p, d, -2), c, 1)]) {
      out.push({ s, c, r: retangulo(s, c, comp, meia), forma: 40 });
    }
  }
  return out;
}

function criarTracado(opcoes: OpcoesDoLayout) {
  const bx = Math.max(6, Math.round(opcoes.meiaLargura));
  const by = Math.max(6, Math.round(opcoes.meiaAltura));
  const formato: Formato = { meiaLargura: bx, meiaAltura: by };
  let abrem = opcoes.carrocasAbrem ?? false;

  const G = new Uint8Array(T * T);
  const pedras: PedraDesenhada[] = [];
  const abertas = new Map<string, SaidaInterna>();
  /** Por número: quantas pedras comuns com ele já saíram, e se a carroça saiu. */
  const comunsNaMesa = [0, 0, 0, 0, 0, 0, 0];
  const carrocaNaMesa = [false, false, false, false, false, false, false];
  let nRemendos = 0;

  const livre = (r: Retangulo): boolean => {
    if (r.x < -OFF || r.y < -OFF || r.x + r.w > OFF || r.y + r.h > OFF) return false;
    for (let y = r.y; y < r.y + r.h; y++) {
      const base = (y + OFF) * T + OFF;
      for (let x = r.x; x < r.x + r.w; x++) if (G[base + x] !== 0) return false;
    }
    return true;
  };
  const pintar = (r: Retangulo, v: number): void => {
    for (let y = r.y; y < r.y + r.h; y++) {
      const base = (y + OFF) * T + OFF;
      for (let x = r.x; x < r.x + r.w; x++) G[base + x] = v;
    }
  };
  const dentro = (r: Retangulo): boolean =>
    r.x >= -bx && r.x + r.w <= bx && r.y >= -by && r.y + r.h <= by;
  const excesso = (r: Retangulo): number =>
    Math.max(0, -bx - r.x) + Math.max(0, r.x + r.w - bx) + Math.max(0, -by - r.y) + Math.max(0, r.y + r.h - by);
  const em = (x: number, y: number): number =>
    (x < -OFF || y < -OFF || x >= OFF || y >= OFF) ? 0 : G[(y + OFF) * T + OFF + x]!;
  /**
   * Quanto da borda do retângulo encosta em pedra que não é a `dona` (valor na
   * grade) nem faz parte da fila imaginada.
   */
  const contato = (r: Retangulo, dona: number): number => {
    let n = 0;
    const conta = (v: number) => { if (v !== 0 && v !== dona && v !== TEMP) n++; };
    for (let x = r.x; x < r.x + r.w; x++) { conta(em(x, r.y - 1)); conta(em(x, r.y + r.h)); }
    for (let y = r.y; y < r.y + r.h; y++) { conta(em(r.x - 1, y)); conta(em(r.x + r.w, y)); }
    return n;
  };

  /** As pontas que uma pedra colocada em `cand` abre. */
  const pontasDe = (cand: Cand, carroca: boolean, abre: boolean): (Ponta & { slot: Slot })[] => {
    const { s, c } = cand;
    if (!carroca) return [{ slot: 'C', p: mais(s, c, 4), d: c, lados: true }];
    const out: (Ponta & { slot: Slot })[] = [{ slot: 'C', p: mais(s, c, 2), d: c, lados: false }];
    if (abre) {
      const meio = mais(s, c, 1);
      const lado = perp(c);
      out.push({ slot: 'L', p: mais(meio, lado, 2), d: lado, lados: false });
      out.push({ slot: 'R', p: mais(meio, lado, -2), d: neg(lado), lados: false });
    }
    return out;
  };

  /**
   * Quantas pedras comuns cabem em fila a partir da ponta, até `k`. `folgada`
   * só conta as que não encostam em pedra de outro braço.
   */
  const profundidade = (e: Ponta, dona: number, k: number, folgada: boolean): number => {
    let melhor = 0;
    for (const cand of candidatos(e, false)) {
      if (!dentro(cand.r) || !livre(cand.r)) continue;
      if (folgada && contato(cand.r, dona) > 0) continue;
      if (k === 1) return 1;
      pintar(cand.r, TEMP);
      const sub = 1 + profundidade({ p: mais(cand.s, cand.c, 4), d: cand.c, lados: true }, TEMP, k - 1, folgada);
      pintar(cand.r, 0);
      if (sub > melhor) { melhor = sub; if (melhor === k) break; }
    }
    return melhor;
  };

  /** Quantas pedras cabem em linha reta à frente da ponta sem encostar em ninguém, até 2. */
  const reta = (e: Ponta, dona: number): number => {
    const a = retangulo(e.p, e.d, 4, 1);
    if (!dentro(a) || !livre(a) || contato(a, dona) > 0) return 0;
    const b = retangulo(mais(e.p, e.d, 4), e.d, 4, 1);
    return dentro(b) && livre(b) && contato(b, dona) === 0 ? 2 : 1;
  };

  /** Se sobra algum encaixe de face inteira na ponta, mesmo fora do formato. */
  const cabeAlguma = (e: Ponta, carroca: boolean): boolean => {
    for (const cand of candidatos(e, carroca)) if (livre(cand.r)) return true;
    return false;
  };

  /**
   * Custo de saúde de uma ponta: 0 quando há fila livre e folgada à frente e
   * lugar para carroça. `alheia` soma a pista reta: quem chega perto da ponta
   * de outro braço paga por tirar dele o caminho natural; o próprio braço não,
   * senão viraria antes de chegar na beirada.
   */
  const saude = (e: Ponta, dona: number, alheia: boolean, comum = true, carroca = e.lados): number => {
    let custo = 0;
    if (!comum && !carroca) return 0;
    const folgada = comum ? profundidade(e, dona, CURVA, true) : CURVA;
    if (folgada < CURVA) {
      const qualquer = profundidade(e, dona, CURVA, false);
      custo += C_APERTO[folgada]! + C_BECO[qualquer]!;
      if (qualquer === 0 && !cabeAlguma(e, false)) custo += C_MORTA;
    }
    let q = carroca ? 0 : 2;
    if (carroca) for (const cand of candidatos(e, true)) {
      if (!dentro(cand.r) || !livre(cand.r)) continue;
      if (!abrem) { q = 2; break; }
      pintar(cand.r, TEMP);
      let ok = true;
      for (const n of pontasDe(cand, true, true)) if (profundidade(n, TEMP, 1, false) === 0) { ok = false; break; }
      pintar(cand.r, 0);
      if (ok) { q = 2; break; }
      q = 1;
    }
    custo += q === 0 ? C_SEM_CARROCA : q === 1 ? C_CARROCA_APERTADA : 0;
    if (q === 0 && !cabeAlguma(e, true)) custo += C_CARROCA_MORTA;
    if (alheia && comum) custo += C_RETA[reta(e, dona)]!;
    return custo;
  };

  /**
   * A saúde de uma ponta já aberta, contando só o que ainda pode chegar nela:
   * se a carroça daquele número já saiu, não precisa guardar lugar atravessado;
   * se as seis comuns já saíram, a ponta fechou e o espaço dela é de quem quiser.
   */
  const saudeDaAberta = (o: SaidaInterna): number =>
    saude(o, o.idx + 1, true, comunsNaMesa[o.valor]! < 6, o.lados && !carrocaNaMesa[o.valor]);

  const perto = (p: Ponto, r: Retangulo): boolean =>
    p.x >= r.x - ALCANCE && p.x <= r.x + r.w + ALCANCE && p.y >= r.y - ALCANCE && p.y <= r.y + r.h + ALCANCE;

  const avaliar = (e: SaidaInterna, cand: Cand, carroca: boolean, abre: boolean): number => {
    const fora = excesso(cand.r);
    let custo = cand.forma + C_CONTATO * contato(cand.r, e.idx + 1) + (fora > 0 ? C_FORA + C_FORA_POR_UNIDADE * fora : 0);
    pintar(cand.r, CAND);
    for (const n of pontasDe(cand, carroca, abre)) custo += saude(n, CAND, false);
    for (const o of abertas.values()) {
      if (o === e || !perto(o.p, cand.r)) continue;
      const depois = saudeDaAberta(o);
      if (depois > o.custo) custo += depois - o.custo;
    }
    pintar(cand.r, 0);
    return custo;
  };

  /** O lugar da próxima pedra naquela ponta. Sempre acha um sem sobrepor. */
  const escolher = (e: SaidaInterna, carroca: boolean, abre: boolean): Escolha => {
    let melhor: Escolha | null = null;
    for (const cand of candidatos(e, carroca)) {
      if (!livre(cand.r)) continue;
      const custo = avaliar(e, cand, carroca, abre);
      if (!melhor || custo < melhor.custo) melhor = { cand, custo, limpo: true };
    }
    if (melhor) return melhor;
    for (const cand of remendos(e, carroca)) {
      if (!livre(cand.r)) continue;
      const custo = C_REMENDO + avaliar(e, cand, carroca, abre);
      if (!melhor || custo < melhor.custo) melhor = { cand, custo, limpo: false };
    }
    if (melhor) return melhor;
    // Último caso: o lugar livre mais próximo da ponta, mesmo sem encostar.
    // Mesa esquisita é melhor que pedra por cima de pedra.
    const comp = carroca ? 2 : 4;
    const meia = carroca ? 2 : 1;
    const alvo = mais(e.p, e.d, comp / 2);
    for (let raio = 1; raio < OFF; raio++) {
      let achado: Cand | null = null;
      let dist = Infinity;
      for (let dy = -raio; dy <= raio; dy++) for (let dx = -raio; dx <= raio; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== raio) continue;
        for (const c of [e.d, perp(e.d)]) {
          const s = mais({ x: alvo.x + dx, y: alvo.y + dy }, c, -comp / 2);
          const r = retangulo(s, c, comp, meia);
          if (!livre(r)) continue;
          const q = dx * dx + dy * dy + excesso(r) * 4;
          if (q < dist) { dist = q; achado = { s, c, r, forma: 0 }; }
        }
      }
      if (achado) return { cand: achado, custo: C_REMENDO * 2, limpo: false };
    }
    throw new Error('mesa sem lugar livre');
  };

  const lugarDe = (esc: Escolha): Lugar => {
    const { r, c } = esc.cand;
    return {
      ...r,
      vertical: r.h > r.w,
      entradaPrimeiro: c.dx > 0 || c.dy > 0,
      limpo: esc.limpo,
      dentro: dentro(r),
    };
  };

  const abrir = (idx: number, slot: Slot, ponta: Ponta, valor: number): void => {
    const endId = `${idx}${slot}`;
    abertas.set(endId, { endId, idx, valor, p: ponta.p, d: ponta.d, lados: ponta.lados, custo: 0 });
  };

  const jogar = (p: Placement): void => {
    if (p.branches) abrem = true;
    if (p.parent === null) {
      // A primeira pedra, no centro. Carroça em pé, comum deitada.
      const r: Retangulo = p.isDouble ? { x: -1, y: -2, w: 2, h: 4 } : { x: -2, y: -1, w: 4, h: 2 };
      pintar(r, p.idx + 1);
      pedras.push({ idx: p.idx, tileId: p.tileId, ...r, primeiro: p.a, segundo: p.b, vertical: p.isDouble });
      abrir(p.idx, 'E', { p: { x: r.x, y: 0 }, d: L, lados: !p.isDouble }, p.a);
      abrir(p.idx, 'D', { p: { x: r.x + r.w, y: 0 }, d: R, lados: !p.isDouble }, p.b);
    } else {
      const e = abertas.get(`${p.parent}${p.parentSlot}`);
      if (!e) return;
      const esc = escolher(e, p.isDouble, p.branches);
      abertas.delete(e.endId);
      if (!esc.limpo) nRemendos++;
      const { r, c } = esc.cand;
      pintar(r, p.idx + 1);
      // O número que encostou fica do lado de onde a pedra veio.
      const inicioPrimeiro = c.dx > 0 || c.dy > 0;
      const entra = p.inValue ?? p.a;
      const sai = p.outValue ?? p.b;
      pedras.push({
        idx: p.idx, tileId: p.tileId, ...r, vertical: r.h > r.w,
        primeiro: inicioPrimeiro ? entra : sai,
        segundo: inicioPrimeiro ? sai : entra,
      });
      for (const n of pontasDe(esc.cand, p.isDouble, p.branches)) abrir(p.idx, n.slot, n, sai);
    }
    // A pedra nova muda o futuro das pontas vizinhas (e as novas nascem agora).
    const nova = pedras[pedras.length - 1]!;
    if (p.isDouble) carrocaNaMesa[p.a] = true;
    else { comunsNaMesa[p.a]!++; comunsNaMesa[p.b]!++; }
    for (const o of abertas.values()) {
      if (o.idx === p.idx || o.valor === p.a || o.valor === p.b || perto(o.p, nova)) o.custo = saudeDaAberta(o);
    }
  };

  const layout = (): Layout => {
    // Uma carroça jogada agora abre se a partida abre e já saiu a primeira.
    const jaTemCarroca = pedras.length > 0 && mesaTemCarroca;
    const saidas: Saida[] = [...abertas.values()].map((e) => ({
      endId: e.endId, x: e.p.x, y: e.p.y, dir: e.d, valor: e.valor,
      comum: lugarDe(escolher(e, false, false)),
      carroca: lugarDe(escolher(e, true, abrem && jaTemCarroca)),
    }));
    let minX = -2; let minY = -2; let maxX = 2; let maxY = 2;
    const cresce = (r: Retangulo) => {
      minX = Math.min(minX, r.x); minY = Math.min(minY, r.y);
      maxX = Math.max(maxX, r.x + r.w); maxY = Math.max(maxY, r.y + r.h);
    };
    for (const p of pedras) cresce(p);
    for (const s of saidas) { cresce(s.comum); cresce(s.carroca); }
    return { pedras: pedras.map((p) => ({ ...p })), saidas, minX, minY, maxX, maxY, formato, remendos: nRemendos };
  };

  let mesaTemCarroca = false;
  return {
    jogar: (p: Placement) => { jogar(p); if (p.isDouble) mesaTemCarroca = true; },
    layout,
  };
}

function normalizar(opcoes: number | OpcoesDoLayout): OpcoesDoLayout {
  // Compatibilidade: um número é a meia largura, com a altura do formato padrão
  // na mesma proporção.
  if (typeof opcoes === 'number') {
    return { meiaLargura: opcoes, meiaAltura: Math.round(opcoes * FORMATO_PADRAO.meiaAltura / FORMATO_PADRAO.meiaLargura) };
  }
  return opcoes;
}

/** O desenho da mesa inteira naquele formato. */
export function layoutDaMesa(mesa: readonly Placement[], opcoes: number | OpcoesDoLayout = FORMATO_PADRAO): Layout {
  const t = criarTracado(normalizar(opcoes));
  for (const p of mesa) t.jogar(p);
  return t.layout();
}

/**
 * O mesmo desenho, visitado pedra a pedra: `visita` recebe o layout de cada
 * prefixo da mesa. Serve para conferir os estados intermediários sem refazer
 * a conta do começo a cada pedra.
 */
export function percorrerLayout(
  mesa: readonly Placement[],
  opcoes: number | OpcoesDoLayout,
  visita: (parcial: Layout, quantas: number) => void,
): void {
  const t = criarTracado(normalizar(opcoes));
  mesa.forEach((p, i) => { t.jogar(p); visita(t.layout(), i + 1); });
}
