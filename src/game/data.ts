// ── Tipos ────────────────────────────────────────────────────────────────
export type ShapeKind = "kiosk" | "house" | "shop" | "mid" | "tower" | "dome" | "mega";
export type Category = "residencial" | "comercio" | "escritorio" | "industrial" | "servicos";

export interface Tier {
  shape: ShapeKind;
  cor: string;
  cor2: string;
  wu: number;
  hMin: number;
  hMax: number;
}

export interface BuildingDef {
  id: string;
  nome: string;
  desc: string;
  cat: Category;
  zone: number; // distrito necessário (1-based)
  unlockPop: number;
  unlockLevel: number;
  custoBase: number;
  renda: number;
  pop: number;
  svc?: { tipo: "edu" | "sau" | "laz" | "seg"; pts: number };
  tiers: Tier[]; // 5 estágios visuais
}

export interface UpgradeDef {
  id: string;
  nome: string;
  desc: string;
  custo: number;
  tipo: "renda" | "toque" | "custo" | "felicidade" | "xp";
  mult: number;
  unlockLevel: number;
}

export interface DistrictDef {
  id: string;
  nome: string;
  desc: string;
  custo: number;
  levelReq: number;
}

export interface MissionDef {
  id: string;
  nome: string;
  desc: string;
  test: (s: GameSnap) => boolean;
  progresso: (s: GameSnap) => number; // 0..1
  reward: number;
}

export interface AchievementDef {
  id: string;
  nome: string;
  desc: string;
  test: (s: GameSnap) => boolean;
}

export interface GameSnap {
  prediosTotal: number;
  tiposUnicos: number;
  pop: number;
  toques: number;
  ganhoTotal: number;
  ganhoRun: number;
  maxLevel: number;
  somaNiveis: number;
  districts: number;
  stars: number;
  happiness: number;
  level: number;
  byCat: Record<Category, number>;
  tem: (id: string) => boolean;
}

export interface EventDef {
  id: string;
  nome: string;
  desc: string;
  dur: number; // s (0 = instantâneo)
  incomeMult: number;
  hapDelta: number;
  minLevel: number;
  instant?: "income90" | "income180";
}

// ── Helpers de tier ─────────────────────────────────────────────────────
const T = (shape: ShapeKind, cor: string, cor2: string, wu: number, hMin: number, hMax: number): Tier => ({
  shape,
  cor,
  cor2,
  wu,
  hMin,
  hMax,
});

function hx(c: string): [number, number, number] {
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
}
function mixHex(a: string, b: string, t: number): string {
  const ca = hx(a);
  const cb = hx(b);
  const f = (i: number) => Math.round(ca[i] + (cb[i] - ca[i]) * t).toString(16).padStart(2, "0");
  return `#${f(0)}${f(1)}${f(2)}`;
}

/** Escada visual padrão por categoria: pequeno/colorido → médio → moderno → torre */
function ladder(cat: Category, cor: string, cor2: string): Tier[] {
  const c2 = mixHex(cor, "#b7becd", 0.4);
  const c3 = mixHex(cor, "#8fa8d8", 0.55);
  const c4 = mixHex(cor, "#51618f", 0.62);
  switch (cat) {
    case "residencial":
      return [
        T("house", cor, cor2, 2.6, 34, 44),
        T("house", c2, cor2, 2.8, 40, 52),
        T("mid", c2, cor2, 3, 56, 84),
        T("mid", c3, cor2, 3.2, 74, 112),
        T("tower", c4, cor2, 3.2, 98, 152),
      ];
    case "comercio":
      return [
        T("kiosk", cor, cor2, 2.2, 26, 34),
        T("shop", cor, cor2, 3, 44, 58),
        T("shop", c2, cor2, 3.2, 50, 66),
        T("mid", c3, cor2, 3.2, 66, 98),
        T("tower", c4, cor2, 3.4, 90, 142),
      ];
    case "escritorio":
      return [
        T("shop", cor, cor2, 3, 40, 52),
        T("mid", cor, cor2, 3, 60, 88),
        T("mid", c2, cor2, 3.2, 78, 118),
        T("tower", c3, cor2, 3.2, 112, 172),
        T("mega", c4, cor2, 3.4, 152, 232),
      ];
    case "industrial":
      return [
        T("kiosk", cor, cor2, 2.4, 28, 38),
        T("shop", cor, cor2, 3.2, 44, 58),
        T("mid", c2, cor2, 3.4, 58, 86),
        T("mid", c3, cor2, 3.6, 76, 114),
        T("mega", c4, cor2, 4, 118, 188),
      ];
    case "servicos":
      return [
        T("shop", cor, cor2, 3, 40, 52),
        T("mid", cor, cor2, 3, 56, 84),
        T("mid", c2, cor2, 3.2, 72, 106),
        T("tower", c3, cor2, 3.2, 92, 142),
        T("tower", c4, cor2, 3.4, 112, 170),
      ];
  }
}

