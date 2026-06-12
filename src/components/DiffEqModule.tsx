import React, { useState, useEffect } from "react";
import { 
  Play, 
  RotateCcw, 
  Orbit, 
  Activity, 
  Flame, 
  Settings, 
  Calculator, 
  Info, 
  Lightbulb, 
  Compass,
  AlertTriangle,
  Award
} from "lucide-react";

interface DiffEqModuleProps {
  preset?: string | null;
  onClearPreset?: () => void;
}

export default function DiffEqModule({ preset, onClearPreset }: DiffEqModuleProps = {}) {
  const [activeTabSub, setActiveTabSub] = useState<"B" | "G">("B");

  // ==========================================
  // ESCENARIO B: DESCENSO CINEMÁTICO (EDO)
  // EDO: dH/dt = Empuje(t) - Atracción(t, H)
  // ==========================================
  const [initAltH0, setInitAltH0] = useState<number>(15000.0);
  const [dragKd, setDragKd] = useState<number>(0.12);
  const [thrustFactor, setThrustFactor] = useState<number>(450.0);
  const [crossoverThreshold, setCrossoverThreshold] = useState<number>(11000.0);
  const [stepSizeH, setStepSizeH] = useState<number>(0.5);
  const [maxTimeTime, setMaxTimeTime] = useState<number>(25.0);
  const [isCase2Active, setIsCase2Active] = useState<boolean>(false);

  // Advanced physical profiles
  const [thrustType, setThrustType] = useState<"constant" | "pulsed" | "decay">("constant");
  const [attractionType, setAttractionType] = useState<"gravity-only" | "gravity-drag" | "variable-g">("gravity-drag");

  // Solvers results for Escenario B
  interface EdoPoint {
    t: number;
    h: number;
  }
  const [eulerPts, setEulerPts] = useState<EdoPoint[]>([]);
  const [heunPts, setHeunPts] = useState<EdoPoint[]>([]);
  const [rk4Pts, setRk4Pts] = useState<EdoPoint[]>([]);
  
  // Crossed indices for each solver to compare accuracy
  const [crossoverTime, setCrossoverTime] = useState<number | null>(null);
  const [crossoverTimeEuler, setCrossoverTimeEuler] = useState<number | null>(null);
  const [crossoverTimeHeun, setCrossoverTimeHeun] = useState<number | null>(null);

  useEffect(() => {
    if (preset === "case2") {
      setActiveTabSub("B");
      loadCaseStudy2();
      if (onClearPreset) {
        onClearPreset();
      }
    }
  }, [preset]);

  const loadCaseStudy2 = () => {
    setIsCase2Active(true);
    setInitAltH0(15000.0);
    setDragKd(0.12);
    setThrustFactor(400.0); // "Empuje magnético contrario = 400 m/s"
    setCrossoverThreshold(2000.0); // "Alarma de colapso terrestre fijada en 2000 m"
    setStepSizeH(0.2);
    setMaxTimeTime(25.0);
    setThrustType("constant");
    setAttractionType("gravity-only");
  };

  // EDO Derivative dH/dt = Empuje(t) - Atracción(t, H)
  const evaluatedHdt = (t: number, h: number): number => {
    if (isCase2Active) {
      // "Prueba de EDO Descenso": Consumo/pérdida de altura fija = 1500 m/s
      // "Empuje magnético contrario" = 400 m/s
      // dH / dt = 400.0 - 1500.0 = -1100.0 m/s
      return 400.0 - 1500.0;
    }

    // 1. Calculate Electromagnetic Thrust
    let empuje = thrustFactor;
    if (thrustType === "pulsed") {
      empuje = thrustFactor * Math.pow(Math.cos(0.3 * t), 2);
    } else if (thrustType === "decay") {
      empuje = thrustFactor * Math.exp(-0.06 * t);
    }

    // 2. Calculate Atmospheric / Gravitational Attraction
    let atraccion = dragKd * h;
    if (attractionType === "gravity-only") {
      atraccion = 450 + 9.81 * 10; // gravity-dominated model matching same dimension scale
    } else if (attractionType === "variable-g") {
      atraccion = dragKd * h * (1.1 - h / 35000); // changes gravity influence relative to altitude
    }

    return empuje - atraccion;
  };

  const solveEdoDecay = () => {
    const h0 = initAltH0;
    const step = stepSizeH;
    const limit = maxTimeTime;
    const numSteps = Math.ceil(limit / step);

    // 1. SIMPLE EULER METHOD
    let ptsEuler: EdoPoint[] = [{ t: 0, h: h0 }];
    let currH = h0;
    let tempCrossEuler: number | null = null;
    for (let i = 1; i <= numSteps; i++) {
      const currT = (i - 1) * step;
      const nextT = i * step;
      const dh = evaluatedHdt(currT, currH);
      const nextH = Math.max(0, currH + step * dh);

      if (tempCrossEuler === null && currH >= crossoverThreshold && nextH < crossoverThreshold) {
        const fraction = (currH - crossoverThreshold) / (currH - nextH);
        tempCrossEuler = currT + fraction * step;
      }
      ptsEuler.push({ t: nextT, h: nextH });
      currH = nextH;
    }
    setEulerPts(ptsEuler);
    setCrossoverTimeEuler(tempCrossEuler);

    // 2. HEUN'S METHOD (Euler mejorado)
    let ptsHeun: EdoPoint[] = [{ t: 0, h: h0 }];
    currH = h0;
    let tempCrossHeun: number | null = null;
    for (let i = 1; i <= numSteps; i++) {
      const currT = (i - 1) * step;
      const nextT = i * step;
      
      const k1 = evaluatedHdt(currT, currH);
      const hPredictor = Math.max(0, currH + step * k1);
      const k2 = evaluatedHdt(nextT, hPredictor);
      
      const nextH = Math.max(0, currH + (step / 2.0) * (k1 + k2));

      if (tempCrossHeun === null && currH >= crossoverThreshold && nextH < crossoverThreshold) {
        const fraction = (currH - crossoverThreshold) / (currH - nextH);
        tempCrossHeun = currT + fraction * step;
      }
      ptsHeun.push({ t: nextT, h: nextH });
      currH = nextH;
    }
    setHeunPts(ptsHeun);
    setCrossoverTimeHeun(tempCrossHeun);

    // 3. RUNGE-KUTTA 4TH ORDER (RK4)
    let ptsRk4: EdoPoint[] = [{ t: 0, h: h0 }];
    currH = h0;
    let tempCrossTime: number | null = null;

    for (let i = 1; i <= numSteps; i++) {
      const currT = (i - 1) * step;
      const nextT = i * step;

      const k1 = evaluatedHdt(currT, currH);
      const k2 = evaluatedHdt(currT + step / 2.0, currH + (step * k1) / 2.0);
      const k3 = evaluatedHdt(currT + step / 2.0, currH + (step * k2) / 2.0);
      const k4 = evaluatedHdt(nextT, currH + step * k3);

      const nextH = Math.max(0, currH + (step / 6.0) * (k1 + 2.0 * k2 + 2.0 * k3 + k4));
      
      // Interpolate precise crossover time if crossover is met
      if (tempCrossTime === null && currH >= crossoverThreshold && nextH < crossoverThreshold) {
        // Linear interpolation for exact crossover instant
        const fraction = (currH - crossoverThreshold) / (currH - nextH);
        tempCrossTime = currT + fraction * step;
      }

      ptsRk4.push({ t: nextT, h: nextH });
      currH = nextH;
    }
    setRk4Pts(rk4Pts.length >= 0 ? ptsRk4 : []);
    setCrossoverTime(tempCrossTime);
  };

  // ==========================================
  // ESCENARIO G: COYUNTURA SOCIAL DE PÁNICO (EDO Vectorial)
  // Coupled Equations System:
  // dE/dt = -a * E * A + b * M * A   [Escépticos]
  // dA/dt =  a * E * A - c * A * M   [Alarmados]
  // dM/dt =  k * A - r * M           [Periodistas / Medios]
  // ==========================================
  const [initE, setInitE] = useState<number>(95.0); // % Initial skeptics
  const [initA, setInitA] = useState<number>(4.0);  // % Initial alarmed
  const [initM, setInitM] = useState<number>(1.0);  // % Initial media reportings
  
  const [paramContagionA, setParamContagionA] = useState<number>(0.15); // a: skepticism contagious to panic
  const [paramReversibilityB, setParamReversibilityB] = useState<number>(0.03); // b: skepticism media conversion
  const [paramAttenuationC, setParamAttenuationC] = useState<number>(0.08);    // c: media calming down panics
  const [paramPressK, setParamPressK] = useState<number>(0.18);          // k: press generation rate
  const [paramForgetR, setParamForgetR] = useState<number>(0.10);        // r: forgetfulness

  const [coupledMethod, setCoupledMethod] = useState<"rk4" | "heun">("rk4");

  interface CoupledPoint {
    t: number;
    E: number; // Escépticos
    A: number; // Alarmados
    M: number; // Medios
  }
  const [coupledPts, setCoupledPts] = useState<CoupledPoint[]>([]);
  const [crisisLabel, setCrisisLabel] = useState<string>("Bajo control");

  // Multi-coupled EDO derivatives
  const evaluateCoupledDerivatives = (
    t: number,
    state: number[] // [E, A, M]
  ): number[] => {
    const e_val = state[0];
    const a_val = state[1];
    const m_val = state[2];

    const dEdt = -paramContagionA * e_val * a_val + paramReversibilityB * m_val * a_val;
    const dAdt = paramContagionA * e_val * a_val - paramAttenuationC * a_val * m_val;
    const dMdt = paramPressK * a_val - paramForgetR * m_val;

    return [dEdt, dAdt, dMdt];
  };

  const applyPreset = (type: "disipado" | "endemico" | "masificado") => {
    if (type === "disipado") {
      setInitE(95.0);
      setInitA(4.0);
      setInitM(1.0);
      setParamContagionA(0.04);
      setParamAttenuationC(0.18);
      setParamReversibilityB(0.05);
      setParamPressK(0.05);
      setParamForgetR(0.15);
    } else if (type === "endemico") {
      setInitE(85.0);
      setInitA(12.0);
      setInitM(3.0);
      setParamContagionA(0.15);
      setParamAttenuationC(0.07);
      setParamReversibilityB(0.03);
      setParamPressK(0.12);
      setParamForgetR(0.10);
    } else {
      setInitE(90.0);
      setInitA(9.0);
      setInitM(1.0);
      setParamContagionA(0.28);
      setParamAttenuationC(0.015);
      setParamReversibilityB(0.01);
      setParamPressK(0.25);
      setParamForgetR(0.05);
    }
  };

  const solveCoupledSocial = () => {
    const step = 0.25; // fixed fine-grained step size for Euler acoupled simulation
    const limit = 40.0; // 40 days
    const totalSteps = Math.ceil(limit / step);

    let state = [initE, initA, initM];
    let pts: CoupledPoint[] = [{ t: 0, E: state[0], A: state[1], M: state[2] }];

    for (let i = 1; i <= totalSteps; i++) {
      const currT = (i - 1) * step;
      const nextT = i * step;

      if (coupledMethod === "rk4") {
        // RK4 coefficients vectors
        const k1 = evaluateCoupledDerivatives(currT, state);
        
        const stateK2 = state.map((v, idx) => v + (step * k1[idx]) / 2.0);
        const k2 = evaluateCoupledDerivatives(currT + step / 2.0, stateK2);

        const stateK3 = state.map((v, idx) => v + (step * k2[idx]) / 2.0);
        const k3 = evaluateCoupledDerivatives(currT + step / 2.0, stateK3);

        const stateK4 = state.map((v, idx) => v + step * k3[idx]);
        const k4 = evaluateCoupledDerivatives(nextT, stateK4);

        // Perform updates
        state = state.map((currVal, idx) => {
          const delta = (step / 6.0) * (k1[idx] + 2.0 * k2[idx] + 2.0 * k3[idx] + k4[idx]);
          // Guard boundaries values between 0 and 100 for safety
          return Math.max(0.001, Math.min(100.0, currVal + delta));
        });
      } else {
        // Heun method vectorized
        const f0 = evaluateCoupledDerivatives(currT, state);
        const statePredictor = state.map((v, idx) => v + step * f0[idx]);
        const f1 = evaluateCoupledDerivatives(nextT, statePredictor);

        state = state.map((currVal, idx) => {
          const delta = (step / 2.0) * (f0[idx] + f1[idx]);
          return Math.max(0.001, Math.min(100.0, currVal + delta));
        });
      }

      pts.push({ t: nextT, E: state[0], A: state[1], M: state[2] });
    }

    setCoupledPts(pts);

    // Dynamic label Classification
    const lastA = state[1]; // panic percent at day 40
    if (lastA < 6.0) {
      setCrisisLabel("DISIPANDO🟢 • CRISIS CONTROLADA Y DISIPADA");
    } else if (lastA >= 6.0 && lastA <= 30.0) {
      setCrisisLabel("ESTABILIZANDO🟡 • HISTERIA LOCALIZADA EN EQUILIBRIO");
    } else {
      setCrisisLabel("MASIFICANDO O CONTAGIO EXTREMO🔴 • ALERTA DE PÁNICO NACIONAL");
    }
  };

  useEffect(() => {
    if (activeTabSub === "B") {
      solveEdoDecay();
    } else {
      solveCoupledSocial();
    }
  }, [
    activeTabSub,
    initAltH0, dragKd, thrustFactor, crossoverThreshold, stepSizeH, maxTimeTime,
    initE, initA, initM, paramContagionA, paramReversibilityB, paramAttenuationC, paramPressK, paramForgetR,
    thrustType, attractionType, coupledMethod
  ]);

  return (
    <div className="space-y-6 animate-fadeIn font-sans" id="diffeq-workspace">
      
      {/* Simulation Subtabs */}
      <div className="flex border-b border-slate-800 gap-2 pb-px" id="diffeq-scenarios-subtabs">
        <button
          onClick={() => setActiveTabSub("B")}
          className={`px-4 py-2.5 text-xs font-mono font-black border-t-2 uppercase ${
            activeTabSub === "B"
              ? "border-cyan-400 text-cyan-400 bg-cyan-950/20"
              : "border-transparent text-slate-450 hover:text-slate-200"
          }`}
        >
          🛰️ Escenario B • Descenso Cinemático EDO
        </button>
        <button
          onClick={() => setActiveTabSub("G")}
          className={`px-4 py-2.5 text-xs font-mono font-black border-t-2 uppercase flex items-center gap-1.5 ${
            activeTabSub === "G"
              ? "border-rose-450 text-rose-450 bg-rose-950/20"
              : "border-transparent text-slate-450 hover:text-slate-200"
          }`}
        >
          👥 Escenario G • Coyuntura y Contagio Social (Rumores FANI)
        </button>
      </div>

      {activeTabSub === "B" ? (
        // ESCENARIO B CONTENT
        <div className="space-y-6" id="esc-b-container">
          
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] uppercase font-mono bg-cyan-500/10 text-cyan-400 px-2 py-0.5 rounded border border-cyan-500/20 font-bold block w-fit mb-1">
                Ecuación Diferencial de Altitud Balística
              </span>
              <h3 className="text-lg font-black text-white uppercase font-mono">
                Decay de Altitud de Descenso FANI ($dH/dt$)
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed max-w-2xl mt-1">
                Simulación del ingreso orbital cinemático. El FANI desciende frenado por la densidad de la atmósfera local frente a su empuje térmico, resolviendo la EDO por RK4, Heun y Euler simultáneamente.
              </p>
            </div>

            <button
              onClick={loadCaseStudy2}
              className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-cyan-700 text-white font-mono font-bold text-xs rounded-xl border border-cyan-500 flex items-center gap-2 cursor-pointer shrink-0"
              id="btn-casodeestudio-2"
            >
              <Award className="w-4 h-4 text-emerald-300" /> Cargar Caso De Estudio 2
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Left Parameters */}
            <div className="lg:col-span-5 bg-slate-900/60 border border-slate-800 p-5 rounded-xl space-y-4">
              <span className="text-xs font-mono font-bold text-slate-400 block uppercase border-b border-slate-800 pb-2">
                ⚙️ Configuración Cinética EDO
              </span>

              <div className="bg-slate-950 p-2.5 text-center rounded-lg border border-slate-900 space-y-1">
                <span className="text-[10px] text-slate-500 font-mono block uppercase">Ecuación de Descenso ATM</span>
                <div className="text-xs font-mono font-bold text-cyan-400">
                  dH/dt = Empuje(t) - Atracción(t, H)
                </div>
              </div>

              {/* Selectors for Physical Modeling Profiles */}
              <div className="space-y-3 pt-1 border-t border-slate-850">
                <div className="space-y-1">
                  <label className="text-slate-405 font-mono text-[9px] uppercase font-bold tracking-wider block">Perfil de Empuje EM ($Empuje(t)$):</label>
                  <select
                    value={thrustType}
                    onChange={(e) => setThrustType(e.target.value as any)}
                    className="w-full p-2 bg-slate-950 border border-slate-800 text-slate-300 rounded-xl font-mono text-xs focus:ring-1 focus:ring-cyan-500 focus:outline-none cursor-pointer"
                  >
                    <option value="constant">Constante: E₀ = {thrustFactor} N/kg</option>
                    <option value="pulsed">Pulsante Magnético: E₀ · cos²(0.3·t)</option>
                    <option value="decay">Reactor Agotado: E₀ · e^(-0.06·t)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-slate-405 font-mono text-[9px] uppercase font-bold tracking-wider block">Perfil de Atracción ($Atracción(t, H)$):</label>
                  <select
                    value={attractionType}
                    onChange={(e) => setAttractionType(e.target.value as any)}
                    className="w-full p-2 bg-slate-950 border border-slate-800 text-slate-300 rounded-xl font-mono text-xs focus:ring-1 focus:ring-cyan-500 focus:outline-none cursor-pointer"
                  >
                    <option value="gravity-drag">Fricción Aire: kd · H(t)</option>
                    <option value="gravity-only">Atracción Constante Equivalente</option>
                    <option value="variable-g">Gravedad + Densidad No Uniforme</option>
                  </select>
                </div>
              </div>

              {/* Input Sliders */}
              <div className="space-y-3.5 text-xs pt-2 border-t border-slate-850">
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-405">Altitud Inicial (H₀):</span>
                    <span className="text-white font-mono font-bold">{initAltH0.toLocaleString()} m</span>
                  </div>
                  <input
                    type="range" min="5000" max="25000" step="1000" value={initAltH0}
                    onChange={(e) => setInitAltH0(parseFloat(e.target.value))}
                    className="w-full accent-cyan-500 cursor-pointer bg-slate-850 h-1 rounded"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-405">Coeficiente Fricción Aire (kd):</span>
                    <span className="text-white font-mono font-bold">{dragKd.toFixed(3)}</span>
                  </div>
                  <input
                    type="range" min="0.02" max="0.4" step="0.01" value={dragKd}
                    onChange={(e) => setDragKd(parseFloat(e.target.value))}
                    className="w-full accent-cyan-500 cursor-pointer bg-slate-850 h-1"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-405">Base Empuje Térmico (Thrust):</span>
                    <span className="text-white font-mono font-bold">{thrustFactor.toFixed(0)} N/kg</span>
                  </div>
                  <input
                    type="range" min="50" max="1200" step="50" value={thrustFactor}
                    onChange={(e) => setThrustFactor(parseFloat(e.target.value))}
                    className="w-full accent-rose-500 cursor-pointer bg-slate-850 h-1"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-405">Umbral de Cruce Sensor:</span>
                    <span className="text-cyan-405 font-mono font-bold">{crossoverThreshold.toLocaleString()} m</span>
                  </div>
                  <input
                    type="range" min="1000" max="14400" step="100" value={crossoverThreshold}
                    onChange={(e) => setCrossoverThreshold(parseFloat(e.target.value))}
                    className="w-full accent-cyan-550 cursor-pointer bg-slate-850 h-1"
                  />
                  <div className="flex gap-1.5 pt-1 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setCrossoverThreshold(11000)}
                      className={`px-2 py-0.5 rounded text-[9px] font-mono border cursor-pointer transition ${
                        crossoverThreshold === 11000
                          ? "bg-cyan-500/10 text-cyan-400 border-cyan-550"
                          : "bg-slate-950 text-slate-405 border-slate-850 hover:bg-slate-900"
                      }`}
                    >
                      ✈️ Espacio Comercial (11,000m)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCrossoverThreshold(2000)}
                      className={`px-2 py-0.5 rounded text-[9px] font-mono border cursor-pointer transition ${
                        crossoverThreshold === 2000
                          ? "bg-cyan-500/10 text-cyan-400 border-cyan-550"
                          : "bg-slate-950 text-slate-405 border-slate-850 hover:bg-slate-900"
                      }`}
                    >
                      📡 Sensor de Terminal (2,000m)
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-405">Paso de Integración (h):</span>
                    <span className="text-white font-mono font-bold">{stepSizeH} s</span>
                  </div>
                  <input
                    type="range" min="0.1" max="2.0" step="0.1" value={stepSizeH}
                    onChange={(e) => setStepSizeH(parseFloat(e.target.value))}
                    className="w-full accent-cyan-500 cursor-pointer bg-slate-850 h-1"
                  />
                </div>
              </div>
            </div>

            {/* Right Plots */}
            <div className="lg:col-span-7 space-y-4">
              
              {/* EDO Descenso Plot Area */}
              <div className="bg-[#0b0f19] border border-slate-800 p-5 rounded-xl space-y-4">
                <div className="flex justify-between items-center border-b border-slate-850 pb-2.5">
                  <span className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Compass className="w-4 h-4 text-cyan-500 animate-spin-slow" />
                    Gráfico Comparativo de Decadencia de Altura (RK4 vs Heun vs Euler)
                  </span>
                  <div className="flex gap-3 text-[9px] font-mono font-bold uppercase flex-wrap">
                    <span className="flex items-center gap-1">
                      <span className="w-3 h-1 bg-red-500 rounded block"></span> Euler
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-3 h-1 bg-yellow-500 rounded block"></span> Heun
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-3 h-1 bg-emerald-500 rounded block"></span> RK4
                    </span>
                  </div>
                </div>

                {/* SVG lines */}
                <div className="bg-[#02050f] rounded-xl border border-slate-950 p-2 relative">
                  <svg viewBox="0 0 600 200" className="w-full h-auto block select-none">
                    
                    {/* Commercial Flight Airspace Zone (10,000m - 12,000m) */}
                    <g>
                      <rect
                        x={50}
                        y={20 + (1 - 12000 / 22000) * 140}
                        width={520}
                        height={((12000 - 10000) / 22000) * 140}
                        fill="#0284c7"
                        fillOpacity="0.12"
                      />
                      <line
                        x1={50} y1={20 + (1 - 12000 / 22000) * 140}
                        x2={570} y2={20 + (1 - 12000 / 22000) * 140}
                        stroke="#0284c7" strokeWidth="0.75" strokeDasharray="2 3" strokeOpacity="0.4"
                      />
                      <line
                        x1={50} y1={20 + (1 - 10000 / 22000) * 140}
                        x2={570} y2={20 + (1 - 10000 / 22000) * 140}
                        stroke="#0284c7" strokeWidth="0.75" strokeDasharray="2 3" strokeOpacity="0.4"
                      />
                      <text
                        x={60}
                        y={20 + (1 - 11000 / 22000) * 140 + 3.5}
                        className="text-[8px] font-mono fill-sky-400 font-black tracking-widest opacity-85"
                      >
                        ✈️ ESPACIO AÉREO COMERCIAL (10,000m - 12,000m)
                      </text>
                    </g>

                    {/* Horizontal threshold crossover line */}
                    {crossoverThreshold && (
                      <g>
                        <line
                          x1={50} y1={20 + (1 - crossoverThreshold / 22000) * 140}
                          x2={570} y2={20 + (1 - crossoverThreshold / 22000) * 140}
                          stroke="#ef4444" strokeWidth="1.25" strokeDasharray="4 4"
                        />
                        <text
                          x={540} y={15 + (1 - crossoverThreshold / 22000) * 140}
                          className="text-[8.5px] font-mono fill-rose-450 font-black uppercase text-right"
                          textAnchor="end"
                        >
                          Sensor: {crossoverThreshold.toLocaleString()} m
                        </text>
                      </g>
                    )}

                    {/* Time ticks bottom */}
                    {[0, 5, 10, 15, 20, 25].map((tVal, idx) => {
                      const sx = 50 + (tVal / 25) * 520;
                      return (
                        <g key={idx}>
                          <line x1={sx} y1={20} x2={sx} y2={175} stroke="#111827" strokeWidth="0.8" />
                          <text x={sx} y={188} textAnchor="middle" className="text-[8px] font-mono fill-slate-500">{tVal}s</text>
                        </g>
                      );
                    })}

                    {/* Altitudes grid markers left */}
                    {[0, 5000, 10000, 15000, 20000].map((hVal, idx) => {
                      const sy = 20 + (1 - hVal / 22000) * 140;
                      return (
                        <g key={idx}>
                          <line x1={50} y1={sy} x2={570} y2={sy} stroke="#111827" strokeWidth="0.8" />
                          <text x={42} y={sy + 3} textAnchor="end" className="text-[8px] font-mono fill-slate-550">{hVal.toLocaleString()}m</text>
                        </g>
                      );
                    })}

                    {/* Euler line (Dashed) */}
                    {eulerPts.length > 1 && (
                      <path
                        d={eulerPts.map((p, idx) => {
                          const sx = 50 + (p.t / 25) * 520;
                          const sy = 20 + (1 - p.h / 22000) * 140;
                          return `${idx === 0 ? "M" : "L"} ${sx} ${Math.max(20, Math.min(175, sy))}`;
                        }).join(" ")}
                        fill="none" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.8"
                      />
                    )}

                    {/* Heun line */}
                    {heunPts.length > 1 && (
                      <path
                        d={heunPts.map((p, idx) => {
                          const sx = 50 + (p.t / 25) * 520;
                          const sy = 20 + (1 - p.h / 22000) * 140;
                          return `${idx === 0 ? "M" : "L"} ${sx} ${Math.max(20, Math.min(175, sy))}`;
                        }).join(" ")}
                        fill="none" stroke="#eab308" strokeWidth="1.8" strokeDasharray="1 1" opacity="0.8"
                      />
                    )}

                    {/* RK4 line */}
                    {rk4Pts.length > 1 && (
                      <path
                        d={rk4Pts.map((p, idx) => {
                          const sx = 50 + (p.t / 25) * 520;
                          const sy = 20 + (1 - p.h / 22000) * 140;
                          return `${idx === 0 ? "M" : "L"} ${sx} ${Math.max(20, Math.min(175, sy))}`;
                        }).join(" ")}
                        fill="none" stroke="#10b981" strokeWidth="2.5"
                      />
                    )}

                  </svg>
                </div>
              </div>

              {/* Deductions and case result */}
              <div className="bg-[#0b101f]/75 border border-slate-850 p-5 rounded-xl space-y-4">
                <div className="text-xs font-mono font-bold text-slate-350 block uppercase tracking-wider">
                  📡 Análisis de Cruces Estáticos & Variación de Solvers
                </div>
                
                {/* Multi-Solvers Second Exact Crossover comparison cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs font-mono">
                  
                  {/* Euler */}
                  <div className="p-3 bg-slate-950/80 rounded-xl border border-rose-900/40 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded bg-rose-500 animate-pulse"></span>
                      <span className="text-rose-400 font-extrabold text-[9px] uppercase">Euler Simple</span>
                    </div>
                    <span className="text-white font-black text-xs block">
                      {crossoverTimeEuler ? `${crossoverTimeEuler.toFixed(5)} s` : "N/A (No cruza)"}
                    </span>
                    <span className="text-slate-500 text-[8px] block">Error local: O(h²)</span>
                  </div>

                  {/* Heun */}
                  <div className="p-3 bg-slate-950/80 rounded-xl border border-yellow-905/40 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded bg-yellow-500"></span>
                      <span className="text-yellow-405 font-extrabold text-[9px] uppercase">Heun (Euler Mod)</span>
                    </div>
                    <span className="text-white font-black text-xs block">
                      {crossoverTimeHeun ? `${crossoverTimeHeun.toFixed(5)} s` : "N/A (No cruza)"}
                    </span>
                    <span className="text-slate-500 text-[8px] block">Error local: O(h³)</span>
                  </div>

                  {/* RK4 */}
                  <div className="p-3 bg-[#022213]/40 rounded-xl border border-emerald-800/40 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded bg-emerald-500 animate-ping absolute opacity-70"></span>
                      <span className="w-2.5 h-2.5 rounded bg-emerald-500 relative"></span>
                      <span className="text-emerald-400 font-extrabold text-[9px] uppercase">Runge-Kutta 4</span>
                    </div>
                    <span className="text-cyan-400 font-black text-xs block">
                      {crossoverTime ? `${crossoverTime.toFixed(5)} s` : "N/A (No cruza)"}
                    </span>
                    <span className="text-emerald-500 text-[8px] block font-semibold">Error local: O(h⁵) (Óptimo)</span>
                  </div>

                </div>

                <div className="bg-[#030612]/95 border border-slate-900 p-4 rounded-xl flex items-start gap-3 text-xs leading-relaxed">
                  <Lightbulb className="w-5 h-5 text-cyan-405 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="font-bold text-white uppercase block font-mono text-[10px]">Deducción de Estabilidad de Pasos EDO</span>
                    <p className="text-slate-450">
                      Con un paso de integración de <strong className="text-white">{stepSizeH}s</strong>, el método de <strong className="text-rose-455 font-mono">Euler</strong> acumula error local de truncamiento de orden <strong className="text-white">O(h²)</strong> que desvía la trayectoria descendente debido a la falta de términos correctores de pendiente. 
                      El solucionador de <strong className="text-yellow-405 font-mono">Heun</strong> ajusta la pendiente usando una predicción de paso adelantado de segundo orden <strong className="text-white">O(h³)</strong>. 
                      Por último, <strong className="text-emerald-450 font-mono">Runge-Kutta de 4to Orden</strong> amortigua las derivadas cruzadas calculando cuatro sub-pendientes intermedias logrando orden de precisión de convergencia <strong className="text-white text-[11px] font-semibold">O(h⁵)</strong>.
                    </p>
                  </div>
                </div>
              </div>

            </div>

          </div>

        </div>
      ) : (
        // ESCENARIO G CONTENT (COYUNTURA Y CONTAGIO SOCIAL RUMORES)
        <div className="space-y-6" id="esc-g-container">
          
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] uppercase font-mono bg-rose-500/10 text-rose-450 px-2.5 py-1 rounded border border-rose-500/20 font-bold block w-fit mb-1.5 animate-pulse">
                Dinamizar Coyuntura de Pánico y Contagio (EDO Vectorial Acoplada)
              </span>
              <h3 className="text-lg font-black text-white uppercase font-mono">
                Vectorización Epidémica de Opinión Social frente al Avistamiento FANI
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed max-w-4xl">
                Modelamiento matemático del contagio y la histeria social generada por avistamientos masivos. Analiza cómo tres fracciones del sistema —<strong className="text-cyan-400 font-mono">Escépticos (E)</strong>, <strong className="text-rose-400 font-mono">Alarmados (A)</strong> y <strong className="text-purple-400 font-mono">Medios de Comunicación (M)</strong>— interactúan dinámicamente según el nivel de control de la información (<strong className="text-purple-300">c</strong>) y otros coeficientes, con resolución numérica paralela por Heun o Runge-Kutta de 4to Orden.
              </p>
            </div>
            
            <div className="flex flex-row md:flex-col gap-1.5 shrink-0">
              <span className="text-[10px] font-mono text-slate-450 uppercase font-black block mb-0.5">Presets Temáticos:</span>
              <div className="flex gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => applyPreset("disipado")}
                  className="px-2 py-1.5 bg-emerald-950/20 text-emerald-400 border border-emerald-500/35 hover:bg-emerald-950/50 rounded-lg text-[9px] font-mono font-bold cursor-pointer transition uppercase"
                >
                  🟢 Disipación Calma
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset("endemico")}
                  className="px-2 py-1.5 bg-yellow-950/20 text-yellow-400 border border-yellow-500/35 hover:bg-yellow-950/50 rounded-lg text-[9px] font-mono font-bold cursor-pointer transition uppercase"
                >
                  🟡 Ciclo Endémico
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset("masificado")}
                  className="px-2 py-1.5 bg-rose-950/20 text-rose-400 border border-rose-500/35 hover:bg-rose-950/50 rounded-lg text-[9px] font-mono font-bold cursor-pointer transition uppercase"
                >
                  🔴 Crisis Social
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Left Parameters Toolbar */}
            <div className="lg:col-span-5 bg-slate-900/60 border border-slate-800 p-5 rounded-xl space-y-4">
              
              <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                <span className="text-xs font-mono font-bold text-slate-350 block uppercase">
                  ⚙️ Parámetros de Simulación EDO
                </span>
                
                {/* Method selector toggle */}
                <div className="flex gap-1 bg-[#02050f] p-1 rounded-lg border border-slate-850">
                  <button
                    onClick={() => setCoupledMethod("rk4")}
                    className={`px-2 py-1 text-[9px] font-mono font-bold rounded-md cursor-pointer transition ${
                      coupledMethod === "rk4"
                        ? "bg-rose-950/40 text-rose-400 border border-rose-500/20"
                        : "text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    RK4
                  </button>
                  <button
                    onClick={() => setCoupledMethod("heun")}
                    className={`px-2 py-1 text-[9px] font-mono font-bold rounded-md cursor-pointer transition ${
                      coupledMethod === "heun"
                        ? "bg-purple-950/40 text-purple-400 border border-purple-500/20"
                        : "text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    Heun
                  </button>
                </div>
              </div>

              {/* Sliders parameters */}
              <div className="space-y-3.5 text-xs">
                
                {/* Mathematical notation showcase */}
                <div className="bg-slate-950 p-2 text-center rounded-lg border border-slate-900/80 space-y-1 font-mono text-[10.5px]">
                  <div className="text-slate-400 flex flex-col gap-0.5 text-left pl-2">
                    <span>dy1/dt (dE/dt) = −a·E·A + b·M·A</span>
                    <span>dy2/dt (dA/dt) = a·E·A − c·A·M</span>
                    <span>dy3/dt (dM/dt) = k·A − r·M</span>
                  </div>
                </div>

                <div className="border-t border-slate-850 pt-2 space-y-3">
                  <span className="text-[10px] uppercase font-mono font-bold text-slate-500 block mb-1">
                    👥 Poblaciones Iniciales (% de la Urbana)
                  </span>
                  
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono">
                      <span className="text-cyan-400">Escépticos Iniciales (E):</span>
                      <span className="text-white font-bold">{initE}%</span>
                    </div>
                    <input
                      type="range" min="30" max="98" step="1" value={initE}
                      onChange={(e) => setInitE(parseFloat(e.target.value))}
                      className="w-full accent-cyan-500 cursor-pointer bg-slate-850 h-1 rounded"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between font-mono font-semibold">
                      <span className="text-rose-450">Alarmados Iniciales (A):</span>
                      <span className="text-white font-bold">{initA}%</span>
                    </div>
                    <input
                      type="range" min="1" max="50" step="1" value={initA}
                      onChange={(e) => setInitA(parseFloat(e.target.value))}
                      className="w-full accent-rose-550 cursor-pointer bg-slate-850 h-1 rounded"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between font-mono font-semibold">
                      <span className="text-purple-450">Medios Iniciales (M):</span>
                      <span className="text-white font-bold">{initM}%</span>
                    </div>
                    <input
                      type="range" min="0" max="15" step="1" value={initM}
                      onChange={(e) => setInitM(parseFloat(e.target.value))}
                      className="w-full accent-purple-550 cursor-pointer bg-slate-850 h-1 rounded"
                    />
                  </div>
                </div>

                <div className="border-t border-slate-850 pt-3.5 space-y-3">
                  <span className="text-[10px] uppercase font-mono font-bold text-slate-500 block mb-1">
                    ⚙️ Constantes / Tasas Dinámicas
                  </span>

                  <div className="space-y-1">
                    <div className="flex justify-between font-mono">
                      <span className="text-slate-400">Tasa Contagio Alarma (a):</span>
                      <span className="text-cyan-400 font-bold">{paramContagionA.toFixed(3)}</span>
                    </div>
                    <input
                      type="range" min="0.005" max="0.40" step="0.005" value={paramContagionA}
                      onChange={(e) => setParamContagionA(parseFloat(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer bg-slate-850 h-1"
                    />
                    <div className="text-[9px] text-slate-550 italic leading-none font-mono">Multiplicador por contacto entre E y A</div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between font-mono">
                      <span className="text-slate-400">Conversión por Divulgador (b):</span>
                      <span className="text-emerald-400 font-bold">{paramReversibilityB.toFixed(3)}</span>
                    </div>
                    <input
                      type="range" min="0.005" max="0.20" step="0.005" value={paramReversibilityB}
                      onChange={(e) => setParamReversibilityB(parseFloat(e.target.value))}
                      className="w-full accent-emerald-550 cursor-pointer bg-slate-850 h-1"
                    />
                    <div className="text-[9px] text-slate-550 italic leading-none font-mono">Efecto educador de medios sobre escepticismo</div>
                  </div>

                  <div className="space-y-1 bg-purple-950/20 p-2 rounded-lg border border-purple-900/30">
                    <div className="flex justify-between font-mono text-purple-405 font-bold">
                      <span>Mitigación / Control Info (c):</span>
                      <span>{paramAttenuationC.toFixed(3)}</span>
                    </div>
                    <input
                      type="range" min="0.001" max="0.35" step="0.003" value={paramAttenuationC}
                      onChange={(e) => setParamAttenuationC(parseFloat(e.target.value))}
                      className="w-full accent-purple-500 cursor-pointer bg-slate-800 h-1"
                    />
                    <div className="text-[9.5px] text-purple-300 font-medium font-mono leading-tight mt-1">
                      Clave: Amortigua la alarma mediante veracidad informativa.
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between font-mono">
                      <span className="text-slate-400">Tasa Producción Prensa (k):</span>
                      <span className="text-white font-bold">{paramPressK.toFixed(3)}</span>
                    </div>
                    <input
                      type="range" min="0.01" max="0.40" step="0.01" value={paramPressK}
                      onChange={(e) => setParamPressK(parseFloat(e.target.value))}
                      className="w-full accent-slate-500 cursor-pointer bg-slate-850 h-1"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between font-mono">
                      <span className="text-slate-400">Coeficiente de Olvido (r):</span>
                      <span className="text-white font-bold">{paramForgetR.toFixed(3)}</span>
                    </div>
                    <input
                      type="range" min="0.02" max="0.30" step="0.01" value={paramForgetR}
                      onChange={(e) => setParamForgetR(parseFloat(e.target.value))}
                      className="w-full accent-slate-500 cursor-pointer bg-slate-850 h-1"
                    />
                  </div>
                </div>

              </div>
            </div>

            {/* Right chart */}
            <div className="lg:col-span-7 space-y-4">
              
              {/* Plot canvas */}
              <div className="bg-[#0b0f19] border border-slate-800 p-5 rounded-xl space-y-4">
                <div className="flex justify-between items-center border-b border-slate-850 pb-2.5">
                  <span className="text-xs font-mono font-bold text-slate-350 uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-rose-500 animate-pulse" />
                    Proyección Epidémica Colectiva ({coupledMethod === "rk4" ? "Algoritmo RK4 Vectorial" : "Método Heun Corrector"})
                  </span>
                  <div className="flex gap-2.5 text-[9px] font-mono font-bold uppercase">
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-1 bg-cyan-400 rounded block"></span> Escépticos (E)
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-1 bg-rose-500 rounded block"></span> Alarmados (A)
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-1 bg-purple-500 rounded block"></span> Medios (M)
                    </span>
                  </div>
                </div>

                <div className="bg-[#02050f] rounded-xl border border-slate-950 p-2 relative">
                  <svg viewBox="0 0 600 200" className="w-full h-auto block select-none">
                    
                    {/* Time days bottom index */}
                    {[0, 10, 20, 30, 40].map((tVal, idx) => {
                      const sx = 50 + (tVal / 40) * 520;
                      return (
                        <g key={idx}>
                          <line x1={sx} y1={20} x2={sx} y2={175} stroke="#111827" strokeWidth="0.8" />
                          <text x={sx} y={188} textAnchor="middle" className="text-[8px] font-mono fill-slate-550">Día {tVal}</text>
                        </g>
                      );
                    })}

                    {/* Percentage left ticks */}
                    {[0, 25, 50, 75, 100].map((perc, idx) => {
                      const sy = 20 + (1 - perc / 100) * 140;
                      return (
                        <g key={idx}>
                          <line x1={50} y1={sy} x2={570} y2={sy} stroke="#111827" strokeWidth="0.8" />
                          <text x={42} y={sy + 3} textAnchor="end" className="text-[8px] font-mono fill-slate-550">{perc}%</text>
                        </g>
                      );
                    })}

                    {/* Coupled Skeptics curve */}
                    {coupledPts.length > 0 && (
                      <path
                        d={coupledPts.map((p, idx) => {
                          const sx = 50 + (p.t / 40) * 520;
                          const sy = 20 + (1 - p.E / 100) * 140;
                          return `${idx === 0 ? "M" : "L"} ${sx} ${Math.max(20, Math.min(175, sy))}`;
                        }).join(" ")}
                        fill="none" stroke="#22d3ee" strokeWidth="2.2"
                      />
                    )}

                    {/* Coupled Alarmed curve */}
                    {coupledPts.length > 0 && (
                      <path
                        d={coupledPts.map((p, idx) => {
                          const sx = 50 + (p.t / 40) * 520;
                          const sy = 20 + (1 - p.A / 100) * 140;
                          return `${idx === 0 ? "M" : "L"} ${sx} ${Math.max(20, Math.min(175, sy))}`;
                        }).join(" ")}
                        fill="none" stroke="#f43f5e" strokeWidth="2.8"
                      />
                    )}

                    {/* Coupled Press curve */}
                    {coupledPts.length > 0 && (
                      <path
                        d={coupledPts.map((p, idx) => {
                          const sx = 50 + (p.t / 40) * 520;
                          const sy = 20 + (1 - p.M / 100) * 140;
                          return `${idx === 0 ? "M" : "L"} ${sx} ${Math.max(20, Math.min(175, sy))}`;
                        }).join(" ")}
                        fill="none" stroke="#a855f7" strokeWidth="2"
                      />
                    )}

                  </svg>
                </div>
              </div>

              {/* Status and classification metrics */}
              <div className="bg-[#0b101f]/75 border border-slate-850 p-5 rounded-xl space-y-4">
                
                <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-900 grid grid-cols-1 md:grid-cols-2 gap-4 items-center text-xs">
                  <div className="space-y-1">
                    <span className="text-[10px] text-slate-500 font-bold uppercase font-mono block">Clasificación Estocástica del Brote</span>
                    <span className="font-extrabold text-[#f43f5e] text-[11px] font-mono leading-none">{crisisLabel}</span>
                  </div>
                  
                  <div className="text-[9.5px] text-slate-405 font-mono leading-normal bg-slate-900/30 p-2.5 rounded border border-slate-800">
                    <strong className="text-white">Estado del sistema en Día 40:</strong><br />
                    • Escépticos: {coupledPts[coupledPts.length - 1]?.E.toFixed(2)}%<br />
                    • Alarmados: {coupledPts[coupledPts.length - 1]?.A.toFixed(2)}%<br />
                    • Medios de Prensa: {coupledPts[coupledPts.length - 1]?.M.toFixed(2)}%
                  </div>
                </div>

                {/* Lightbulb deduction */}
                <div className="bg-slate-950 border border-slate-900 p-4 rounded-xl flex items-start gap-3 text-xs leading-relaxed">
                  <Lightbulb className="w-5 h-5 text-rose-450 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="font-bold text-white uppercase block font-mono text-[10px]">Análisis Metodológico del Balance Social</span>
                    <p className="text-slate-400">
                      Note cómo la atenuación pacífica por control de información (<strong className="text-white text-xs">c</strong>) determina la supervivencia del brote de histeria. Cuando <strong className="text-purple-400 font-mono">c</strong> es mayor que la tasa de contagio, la prensa calma la alarma de forma devaluadora y el sistema tiende a un estado asintótico de escepticismo dominante. Si la información no se amortigua, el pánico social tiende a masificarse de forma crónica, retroalimentando el sensacionalismo periodístico.
                    </p>
                  </div>
                </div>

              </div>

            </div>

          </div>

        </div>
      )}

    </div>
  );
}
