import { useCallback, useEffect, useRef, useState } from "react";
import {
  ACHIEVEMENTS,
  ACH_BONUS,
  BUILDINGS,
  COST_MULT,
  LEVEL_INCOME_BONUS,
  OFFLINE_CAP_H,
  OFFLINE_RATE,
  UPGRADES,
  levelXpNeed,
} from "./data";
import { fmt, money } from "./format";
import { sfx } from "./audio";
import { CityRenderer } from "./render";

const SAVE_KEY = "solicity-save-v1";

export interface Toast {
  id: number;
  title: string;
  sub: string;
  kind: "level" | "achieve" | "info" | "buy";
}

export interface OfflineGain {
  amount: number;
  secs: number;
}

interface MutableState {
  money: number;
  totalEarned: number;
  counts: number[];
  upgrades: string[];
  achievements: string[];
  level: number;
  xp: number;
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
    counts: BUILDINGS.map(() => 0),
    upgrades: [],
    achievements: [],
    level: 1,
    xp: 0,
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
    s.counts = BUILDINGS.map((_, i) => Math.max(0, Number(d.counts?.[i]) || 0));
    s.upgrades = Array.isArray(d.upgrades) ? d.upgrades : [];
    s.achievements = Array.isArray(d.achievements) ? d.achievements : [];
    s.level = Math.max(1, Number(d.level) || 1);
    s.xp = Number(d.xp) || 0;
    s.toques = Number(d.toques) || 0;
    s.startTime = Number(d.startTime) || Date.now();
    s.lastSeen = Number(d.lastSeen) || Date.now();
    s.muted = !!d.muted;
    return { s, hadSave: true };
  } catch {
    return { s, hadSave: false };
  }
}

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

  const pushToast = useCallback((title: string, sub: string, kind: Toast["kind"]) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, title, sub, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3400);
  }, []);

  // ── métricas derivadas ─────────────────────────────────────────────
  const incomeMult = useCallback(() => {
    const s = stRef.current;
    let m = 1;
    for (const id of s.upgrades) {
      const u = UPGRADES.find((x) => x.id === id);
      if (u && u.tipo === "renda") m *= u.mult;
    }
    m *= Math.pow(1 + LEVEL_INCOME_BONUS, s.level - 1);
    m *= 1 + ACH_BONUS * s.achievements.length;
    return m;
  }, []);

  const incomePerSec = useCallback(() => {
    const s = stRef.current;
    let base = 0;
    for (let i = 0; i < BUILDINGS.length; i++) base += s.counts[i] * BUILDINGS[i].renda;
    return base * incomeMult();
  }, [incomeMult]);

  const tapValue = useCallback(() => {
    const s = stRef.current;
    let flat = 1 + (s.level - 1) * 0.5;
    let mult = 1;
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

  const population = useCallback(() => {
    const s = stRef.current;
    let p = 0;
    for (let i = 0; i < BUILDINGS.length; i++) p += s.counts[i] * BUILDINGS[i].pop;
    return p;
  }, []);

  const costOf = (idx: number, n: number) => {
    const c0 = BUILDINGS[idx].custoBase * Math.pow(COST_MULT, stRef.current.counts[idx]);
    return c0 * ((Math.pow(COST_MULT, n) - 1) / (COST_MULT - 1));
  };

  const maxAffordable = (idx: number) => {
    const s = stRef.current;
    const c0 = BUILDINGS[idx].custoBase * Math.pow(COST_MULT, s.counts[idx]);
    const n = Math.floor(Math.log((s.money * (COST_MULT - 1)) / c0 + 1) / Math.log(COST_MULT));
    return Math.max(0, n);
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
      s.xp += v;
      s.toques++;
      rendererRef.current?.tapFx(x, y, "+" + money(v), s.combo);
      sfx.tap(s.combo);
    },
    [tapValue],
  );

  const buyBuilding = useCallback(
    (idx: number, amountMode: 1 | 10 | -1) => {
      const s = stRef.current;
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
      sfx.buy();
      rendererRef.current?.celebrate("buy");
      if (s.counts[idx] === n) pushToast("Construído!", BUILDINGS[idx].nome, "buy");
    },
    [pushToast],
  );

  const buyUpgrade = useCallback(
    (id: string) => {
      const s = stRef.current;
      const u = UPGRADES.find((x) => x.id === id);
      if (!u || s.upgrades.includes(id)) return;
      if (s.money < u.custo) {
        sfx.deny();
        return;
      }
      s.money -= u.custo;
      s.upgrades.push(id);
      sfx.upgrade();
      rendererRef.current?.setUpgrades(s.upgrades);
      rendererRef.current?.celebrate("upgrade");
      const hint: Record<string, string> = {
        cafe: "ombrelones nas bancas",
        asfalto: "asfalto repintado",
        semaforo: "semáforos nas vias",
        plano: "árvores + 1 andar nos prédios",
        marketing: "toldos, outdoors e neon",
        metro: "VLT na avenida",
        solar: "painéis solares nos telhados",
        cincoG: "antenas 5G pulsando",
        turismo: "casas reformadas + balões",
        ia: "drones e hologramas",
      };
      pushToast("Melhoria ativa!", `${u.nome} • ${hint[id] ?? "cidade melhorou"}`, "buy");
    },
    [pushToast],
  );

  const collectOffline = useCallback(() => {
    if (offline) {
      stRef.current.money += offline.amount;
      stRef.current.totalEarned += offline.amount;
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
          counts: s.counts,
          upgrades: s.upgrades,
          achievements: s.achievements,
          level: s.level,
          xp: s.xp,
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
      // ganhos offline (só faz sentido com save prévio)
      const elapsed = Math.min(OFFLINE_CAP_H * 3600, (Date.now() - s.lastSeen) / 1000);
      const ips = incomePerSec();
      if (hadSave.current && elapsed > 90 && ips > 0) {
        setOffline({ amount: ips * elapsed * OFFLINE_RATE, secs: elapsed });
      }
    }
    setScreen("game");
  }, [incomePerSec]);

  // ── loop principal ─────────────────────────────────────────────────
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const renderer = new CityRenderer(cv);
    rendererRef.current = renderer;
    renderer.setSnapshot(stRef.current.counts, 0);
    renderer.setPop(population());

    let raf = 0;
    let last = performance.now();
    let hudAcc = 0;
    let saveAcc = 0;
    let achAcc = 0;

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
      s.xp += gain;

      // nível
      let need = levelXpNeed(s.level);
      while (s.xp >= need) {
        s.xp -= need;
        s.level++;
        need = levelXpNeed(s.level);
        sfx.levelup();
        renderer.celebrate("levelup");
        pushToast(`Nível ${s.level}!`, "Renda da cidade +5%", "level");
      }

      // conquistas (1x/seg)
      achAcc += dt;
      if (achAcc > 1) {
        achAcc = 0;
        const like = {
          prediosTotal: s.counts.reduce((a, b) => a + b, 0),
          tiposUnicos: s.counts.filter((c) => c > 0).length,
          tiposTotal: BUILDINGS.length,
          toques: s.toques,
          ganhoTotal: s.totalEarned,
        };
        for (const a of ACHIEVEMENTS) {
          if (!s.achievements.includes(a.id) && a.test(like)) {
            s.achievements.push(a.id);
            sfx.achieve();
            renderer.celebrate("achieve");
            pushToast(`Conquista: ${a.nome}`, a.desc + " • renda +2%", "achieve");
          }
        }
      }

      // decaimento de combo
      if (performance.now() - s.lastTapAt > 700 && s.combo > 0) s.combo = 0;

      renderer.setSnapshot(s.counts, nowSec);
      renderer.setPop(population());
      renderer.setUpgrades(s.upgrades);
      renderer.frame(dt, nowSec);

      // HUD ~8x/s
      hudAcc += dt;
      if (hudAcc > 0.12) {
        hudAcc = 0;
        setTick((x) => x + 1);
      }
      // autosave 5s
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
    buyUpgrade,
    collectOffline,
    toggleMute,
    resetGame,
    incomePerSec,
    tapValue,
    comboMult,
    population,
    costOf,
    maxAffordable,
    fmt,
  };
}