// níveis de prédio em que cada estágio visual desbloqueia
export const TIER_LEVELS = [1, 3, 8, 18, 35];

// ── Distritos ────────────────────────────────────────────────────────────
export const DISTRICTS: DistrictDef[] = [
  { id: "vila", nome: "Vila Central", desc: "Onde tudo começa.", custo: 0, levelReq: 1 },
  { id: "bairro", nome: "Bairro Residencial", desc: "Ruas arborizadas e vizinhança tranquila.", custo: 15000, levelReq: 3 },
  { id: "comercial", nome: "Área Comercial", desc: "Vitrines, toldos e movimento o dia todo.", custo: 2000000, levelReq: 5 },
  { id: "industrial", nome: "Zona Industrial", desc: "Chaminés, galpões e empregos.", custo: 200000000, levelReq: 7 },
  { id: "centro", nome: "Centro & Área Nobre", desc: "O coração financeiro da cidade.", custo: 50000000000, levelReq: 9 },
  { id: "tecno", nome: "Tecnópolis", desc: "O distrito do futuro.", custo: 5000000000000, levelReq: 11 },
];

// ── Prédios (30) ─────────────────────────────────────────────────────────
export const BUILDINGS: BuildingDef[] = [
  // Distrito 1 — Vila Central
  { id: "banquinha", nome: "Banquinha do Zé", desc: "Jornal, café e fofoca.", cat: "comercio", zone: 1, unlockPop: 0, unlockLevel: 1, custoBase: 12, renda: 0.2, pop: 2, tiers: ladder("comercio", "#ff5d5d", "#ffd23f") },
  { id: "casinha", nome: "Casinha Simples", desc: "Onde toda cidade começa.", cat: "residencial", zone: 1, unlockPop: 0, unlockLevel: 1, custoBase: 65, renda: 0.9, pop: 4, tiers: ladder("residencial", "#ffd23f", "#ff7a5c") },
  { id: "padaria", nome: "Padaria Pão Quente", desc: "Cheiro de pão às 6h.", cat: "comercio", zone: 1, unlockPop: 15, unlockLevel: 1, custoBase: 360, renda: 4, pop: 6, tiers: ladder("comercio", "#ff9f45", "#fff1d6") },
  { id: "casafamiliar", nome: "Casa Familiar", desc: "Quintal com mangueira.", cat: "residencial", zone: 1, unlockPop: 30, unlockLevel: 2, custoBase: 1900, renda: 11, pop: 10, tiers: ladder("residencial", "#4ee38d", "#2a7a4c") },
  { id: "escolinha", nome: "Escola Municipal", desc: "Educação para o futuro.", cat: "servicos", zone: 1, unlockPop: 70, unlockLevel: 2, custoBase: 9000, renda: 26, pop: 8, svc: { tipo: "edu", pts: 1 }, tiers: ladder("servicos", "#59c2ff", "#fff1d6") },
  // Distrito 2 — Bairro Residencial
  { id: "casamoderna", nome: "Casa Moderna", desc: "Telhado reto e jardim zen.", cat: "residencial", zone: 2, unlockPop: 150, unlockLevel: 3, custoBase: 45000, renda: 130, pop: 18, tiers: ladder("residencial", "#f76fb1", "#7a3a5c") },
  { id: "mercadinho", nome: "Mercadinho da Vila", desc: "De tudo um pouco.", cat: "comercio", zone: 2, unlockPop: 320, unlockLevel: 3, custoBase: 200000, renda: 520, pop: 20, tiers: ladder("comercio", "#4ee38d", "#eafff3") },
  { id: "posto", nome: "Posto de Saúde", desc: "Cuidado pertinho de casa.", cat: "servicos", zone: 2, unlockPop: 650, unlockLevel: 4, custoBase: 900000, renda: 2100, pop: 15, svc: { tipo: "sau", pts: 1 }, tiers: ladder("servicos", "#ffffff", "#ff5d5d") },
  { id: "predinho", nome: "Prédio Residencial", desc: "4 andares com elevador.", cat: "residencial", zone: 2, unlockPop: 1300, unlockLevel: 4, custoBase: 4000000, renda: 8500, pop: 50, tiers: ladder("residencial", "#8f9bff", "#3a4a8f") },
  { id: "praca", nome: "Praça Verde", desc: "Piquenique aos domingos.", cat: "servicos", zone: 2, unlockPop: 2600, unlockLevel: 4, custoBase: 18000000, renda: 32000, pop: 10, svc: { tipo: "laz", pts: 1 }, tiers: [T("kiosk", "#2fc96f", "#eafff3", 2.6, 22, 26), T("kiosk", "#2fc96f", "#eafff3", 2.8, 24, 30), T("dome", "#2fc96f", "#eafff3", 3, 30, 40), T("dome", "#2fc96f", "#eafff3", 3.2, 34, 46), T("dome", "#2fc96f", "#eafff3", 3.4, 38, 52)] },
  // Distrito 3 — Área Comercial
  { id: "restaurante", nome: "Restaurante Sabor", desc: "Rodízio de sucesso.", cat: "comercio", zone: 3, unlockPop: 5000, unlockLevel: 5, custoBase: 80000000, renda: 130000, pop: 40, tiers: ladder("comercio", "#e04343", "#ffe9b0") },
  { id: "delegacia", nome: "Delegacia Central", desc: "Segurança 24 horas.", cat: "servicos", zone: 3, unlockPop: 9000, unlockLevel: 5, custoBase: 350000000, renda: 500000, pop: 20, svc: { tipo: "seg", pts: 1 }, tiers: ladder("servicos", "#5ec8f2", "#1c3a66") },
  { id: "mansao", nome: "Mansão Aurora", desc: "Alto padrão com piscina.", cat: "residencial", zone: 3, unlockPop: 16000, unlockLevel: 6, custoBase: 1500000000, renda: 2000000, pop: 60, tiers: ladder("residencial", "#ffd23f", "#b8860b") },
  { id: "supermercado", nome: "Supermercado Sol", desc: "Corredores sem fim.", cat: "comercio", zone: 3, unlockPop: 32000, unlockLevel: 6, custoBase: 6000000000, renda: 7500000, pop: 90, tiers: ladder("comercio", "#ffb703", "#7a4c00") },
  { id: "torreresid", nome: "Torre Habitat", desc: "Vista para o rio.", cat: "residencial", zone: 3, unlockPop: 65000, unlockLevel: 6, custoBase: 25000000000, renda: 28000000, pop: 150, tiers: ladder("residencial", "#59c2ff", "#0f3f66") },
  // Distrito 4 — Zona Industrial
  { id: "fabricabrin", nome: "Fábrica de Brinquedos", desc: "Alegria em série.", cat: "industrial", zone: 4, unlockPop: 22000, unlockLevel: 7, custoBase: 1000000000, renda: 4000000, pop: 30, tiers: ladder("industrial", "#f76fb1", "#7a3a5c") },
  { id: "fabrica", nome: "Indústria Pesada", desc: "Aço e vapor.", cat: "industrial", zone: 4, unlockPop: 85000, unlockLevel: 7, custoBase: 40000000000, renda: 150000000, pop: 80, tiers: ladder("industrial", "#8d99ae", "#2b2d42") },
  { id: "bombeiros", nome: "Corpo de Bombeiros", desc: "Heróis de plantão.", cat: "servicos", zone: 4, unlockPop: 130000, unlockLevel: 8, custoBase: 90000000000, renda: 320000000, pop: 25, svc: { tipo: "seg", pts: 1 }, tiers: ladder("servicos", "#ff5d5d", "#ffe9b0") },
  { id: "condominio", nome: "Condomínio Solar", desc: "Clube, quadra e churrasqueira.", cat: "residencial", zone: 4, unlockPop: 210000, unlockLevel: 8, custoBase: 400000000000, renda: 1300000000, pop: 400, tiers: ladder("residencial", "#2fc96f", "#0e5a30") },
  { id: "shopping", nome: "Shopping Solar", desc: "Praça, cinema e ar gelado.", cat: "comercio", zone: 4, unlockPop: 360000, unlockLevel: 8, custoBase: 1800000000000, renda: 5500000000, pop: 250, svc: { tipo: "laz", pts: 1 }, tiers: ladder("comercio", "#ffb703", "#7a4c00") },
  // Distrito 5 — Centro & Área Nobre
  { id: "escritorio", nome: "Escritório Central", desc: "Café grátis, reunião nem tanto.", cat: "escritorio", zone: 5, unlockPop: 520000, unlockLevel: 9, custoBase: 8000000000000, renda: 22000000000, pop: 120, tiers: ladder("escritorio", "#8f9bff", "#1c2a66") },
  { id: "hospital", nome: "Hospital Central", desc: "Cuida de toda a cidade.", cat: "servicos", zone: 5, unlockPop: 800000, unlockLevel: 9, custoBase: 35000000000000, renda: 90000000000, pop: 200, svc: { tipo: "sau", pts: 3 }, tiers: ladder("servicos", "#ffffff", "#ff5d5d") },
  { id: "estadio", nome: "Estádio Municipal", desc: "Gol aos 45 do 2º tempo.", cat: "servicos", zone: 5, unlockPop: 1100000, unlockLevel: 10, custoBase: 150000000000000, renda: 360000000000, pop: 500, svc: { tipo: "laz", pts: 2 }, tiers: [T("dome", "#2fc96f", "#eafff3", 4, 60, 78), T("dome", "#2fc96f", "#eafff3", 4.2, 66, 86), T("dome", "#59c2ff", "#eafff3", 4.4, 72, 94), T("dome", "#8f9bff", "#eafff3", 4.6, 78, 102), T("dome", "#ffd23f", "#7a4c00", 4.8, 84, 110)] },
  { id: "torrecorp", nome: "Torre Corporativa", desc: "Reunião que podia ser e-mail.", cat: "escritorio", zone: 5, unlockPop: 2200000, unlockLevel: 10, custoBase: 700000000000000, renda: 1500000000000, pop: 600, tiers: ladder("escritorio", "#5ec8f2", "#0f3f66") },
  { id: "arranhaceu", nome: "Arranha-céu Zenith", desc: "Toca as nuvens.", cat: "residencial", zone: 5, unlockPop: 4000000, unlockLevel: 10, custoBase: 3000000000000000, renda: 6000000000000, pop: 1000, tiers: ladder("residencial", "#b8c4ff", "#3a4a8f") },
  // Distrito 6 — Tecnópolis
  { id: "universidade", nome: "Universidade Federal", desc: "Conhecimento em escala.", cat: "servicos", zone: 6, unlockPop: 6500000, unlockLevel: 11, custoBase: 15000000000000000, renda: 25000000000000, pop: 800, svc: { tipo: "edu", pts: 3 }, tiers: ladder("servicos", "#ffb703", "#7a4c00") },
  { id: "poloind", nome: "Polo Industrial", desc: "Robôs na linha de montagem.", cat: "industrial", zone: 6, unlockPop: 10000000, unlockLevel: 11, custoBase: 70000000000000000, renda: 100000000000000, pop: 1200, tiers: ladder("industrial", "#59c2ff", "#1c3a66") },
  { id: "centrofin", nome: "Centro Financeiro", desc: "Onde o dinheiro da cidade pulsa.", cat: "escritorio", zone: 6, unlockPop: 15000000, unlockLevel: 12, custoBase: 300000000000000000, renda: 400000000000000, pop: 2000, tiers: ladder("escritorio", "#ffd23f", "#7a4c00") },
  { id: "megatorre", nome: "Mega Torre Aurora", desc: "Brilha mais que o sol.", cat: "residencial", zone: 6, unlockPop: 25000000, unlockLevel: 12, custoBase: 1500000000000000000, renda: 1600000000000000, pop: 3200, tiers: ladder("residencial", "#ffd23f", "#ff7a5c") },
  { id: "aeroporto", nome: "Aeroporto Internacional", desc: "Solicity conectada ao mundo.", cat: "comercio", zone: 6, unlockPop: 40000000, unlockLevel: 13, custoBase: 8000000000000000000, renda: 6500000000000000, pop: 5000, tiers: [T("shop", "#8d99ae", "#e8ecf5", 4.4, 30, 38), T("shop", "#8d99ae", "#e8ecf5", 4.8, 34, 44), T("mid", "#aeb6c8", "#e8ecf5", 5, 46, 62), T("mid", "#8fa8d8", "#e8ecf5", 5.2, 54, 74), T("mega", "#51618f", "#59c2ff", 5.4, 70, 100)] },
];

