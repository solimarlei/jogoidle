import { useCallback, useEffect, useRef, useState } from "react";
import {
  ACHIEVEMENTS,
  ACH_BONUS,
  BUILDINGS,
  COST_MULT,
  DISTRICTS,
  EVENTS,
  LEVEL_INCOME_BONUS,
  MISSIONS,
  OFFLINE_CAP_H,
  OFFLINE_RATE,
  PRESTIGE_MIN,
  STAR_BONUS,
  UPGRADES,
  levelXpNeed,
  starsForRun,
  tierIndexFor,
  type Category,
  type EventDef,
  type GameSnap,
} from "./data";
import { fmt, money } from "./format";
import { sfx } from "./audio";
import { CityRenderer } from "./render";

const SAVE_KEY = "solicity-save-v2";

export interface Toast {
  id: number;
  title: string;
  sub: string;
  kind: "level" | "achieve" | "info" | "buy" | "event" | "mission";
}

export interface OfflineGain {
  amount: number;
  secs: number;
}

interface MutableState {
  money: number;
  totalEarned: number;
  runEarned: number;
  counts: number[];
  levels: number[];
  upgrades: string[];
  achievements: string[];
  level: number;
  xp: number;
  districts: number;
  stars: number;
  missionsClaimed: string[];
  toques: number;
  startTime: number;
  lastSeen: number;
  muted: boolean;
  combo: number;
  lastTapAt: number;
  started: boolean;
}

function defaultState(): MutableState {
  return {
    money: 25,
    totalEarned: 0,
    runEarned: 0,
    counts: BUILDINGS.map(() => 0),
    levels: BUILDINGS.map(() => 1),
    upgrades: [],
    achievements: [],
    level: 1,
    xp: 0,
    districts: 1,
    stars: 0,
    missionsClaimed: [],
    toques: 0,
    startTime: Date.now(),
    lastSeen: Date.now(),
    muted: false,
    combo: 0,
    lastTapAt: 0,
    started: false,
  };
}