export const COST_MULT = 1.15;

// ── Melhorias ────────────────────────────────────────────────────────────
export const UPGRADES: UpgradeDef[] = [
  { id: "cafe", nome: "Café da Prefeitura", desc: "Toque +2 • ombrelones nas bancas", custo: 400, tipo: "toque", mult: 2, unlockLevel: 1 },
  { id: "asfalto", nome: "Asfalto Novo", desc: "Toque ×2 • asfalto repintado", custo: 2500, tipo: "toque", mult: 2, unlockLevel: 2 },
  { id: "imposto1", nome: "Coleta Eficiente", desc: "Impostos +15%", custo: 12000, tipo: "renda", mult: 1.15, unlockLevel: 2 },
  { id: "semaforo", nome: "Semáforo Inteligente", desc: "Renda +25% • semáforos nas vias", custo: 60000, tipo: "renda", mult: 1.25, unlockLevel: 3 },
  { id: "obras", nome: "Licença Rápida", desc: "Construções 10% mais baratas", custo: 300000, tipo: "custo", mult: 0.9, unlockLevel: 3 },
  { id: "plano", nome: "Plano Diretor", desc: "Renda +40% • árvores + 1 andar", custo: 1500000, tipo: "renda", mult: 1.4, unlockLevel: 4 },
  { id: "marketing", nome: "Marketing da Cidade", desc: "Toque ×3 • toldos, outdoors e neon", custo: 9000000, tipo: "toque", mult: 3, unlockLevel: 4 },
  { id: "metro", nome: "Metrô Leve", desc: "Renda +50% • VLT na avenida", custo: 75000000, tipo: "renda", mult: 1.5, unlockLevel: 5 },
  { id: "solar", nome: "Energia Solar", desc: "Renda +75% • painéis nos telhados", custo: 550000000, tipo: "renda", mult: 1.75, unlockLevel: 6 },
  { id: "felicidade1", nome: "Programa Cidade Feliz", desc: "Felicidade base +8", custo: 2000000000, tipo: "felicidade", mult: 8, unlockLevel: 6 },
  { id: "cincoG", nome: "5G Municipal", desc: "Toque ×4 • antenas pulsando", custo: 35000000000, tipo: "toque", mult: 4, unlockLevel: 7 },
  { id: "imposto2", nome: "Reforma Tributária", desc: "Impostos +50%", custo: 200000000000, tipo: "renda", mult: 1.5, unlockLevel: 8 },
  { id: "turismo", nome: "Turismo Internacional", desc: "Renda ×2 • casas reformadas + balões", custo: 2400000000000, tipo: "renda", mult: 2, unlockLevel: 9 },
  { id: "educacao", nome: "Cidade do Saber", desc: "XP ganho +50%", custo: 15000000000000, tipo: "xp", mult: 1.5, unlockLevel: 10 },
  { id: "obras2", nome: "Mutirão de Obras", desc: "Construções 15% mais baratas", custo: 80000000000000, tipo: "custo", mult: 0.85, unlockLevel: 10 },
  { id: "ia", nome: "IA Urbana", desc: "Renda ×2,5 • drones e hologramas", custo: 450000000000000, tipo: "renda", mult: 2.5, unlockLevel: 11 },
];

// ── Missões ──────────────────────────────────────────────────────────────
const M = (
  id: string,
  nome: string,
  desc: string,
  test: (s: GameSnap) => boolean,
  progresso: (s: GameSnap) => number,
  reward: number,
): MissionDef => ({ id, nome, desc, test, progresso, reward });

export const MISSIONS: MissionDef[] = [
  M("m1", "Primeiros Tijolos", "Construa 3 prédios", (s) => s.prediosTotal >= 3, (s) => s.prediosTotal / 3, 400),
  M("m2", "Vizinhos", "Alcance 30 habitantes", (s) => s.pop >= 30, (s) => s.pop / 30, 2500),
  M("m3", "Mestre de Obras", "Melhore um prédio ao nível 3", (s) => s.maxLevel >= 3, (s) => s.maxLevel / 3, 9000),
  M("m4", "Bairro Aconchegante", "Tenha 5 residenciais", (s) => s.byCat.residencial >= 5, (s) => s.byCat.residencial / 5, 40000),
  M("m5", "Crescendo", "Alcance 200 habitantes", (s) => s.pop >= 200, (s) => s.pop / 200, 150000),
  M("m6", "Expansão", "Desbloqueie o Bairro Residencial", (s) => s.districts >= 2, (s) => s.districts / 2, 500000),
  M("m7", "Primeiro Milhão", "Ganhe §1 mi no total", (s) => s.ganhoTotal >= 1e6, (s) => s.ganhoTotal / 1e6, 2000000),
  M("m8", "Rua do Comércio", "Tenha 5 comércios", (s) => s.byCat.comercio >= 5, (s) => s.byCat.comercio / 5, 12000000),
  M("m9", "Engenheiro", "Melhore um prédio ao nível 8", (s) => s.maxLevel >= 8, (s) => s.maxLevel / 8, 60000000),
  M("m10", "Mil Habitantes", "Alcance 1.500 habitantes", (s) => s.pop >= 1500, (s) => s.pop / 1500, 300000000),
  M("m11", "Área Comercial", "Desbloqueie a Área Comercial", (s) => s.districts >= 3, (s) => s.districts / 3, 1200000000),
  M("m12", "Chaminés", "Tenha 2 indústrias", (s) => s.byCat.industrial >= 2, (s) => s.byCat.industrial / 2, 6000000000),
  M("m13", "Cinco Mil", "Alcance 5.000 habitantes", (s) => s.pop >= 5000, (s) => s.pop / 5000, 30000000000),
  M("m14", "Cidade Feliz", "Alcance 90 de felicidade", (s) => s.happiness >= 90, (s) => s.happiness / 90, 150000000000),
  M("m15", "Arranha-céu", "Tenha um prédio nível 18", (s) => s.maxLevel >= 18, (s) => s.maxLevel / 18, 800000000000),
  M("m16", "Cem Mil", "Alcance 100 mil habitantes", (s) => s.pop >= 1e5, (s) => s.pop / 1e5, 4000000000000),
  M("m17", "Centro Urbano", "Desbloqueie o Centro", (s) => s.districts >= 5, (s) => s.districts / 5, 20000000000000),
  M("m18", "Primeiro Bilhão", "Ganhe §1 bi nesta era", (s) => s.ganhoRun >= 1e9, (s) => s.ganhoRun / 1e9, 50000000000000),
  M("m19", "Renascimento", "Ganhe sua primeira Estrela", (s) => s.stars >= 1, (s) => s.stars, 200000000000000),
  M("m20", "Metrópole Viva", "Alcance 1 milhão de habitantes", (s) => s.pop >= 1e6, (s) => s.pop / 1e6, 1000000000000000),
  M("m21", "Tecnópolis", "Desbloqueie todos os distritos", (s) => s.districts >= 6, (s) => s.districts / 6, 5000000000000000),
  M("m22", "Obra Prima", "Tenha um prédio nível 35", (s) => s.maxLevel >= 35, (s) => s.maxLevel / 35, 20000000000000000),
  M("m23", "Dez Milhões", "Alcance 10 mi de habitantes", (s) => s.pop >= 1e7, (s) => s.pop / 1e7, 100000000000000000),
  M("m24", "Cidade Global", "Alcance o nível 12 da cidade", (s) => s.level >= 12, (s) => s.level / 12, 500000000000000000),
];