function loadState(): { s: MutableState; hadSave: boolean } {
  const s = defaultState();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { s, hadSave: false };
    const d = JSON.parse(raw);
    s.money = Number(d.money) || 25;
    s.totalEarned = Number(d.totalEarned) || 0;
    s.runEarned = Number(d.runEarned) || 0;
    s.counts = BUILDINGS.map((_, i) => Math.max(0, Number(d.counts?.[i]) || 0));
    s.levels = BUILDINGS.map((_, i) => Math.max(1, Number(d.levels?.[i]) || 1));
    s.upgrades = Array.isArray(d.upgrades) ? d.upgrades : [];
    s.achievements = Array.isArray(d.achievements) ? d.achievements : [];
    s.level = Math.max(1, Number(d.level) || 1);
    s.xp = Number(d.xp) || 0;
    s.districts = Math.min(DISTRICTS.length, Math.max(1, Number(d.districts) || 1));
    s.stars = Math.max(0, Number(d.stars) || 0);
    s.missionsClaimed = Array.isArray(d.missionsClaimed) ? d.missionsClaimed : [];
    s.toques = Number(d.toques) || 0;
    s.startTime = Number(d.startTime) || Date.now();
    s.lastSeen = Number(d.lastSeen) || Date.now();
    s.muted = !!d.muted;
    return { s, hadSave: true };
  } catch {
    return { s, hadSave: false };
  }
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function useGame(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const rendererRef = useRef<CityRenderer | null>(null);
  const stRef = useRef<MutableState>(loadState().s);
  const hadSave = useRef(loadState().hadSave);
  const [, setTick] = useState(0);
  const [screen, setScreen] = useState<"title" | "game">("title");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [offline, setOffline] = useState<OfflineGain | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [settings, setSettings] = useState(false);
  const toastId = useRef(0);

  // eventos + desbloqueios "NOVO" (não persistidos)
  const eventRef = useRef<{ def: EventDef; endsAt: number } | null>(null);
  const nextEventAt = useRef(0);
  const seenRef = useRef<Set<string>>(new Set());
  const firstSeenAt = useRef<Map<string, number>>(new Map());
  const missionNotified = useRef<string | null>(null);

  const pushToast = useCallback((title: string, sub: string, kind: Toast["kind"]) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, title, sub, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  // ── métricas derivadas ─────────────────────────────────────────────
  const costMult = useCallback(() => {
    let m = 1;
    for (const id of stRef.current.upgrades) {
      const u = UPGRADES.find((x) => x.id === id);
      if (u && u.tipo === "custo") m *= u.mult;
    }
    return Math.max(0.5, m);
  }, []);

  const xpMult = useCallback(() => {
    let m = 1;
    for (const id of stRef.current.upgrades) {
      const u = UPGRADES.find((x) => x.id === id);
      if (u && u.tipo === "xp") m *= u.mult;
    }
    return m;
  }, []);

  const population = useCallback(() => {
    const s = stRef.current;
    let p = 0;
    for (let i = 0; i < BUILDINGS.length; i++)
      p += s.counts[i] * BUILDINGS[i].pop * (1 + 0.08 * (s.levels[i] - 1));
    return Math.round(p);
  }, []);

  const services = useCallback(() => {
    const s = stRef.current;
    const pop = population();
    const demand = pop / 300 + 1;
    const pts: Record<"edu" | "sau" | "laz" | "seg", number> = { edu: 0, sau: 0, laz: 0, seg: 0 };
    for (let i = 0; i < BUILDINGS.length; i++) {
      const svc = BUILDINGS[i].svc;
      if (svc && s.counts[i] > 0) pts[svc.tipo] += svc.pts * s.counts[i] * (1 + 0.1 * (s.levels[i] - 1));
    }
    const cov = {
      edu: clamp(pts.edu / demand, 0, 1),
      sau: clamp(pts.sau / demand, 0, 1),
      laz: clamp(pts.laz / demand, 0, 1),
      seg: clamp(pts.seg / demand, 0, 1),
    };
    return { pts, cov };
  }, [population]);

  const happiness = useCallback(() => {
    const s = stRef.current;
    const { cov } = services();
    let h = 50 + 12.5 * (cov.edu + cov.sau + cov.laz + cov.seg);
    for (const id of s.upgrades) {
      const u = UPGRADES.find((x) => x.id === id);
      if (u && u.tipo === "felicidade") h += u.mult;
    }
    h += s.stars * 2;
    if (eventRef.current && performance.now() < eventRef.current.endsAt) h += eventRef.current.def.hapDelta;
    return clamp(Math.round(h), 5, 100);
  }, [services]);

  const hapMult = useCallback(() => 0.7 + 0.5 * (happiness() / 100), [happiness]);

  const incomeMult = useCallback(() => {
    const s = stRef.current;
    let m = 1;
    for (const id of s.upgrades) {
      const u = UPGRADES.find((x) => x.id === id);
      if (u && u.tipo === "renda") m *= u.mult;
    }
    m *= Math.pow(1 + LEVEL_INCOME_BONUS, s.level - 1);
    m *= 1 + ACH_BONUS * s.achievements.length;
    m *= 1 + STAR_BONUS * s.stars;
    m *= hapMult();
    if (eventRef.current && performance.now() < eventRef.current.endsAt) m *= eventRef.current.def.incomeMult;
    return m;
  }, [hapMult]);

  const incomePerSec = useCallback(() => {
    const s = stRef.current;
    let base = 0;
    for (let i = 0; i < BUILDINGS.length; i++)
      base += s.counts[i] * BUILDINGS[i].renda * Math.pow(1.22, s.levels[i] - 1);
    return base * incomeMult();
  }, [incomeMult]);

  const buildingIncome = useCallback((idx: number) => {
    const s = stRef.current;
    return s.counts[idx] * BUILDINGS[idx].renda * Math.pow(1.22, s.levels[idx] - 1) * incomeMult();
  }, [incomeMult]);

  const tapValue = useCallback(() => {
    const s = stRef.current;
    let flat = 1 + (s.level - 1) * 0.5;
    let mult = 1 + 0.02 * s.stars;
    for (const id of s.upgrades) {
      const u = UPGRADES.find((x) => x.id === id);
      if (u && u.tipo === "toque") {
        if (u.id === "cafe") flat += u.mult;
        else mult *= u.mult;
      }
    }
    mult *= 1 + ACH_BONUS * s.achievements.length;
    return flat * mult + incomePerSec() * 0.05;
  }, [incomePerSec]);

  const comboMult = () => 1 + stRef.current.combo * 0.05;

  const costOf = useCallback(
    (idx: number, n: number) => {
      const c0 = BUILDINGS[idx].custoBase * Math.pow(COST_MULT, stRef.current.counts[idx]);
      return c0 * ((Math.pow(COST_MULT, n) - 1) / (COST_MULT - 1)) * costMult();
    },
    [costMult],
  );

  const upCostOf = useCallback(
    (idx: number) => {
      const L = stRef.current.levels[idx];
      return BUILDINGS[idx].custoBase * 0.55 * Math.pow(L, 2.05) * costMult();
    },
    [costMult],
  );

  const maxAffordable = (idx: number) => {
    const s = stRef.current;
    const c0 = BUILDINGS[idx].custoBase * Math.pow(COST_MULT, s.counts[idx]) * costMult();
    const n = Math.floor(Math.log((s.money * (COST_MULT - 1)) / c0 + 1) / Math.log(COST_MULT));
    return Math.max(0, n);
  };

  const isAvailable = useCallback((idx: number) => {
    const s = stRef.current;
    const d = BUILDINGS[idx];
    return population() >= d.unlockPop && s.level >= d.unlockLevel && d.zone <= s.districts;
  }, [population]);

  const isNew = useCallback(
    (idx: number) => isAvailable(idx) && !seenRef.current.has(BUILDINGS[idx].id),
    [isAvailable],
  );

  const prestigeReady = () => stRef.current.runEarned >= PRESTIGE_MIN;
  const prestigeGain = () => starsForRun(stRef.current.runEarned);

  const makeSnap = useCallback((): GameSnap => {
    const s = stRef.current;
    const byCat: Record<Category, number> = { residencial: 0, comercio: 0, escritorio: 0, industrial: 0, servicos: 0 };
    for (let i = 0; i < BUILDINGS.length; i++) if (s.counts[i] > 0) byCat[BUILDINGS[i].cat] += s.counts[i];
    return {
      prediosTotal: s.counts.reduce((a, b) => a + b, 0),
      tiposUnicos: s.counts.filter((c) => c > 0).length,
      pop: population(),
      toques: s.toques,
      ganhoTotal: s.totalEarned,
      ganhoRun: s.runEarned,
      maxLevel: Math.max(...s.levels, 1),
      somaNiveis: s.levels.reduce((a, b) => a + b, 0),
      districts: s.districts,
      stars: s.stars,
      happiness: happiness(),
      level: s.level,
      byCat,
      tem: (id) => BUILDINGS.some((b, i) => b.id === id && s.counts[i] > 0),
    };
  }, [population, happiness]);

  const currentMission = useCallback(() => {
    const s = stRef.current;
    return MISSIONS.find((m) => !s.missionsClaimed.includes(m.id)) ?? null;
  }, []);

  const getEvent = () => {
    const e = eventRef.current;
    if (e && performance.now() < e.endsAt) return e;
    return null;
  };

  // ── ações ──────────────────────────────────────────────────────────
  const tapCity = useCallback(
    (x: number, y: number) => {
      const s = stRef.current;
      const now = performance.now();
      s.combo = now - s.lastTapAt < 700 ? Math.min(s.combo + 1, 20) : 0;
      s.lastTapAt = now;
      const v = tapValue() * comboMult();
      s.money += v;
      s.totalEarned += v;
      s.runEarned += v;
      s.xp += v * xpMult();
      s.toques++;
      rendererRef.current?.tapFx(x, y, "+" + money(v), s.combo);
      sfx.tap(s.combo);
    },
    [tapValue, xpMult],
  );

  const buyBuilding = useCallback(
    (idx: number, amountMode: 1 | 10 | -1) => {
      const s = stRef.current;
      if (!isAvailable(idx)) {
        sfx.deny();
        return;
      }
      let n = amountMode === -1 ? maxAffordable(idx) : amountMode;
      if (n < 1) {
        sfx.deny();
        return;
      }
      const cost = costOf(idx, n);
      if (s.money < cost) {
        sfx.deny();
        return;
      }
      s.money -= cost;
      s.counts[idx] += n;
      s.xp += cost * 0.4 * xpMult();
      sfx.buy();
      rendererRef.current?.celebrate("buy");
      if (s.counts[idx] === n) pushToast("Construído!", BUILDINGS[idx].nome, "buy");
    },
    [pushToast, costOf, isAvailable, xpMult],
  );

  const upgradeBuilding = useCallback(
    (idx: number) => {
      const s = stRef.current;
      if (s.counts[idx] < 1) {
        sfx.deny();
        return;
      }
      const cost = upCostOf(idx);
      if (s.money < cost) {
        sfx.deny();
        return;
      }
      s.money -= cost;
      const oldTier = tierIndexFor(s.levels[idx]);
      s.levels[idx]++;
      s.xp += cost * 0.3 * xpMult();
      const newTier = tierIndexFor(s.levels[idx]);
      if (newTier > oldTier) {
        sfx.levelup();
        rendererRef.current?.celebrate("buy");
        pushToast("Evolução visual!", `${BUILDINGS[idx].nome} → estágio ${newTier + 1}`, "level");
      } else {
        sfx.upgrade();
      }
    },
    [pushToast, upCostOf, xpMult],
  );

  const buyUpgrade = useCallback(
    (id: string) => {
      const s = stRef.current;
      const u = UPGRADES.find((x) => x.id === id);
      if (!u || s.upgrades.includes(id) || s.level < u.unlockLevel) return;
      if (s.money < u.custo) {
        sfx.deny();
        return;
      }
      s.money -= u.custo;
      s.upgrades.push(id);
      sfx.upgrade();
      rendererRef.current?.setUpgrades(s.upgrades);
      rendererRef.current?.celebrate("upgrade");
      pushToast("Melhoria ativa!", u.nome, "buy");
    },
    [pushToast],
  );

  const buyDistrict = useCallback(() => {
    const s = stRef.current;
    const next = DISTRICTS[s.districts];
    if (!next || s.level < next.levelReq || s.money < next.custo) {
      sfx.deny();
      return;
    }
    s.money -= next.custo;
    s.districts++;
    s.xp += next.custo * 0.5 * xpMult();
    sfx.levelup();
    rendererRef.current?.celebrate("levelup");
    pushToast("Novo distrito!", next.nome, "level");
  }, [pushToast, xpMult]);

  const claimMission = useCallback(() => {
    const s = stRef.current;
    const m = MISSIONS.find((x) => !s.missionsClaimed.includes(x.id));
    if (!m || !m.test(makeSnap())) {
      sfx.deny();
      return;
    }
    s.missionsClaimed.push(m.id);
    s.money += m.reward;
    s.totalEarned += m.reward;
    s.runEarned += m.reward;
    missionNotified.current = null;
    sfx.achieve();
    rendererRef.current?.celebrate("achieve");
    pushToast("Missão concluída!", `${m.nome} • +${money(m.reward)}`, "mission");
  }, [pushToast, makeSnap]);

  const doPrestige = useCallback(() => {
    const s = stRef.current;
    const gain = starsForRun(s.runEarned);
    if (gain < 1 || s.runEarned < PRESTIGE_MIN) {
      sfx.deny();
      return;
    }
    s.stars += gain;
    s.money = 25;
    s.runEarned = 0;
    s.counts = BUILDINGS.map(() => 0);
    s.levels = BUILDINGS.map(() => 1);
    s.upgrades = [];
    s.level = 1;
    s.xp = 0;
    s.districts = 1;
    s.missionsClaimed = [];
    eventRef.current = null;
    missionNotified.current = null;
    rendererRef.current?.setUpgrades([]);
    rendererRef.current?.setEvent(null);
    rendererRef.current?.celebrate("levelup");
    sfx.levelup();
    pushToast("Renascimento!", `+${gain} Estrela${gain > 1 ? "s" : ""} de Urbanista • renda +${gain * 10}%`, "level");
    save();
  }, [pushToast]);

  const collectOffline = useCallback(() => {
    if (offline) {
      stRef.current.money += offline.amount;
      stRef.current.totalEarned += offline.amount;
      stRef.current.runEarned += offline.amount;
      sfx.coin();
      setOffline(null);
    }
  }, [offline]);

  const toggleMute = useCallback(() => {
    const s = stRef.current;
    s.muted = !s.muted;
    sfx.setMuted(s.muted);
    save();
  }, []);

  const resetGame = useCallback(() => {
    localStorage.removeItem(SAVE_KEY);
    const fresh = defaultState();
    fresh.started = true;
    stRef.current = fresh;
    sfx.setMuted(false);
    hadSave.current = false;
    seenRef.current = new Set();
    firstSeenAt.current = new Map();
    eventRef.current = null;
    missionNotified.current = null;
    setOffline(null);
    pushToast("Cidade reiniciada", "Boa sorte, prefeito!", "info");
  }, [pushToast]);

  function save() {
    const s = stRef.current;
    s.lastSeen = Date.now();
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          money: s.money,
          totalEarned: s.totalEarned,
          runEarned: s.runEarned,
          counts: s.counts,
          levels: s.levels,
          upgrades: s.upgrades,
          achievements: s.achievements,
          level: s.level,
          xp: s.xp,
          districts: s.districts,
          stars: s.stars,
          missionsClaimed: s.missionsClaimed,
          toques: s.toques,
          startTime: s.startTime,
          lastSeen: s.lastSeen,
          muted: s.muted,
        }),
      );
    } catch {
      /* armazenamento cheio/indisponível */
    }
  }

  const start = useCallback(() => {
    sfx.unlock();
    sfx.setMuted(stRef.current.muted);
    const s = stRef.current;
    if (!s.started) {
      s.started = true;
      const elapsed = Math.min(OFFLINE_CAP_H * 3600, (Date.now() - s.lastSeen) / 1000);
      const ips = incomePerSec();
      if (hadSave.current && elapsed > 90 && ips > 0) {
        setOffline({ amount: ips * elapsed * OFFLINE_RATE, secs: elapsed });
      }
    }
    nextEventAt.current = performance.now() / 1000 + 70 + Math.random() * 40;
    setScreen("game");
  }, [incomePerSec]);

  // ── loop principal ─────────────────────────────────────────────────
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const renderer = new CityRenderer(cv);
    rendererRef.current = renderer;
    const s0 = stRef.current;
    renderer.setUpgrades(s0.upgrades);
    renderer.setSnapshot(s0.counts, s0.levels, s0.districts, 0);
    renderer.setPop(population());
    // prédios já disponíveis no load não mostram badge NOVO
    for (let i = 0; i < BUILDINGS.length; i++) {
      const d = BUILDINGS[i];
      if (population() >= d.unlockPop && s0.level >= d.unlockLevel && d.zone <= s0.districts) {
        seenRef.current.add(d.id);
      }
    }

    let raf = 0;
    let last = performance.now();
    let hudAcc = 0;
    let saveAcc = 0;
    let slowAcc = 0;

    const onResize = () => renderer.resize();
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    const onHide = () => save();
    document.addEventListener("visibilitychange", onHide);

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      const s = stRef.current;
      const nowSec = t / 1000;

      // economia
      const gain = incomePerSec() * dt;
      s.money += gain;
      s.totalEarned += gain;
      s.runEarned += gain;
      s.xp += gain * xpMult();

      // nível da cidade
      let need = levelXpNeed(s.level);
      while (s.xp >= need) {
        s.xp -= need;
        s.level++;
        need = levelXpNeed(s.level);
        sfx.levelup();
        renderer.celebrate("levelup");
        pushToast(`Nível ${s.level}!`, "Renda +5% • novos desbloqueios", "level");
      }

      // fim de evento
      if (eventRef.current && nowSec * 1000 > eventRef.current.endsAt) {
        eventRef.current = null;
        renderer.setEvent(null);
      }

      // checagens lentas (1x/s)
      slowAcc += dt;
      if (slowAcc > 1) {
        slowAcc = 0;
        const snap = makeSnap();

        // conquistas
        for (const a of ACHIEVEMENTS) {
          if (!s.achievements.includes(a.id) && a.test(snap)) {
            s.achievements.push(a.id);
            sfx.achieve();
            renderer.celebrate("achieve");
            pushToast(`Conquista: ${a.nome}`, a.desc + " • renda +2%", "achieve");
          }
        }

        // missão pronta (aviso único)
        const m = MISSIONS.find((x) => !s.missionsClaimed.includes(x.id));
        if (m && m.test(snap) && missionNotified.current !== m.id) {
          missionNotified.current = m.id;
          pushToast("Missão pronta!", `${m.nome} • colete a recompensa`, "mission");
        } else if (m && !m.test(snap) && missionNotified.current === m.id) {
          missionNotified.current = null;
        }

        // eventos aleatórios
        if (s.level >= 3 && nowSec > nextEventAt.current) {
          const pool = EVENTS.filter((e) => e.minLevel <= s.level);
          const ev = pool[Math.floor(Math.random() * pool.length)];
          if (ev.instant) {
            const bonus = incomePerSec() * (ev.instant === "income90" ? 90 : 180) + 50;
            s.money += bonus;
            s.totalEarned += bonus;
            s.runEarned += bonus;
            sfx.coin();
            renderer.celebrate("achieve");
            pushToast(ev.nome, `${ev.desc} • +${money(bonus)}`, "event");
          } else {
            eventRef.current = { def: ev, endsAt: performance.now() + ev.dur * 1000 };
            renderer.setEvent(ev.id);
            sfx.achieve();
            pushToast(ev.nome, `${ev.desc} • ${ev.dur}s`, "event");
          }
          nextEventAt.current = nowSec + 100 + Math.random() * 80;
        }

        // badge NOVO: some 15s após desbloquear
        for (let i = 0; i < BUILDINGS.length; i++) {
          const d = BUILDINGS[i];
          if (seenRef.current.has(d.id)) continue;
          const avail = population() >= d.unlockPop && s.level >= d.unlockLevel && d.zone <= s.districts;
          if (avail) {
            const at = firstSeenAt.current.get(d.id);
            if (at === undefined) firstSeenAt.current.set(d.id, nowSec);
            else if (nowSec - at > 15) seenRef.current.add(d.id);
          } else {
            firstSeenAt.current.delete(d.id);
          }
        }
      }

      // decaimento de combo
      if (performance.now() - s.lastTapAt > 700 && s.combo > 0) s.combo = 0;

      renderer.setSnapshot(s.counts, s.levels, s.districts, nowSec);
      renderer.setPop(population());
      renderer.frame(dt, nowSec);

      hudAcc += dt;
      if (hudAcc > 0.12) {
        hudAcc = 0;
        setTick((x) => x + 1);
      }
      saveAcc += dt;
      if (saveAcc > 5) {
        saveAcc = 0;
        save();
      }
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      document.removeEventListener("visibilitychange", onHide);
      save();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    stRef,
    screen,
    toasts,
    offline,
    showHelp,
    setShowHelp,
    settings,
    setSettings,
    hasSave: hadSave.current,
    start,
    tapCity,
    buyBuilding,
    upgradeBuilding,
    buyUpgrade,
    buyDistrict,
    claimMission,
    doPrestige,
    collectOffline,
    toggleMute,
    resetGame,
    incomePerSec,
    buildingIncome,
    tapValue,
    comboMult,
    population,
    happiness,
    services,
    costOf,
    upCostOf,
    maxAffordable,
    isAvailable,
    isNew,
    currentMission,
    getEvent,
    prestigeReady,
    prestigeGain,
    makeSnap,
    fmt,
  };
}