// ── Conquistas ───────────────────────────────────────────────────────────
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "primeiro", nome: "Primeiro Teto", desc: "Construa 1 prédio", test: (s) => s.prediosTotal >= 1 },
  { id: "vila", nome: "Vila", desc: "Construa 10 prédios", test: (s) => s.prediosTotal >= 10 },
  { id: "bairro", nome: "Bairro", desc: "Construa 50 prédios", test: (s) => s.prediosTotal >= 50 },
  { id: "metropole", nome: "Metrópole", desc: "Construa 150 prédios", test: (s) => s.prediosTotal >= 150 },
  { id: "pop100", nome: "Primeiros 100", desc: "Alcance 100 habitantes", test: (s) => s.pop >= 100 },
  { id: "pop10k", nome: "Dez Mil", desc: "Alcance 10 mil habitantes", test: (s) => s.pop >= 1e4 },
  { id: "pop1m", nome: "Milionária em Gente", desc: "Alcance 1 mi de habitantes", test: (s) => s.pop >= 1e6 },
  { id: "dedo", nome: "Dedo Quente", desc: "Toque 100 vezes", test: (s) => s.toques >= 100 },
  { id: "calo", nome: "Mãos de Prefeito", desc: "Toque 1.000 vezes", test: (s) => s.toques >= 1000 },
  { id: "mil", nome: "Primeiro Milheiro", desc: "Ganhe §1 mil no total", test: (s) => s.ganhoTotal >= 1e3 },
  { id: "mili", nome: "Milionário", desc: "Ganhe §1 mi no total", test: (s) => s.ganhoTotal >= 1e6 },
  { id: "bili", nome: "Bilionário", desc: "Ganhe §1 bi no total", test: (s) => s.ganhoTotal >= 1e9 },
  { id: "tri", nome: "Trilionário", desc: "Ganhe §1 tri no total", test: (s) => s.ganhoTotal >= 1e12 },
  { id: "arranha", nome: "Primeiro Arranha-céu", desc: "Tenha um prédio nível 18+", test: (s) => s.maxLevel >= 18 },
  { id: "fabrica", nome: "Industrial", desc: "Construa uma fábrica", test: (s) => s.tem("fabrica") || s.tem("fabricabrin") },
  { id: "feliz", nome: "Cidade Feliz", desc: "Alcance 95 de felicidade", test: (s) => s.happiness >= 95 },
  { id: "urbanista", nome: "Urbanista Master", desc: "Tenha 20 tipos de prédio", test: (s) => s.tiposUnicos >= 20 },
  { id: "distritos", nome: "Território Completo", desc: "Desbloqueie os 6 distritos", test: (s) => s.districts >= 6 },
  { id: "estrela", nome: "Estrela Nascente", desc: "Ganhe 1 Estrela de Urbanista", test: (s) => s.stars >= 1 },
  { id: "nivel50", nome: "Engenheiro Lendário", desc: "Prédio no nível 50", test: (s) => s.maxLevel >= 50 },
];

export const ACH_BONUS = 0.02;
export const LEVEL_INCOME_BONUS = 0.05;
export const OFFLINE_RATE = 0.6;
export const OFFLINE_CAP_H = 8;
export const STAR_BONUS = 0.1;
export const PRESTIGE_MIN = 1e9;

// ── Eventos ──────────────────────────────────────────────────────────────
export const EVENTS: EventDef[] = [
  { id: "festival", nome: "Festival da Cidade", desc: "Renda +50%", dur: 30, incomeMult: 1.5, hapDelta: 0, minLevel: 3 },
  { id: "turistas", nome: "Ônibus de Turistas", desc: "Impostos instantâneos", dur: 0, incomeMult: 1, hapDelta: 0, minLevel: 3, instant: "income90" },
  { id: "calor", nome: "Onda de Calor", desc: "Renda -25%", dur: 20, incomeMult: 0.75, hapDelta: -8, minLevel: 4 },
  { id: "tempestade", nome: "Tempestade", desc: "Felicidade -15", dur: 25, incomeMult: 0.9, hapDelta: -15, minLevel: 5 },
  { id: "empresa", nome: "Empresa Especial", desc: "Investimento pesado", dur: 0, incomeMult: 1, hapDelta: 0, minLevel: 6, instant: "income180" },
];

// ── Progressão ───────────────────────────────────────────────────────────
export function levelXpNeed(level: number): number {
  return Math.round(120 * Math.pow(level, 2.35));
}

export function cityNameFor(level: number): string {
  if (level < 2) return "Vilarejo";
  if (level < 3) return "Vila";
  if (level < 4) return "Cidade Pequena";
  if (level < 5) return "Cidade";
  if (level < 6) return "Cidade Grande";
  if (level < 8) return "Metrópole";
  if (level < 10) return "Grande Metrópole";
  if (level < 12) return "Capital";
  if (level < 14) return "Megacidade";
  return "Cidade Global";
}

export function tierIndexFor(level: number): number {
  let t = 0;
  for (let i = 0; i < TIER_LEVELS.length; i++) if (level >= TIER_LEVELS[i]) t = i;
  return t;
}

export function starsForRun(runEarned: number): number {
  if (runEarned < PRESTIGE_MIN) return 0;
  return Math.max(1, Math.floor(Math.pow(runEarned / PRESTIGE_MIN, 0.45)));
}

export const CAT_LABEL: Record<Category, string> = {
  residencial: "Residencial",
  comercio: "Comércio",
  escritorio: "Escritórios",
  industrial: "Indústria",
  servicos: "Serviços",
};

export const SVC_LABEL: Record<"edu" | "sau" | "laz" | "seg", string> = {
  edu: "Educação",
  sau: "Saúde",
  laz: "Lazer",
  seg: "Segurança",
};
