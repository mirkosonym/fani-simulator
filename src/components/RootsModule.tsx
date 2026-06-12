import React, { useState, useEffect } from "react";
import { 
  Play, 
  RotateCcw, 
  Binary, 
  Gauge, 
  TrendingUp, 
  Info, 
  AlertCircle,
  HelpCircle,
  Lightbulb,
  Compass
} from "lucide-react";

type ModelId = "resonance" | "warp_threshold" | "radiation_field";

interface RootIteration {
  iteration: number;
  x0?: number;
  x1?: number;
  xr: number;
  fxr: number;
  error: number;
}

interface RootsModuleProps {
  preset?: string | null;
  onClearPreset?: () => void;
}

export default function RootsModule({ preset, onClearPreset }: RootsModuleProps = {}) {
  const [activeModel, setActiveModel] = useState<ModelId>("resonance");
  const [showTableMethod, setShowTableMethod] = useState<"bisection" | "newton" | "secant">("newton");

  // Solver generic controls
  const [tolerance, setTolerance] = useState<number>(0.0001);
  const [maxIter, setMaxIter] = useState<number>(25);

  // Solvers seeds (automatically synced based on tab changes to keep seeds within logical basin of convergence)
  const [bisA, setBisA] = useState<number>(0.0);
  const [bisB, setBisB] = useState<number>(10.0);
  const [newtX0, setNewtX0] = useState<number>(5.0);
  const [secX0, setSecX0] = useState<number>(4.0);
  const [secX1, setSecX1] = useState<number>(8.0);
  const [isCase3Active, setIsCase3Active] = useState<boolean>(false);

  // Model parameters (Physical coefficients)
  // 1. Resonance Field: f(v) = A * v^3 - B * v^2 + C * v - D
  const [paramA, setParamA] = useState<number>(1.2);
  const [paramB, setParamB] = useState<number>(6.5);
  const [paramC, setParamC] = useState<number>(12.0);
  const [paramD, setParamD] = useState<number>(30.0);

  // 2. Warp Field Tension: f(v) = E * e^(F * v) - G * v^2 - H
  const [paramE, setParamE] = useState<number>(10.0);
  const [paramF, setParamF] = useState<number>(0.25);
  const [paramG, setParamG] = useState<number>(3.2);
  const [paramH, setParamH] = useState<number>(45.0);

  // 3. Caso 3: Shadows Radiation Sensor: f(v) = Q * v * ln(v + 1) - R
  const [paramQ, setParamQ] = useState<number>(2.5);

  useEffect(() => {
    if (preset === "case3") {
      loadCaseStudy3();
      if (onClearPreset) {
        onClearPreset();
      }
    }
  }, [preset]);

  const loadCaseStudy3 = () => {
    setActiveModel("radiation_field");
    setIsCase3Active(true);
    setBisA(0.1);
    setBisB(5.0);
    setNewtX0(2.0);
    setSecX0(0.5);
    setSecX1(3.0);
    setTolerance(0.0001);
    setMaxIter(15);
  };
  const [paramR, setParamR] = useState<number>(18.0);

  // Synchronize seeds according to active model characteristics
  useEffect(() => {
    if (activeModel === "resonance") {
      setIsCase3Active(false);
      setBisA(0.0);
      setBisB(8.0);
      setNewtX0(4.5);
      setSecX0(3.0);
      setSecX1(7.0);
    } else if (activeModel === "warp_threshold") {
      setIsCase3Active(false);
      setBisA(1.0);
      setBisB(12.0);
      setNewtX0(6.0);
      setSecX0(4.0);
      setSecX1(10.0);
    } else if (activeModel === "radiation_field") {
      if (!isCase3Active) {
        setBisA(0.1);
        setBisB(15.0);
        setNewtX0(5.0);
        setSecX0(2.0);
        setSecX1(9.0);
      }
    }
  }, [activeModel]);

  // Evaluators for f(v) and f'(v)
  const evaluateF = (v: number): number => {
    if (isCase3Active) {
      // Base sensor energy = 500u
      // Emitted radiation curve = 580 * ln(v + 1)
      // Balance: f(v) = 580 * ln(v + 1) - 500 = 0
      const safeV = Math.max(0.0001, v);
      return 580.0 * Math.log(safeV + 1.0) - 500.0;
    }
    const safeV = Math.max(0.0001, v);
    switch (activeModel) {
      case "resonance":
        return paramA * Math.pow(v, 3) - paramB * Math.pow(v, 2) + paramC * v - paramD;
      case "warp_threshold":
        return paramE * Math.exp(paramF * v) - paramG * Math.pow(v, 2) - paramH;
      case "radiation_field":
        return paramQ * safeV * Math.log(safeV + 1.0) - paramR;
      default:
        return 0;
    }
  };

  const evaluateDf = (v: number): number => {
    if (isCase3Active) {
      // f'(v) = 580 / (v + 1)
      const safeV = Math.max(0.0001, v);
      return 580.0 / (safeV + 1.0);
    }
    const safeV = Math.max(0.0001, v);
    switch (activeModel) {
      case "resonance":
        return 3 * paramA * Math.pow(v, 2) - 2 * paramB * v + paramC;
      case "warp_threshold":
        return paramE * paramF * Math.exp(paramF * v) - 2 * paramG * v;
      case "radiation_field":
        return paramQ * (Math.log(safeV + 1.0) + safeV / (safeV + 1.0));
      default:
        return 1.0;
    }
  };

  // Solver outcomes
  const [bisectionIters, setBisectionIters] = useState<RootIteration[]>([]);
  const [newtonIters, setNewtonIters] = useState<RootIteration[]>([]);
  const [secantIters, setSecantIters] = useState<RootIteration[]>([]);

  const [bisRoot, setBisRoot] = useState<number | null>(null);
  const [newtRoot, setNewtRoot] = useState<number | null>(null);
  const [secRoot, setSecRoot] = useState<number | null>(null);

  const handleResetParameters = () => {
    if (activeModel === "resonance") {
      setParamA(1.2);
      setParamB(6.5);
      setParamC(12.0);
      setParamD(30.0);
    } else if (activeModel === "warp_threshold") {
      setParamE(10.0);
      setParamF(0.25);
      setParamG(3.2);
      setParamH(45.0);
    } else if (activeModel === "radiation_field") {
      setParamQ(2.5);
      setParamR(18.0);
    }
  };

  // Run Calculations
  const runRootsCalculations = () => {
    // 1. BISECTION METHOD
    const bisList: RootIteration[] = [];
    let bLeft = bisA;
    let bRight = bisB;
    let bRootVal: number | null = null;

    const fLeft = evaluateF(bLeft);
    const fRight = evaluateF(bRight);

    if (fLeft * fRight <= 0) {
      let xr = bLeft;
      let oldXr = xr;
      for (let i = 1; i <= maxIter; i++) {
        xr = (bLeft + bRight) / 2;
        const err = i === 1 ? 100 : Math.abs((xr - oldXr) / xr) * 100;
        const fxr = evaluateF(xr);

        bisList.push({
          iteration: i,
          x0: bLeft,
          x1: bRight,
          xr,
          fxr,
          error: err
        });

        if ((i > 1 && err < tolerance) || Math.abs(fxr) < 1e-12) {
          bRootVal = xr;
          break;
        }

        if (evaluateF(bLeft) * fxr < 0) {
          bRight = xr;
        } else {
          bLeft = xr;
        }
        oldXr = xr;
        bRootVal = xr;
      }
    }
    setBisectionIters(bisList);
    setBisRoot(bRootVal);

    // 2. NEWTON-RAPHSON METHOD
    const newtList: RootIteration[] = [];
    let nCurr = newtX0;
    let nRootVal: number | null = nCurr;

    for (let i = 1; i <= maxIter; i++) {
      const fn = evaluateF(nCurr);
      const dfn = evaluateDf(nCurr);

      if (Math.abs(dfn) < 1e-12) {
        break; 
      }

      const nNext = nCurr - fn / dfn;
      const err = i === 1 ? Math.abs(nNext - nCurr) / (Math.abs(nNext) || 1) * 100 : Math.abs((nNext - nCurr) / nNext) * 105;

      newtList.push({
        iteration: i,
        x0: nCurr,
        xr: nNext,
        fxr: evaluateF(nNext),
        error: err
      });

      if ((i > 1 && err < tolerance) || Math.abs(evaluateF(nNext)) < 1e-12) {
        nRootVal = nNext;
        break;
      }
      nCurr = nNext;
      nRootVal = nNext;
    }
    setNewtonIters(newtList);
    setNewtRoot(nRootVal);

    // 3. SECANT METHOD
    const secList: RootIteration[] = [];
    let sPrev = secX0;
    let sCurr = secX1;
    let sRootVal: number | null = sCurr;

    for (let i = 1; i <= maxIter; i++) {
      const fPrev = evaluateF(sPrev);
      const fCurr = evaluateF(sCurr);

      if (Math.abs(fCurr - fPrev) < 1e-12) {
        break; 
      }

      const sNext = sCurr - (fCurr * (sCurr - sPrev)) / (fCurr - fPrev);
      const err = i === 1 ? Math.abs(sNext - sCurr) / (Math.abs(sNext) || 1) * 100 : Math.abs((sNext - sCurr) / sNext) * 100;

      secList.push({
        iteration: i,
        x0: sPrev,
        x1: sCurr,
        xr: sNext,
        fxr: evaluateF(sNext),
        error: err
      });

      if ((i > 1 && err < tolerance) || Math.abs(evaluateF(sNext)) < 1e-12) {
        sRootVal = sNext;
        break;
      }

      sPrev = sCurr;
      sCurr = sNext;
      sRootVal = sNext;
    }
    setSecantIters(secList);
    setSecRoot(sRootVal);
  };

  useEffect(() => {
    runRootsCalculations();
  }, [
    activeModel,
    paramA, paramB, paramC, paramD,
    paramE, paramF, paramG, paramH,
    paramQ, paramR,
    tolerance, maxIter,
    bisA, bisB, newtX0, secX0, secX1
  ]);

  // Dynamic plot limits depending on context
  const chartXMin = 0.5;
  const chartXMax = activeModel === "radiation_field" ? 14.0 : 8.0;

  // Generate SVG points
  const chartPoints: { x: number; y: number }[] = [];
  const svgTotalPoints = 40;
  const plotStep = (chartXMax - chartXMin) / svgTotalPoints;

  for (let i = 0; i <= svgTotalPoints; i++) {
    const px = chartXMin + i * plotStep;
    chartPoints.push({ x: px, y: evaluateF(px) });
  }

  const yValues = chartPoints.map(p => p.y);
  const rawYMin = Math.min(...yValues, -30);
  const rawYMax = Math.max(...yValues, 30);
  const yMin = rawYMin - Math.abs(rawYMin) * 0.15;
  const yMax = rawYMax + Math.abs(rawYMax) * 0.15;

  const svgW = 600;
  const svgH = 220;
  const margin = { top: 20, right: 30, bottom: 45, left: 55 };

  const getSvgX = (valX: number) => {
    return margin.left + ((valX - chartXMin) / (chartXMax - chartXMin)) * (svgW - margin.left - margin.right);
  };

  const getSvgY = (valY: number) => {
    return margin.top + (1 - (valY - yMin) / (yMax - yMin)) * (svgH - margin.top - margin.bottom);
  };

  let curvePathD = "";
  if (chartPoints.length > 0) {
    curvePathD = `M ${getSvgX(chartPoints[0].x)} ${getSvgY(chartPoints[0].y)} ` +
      chartPoints.slice(1).map(p => `L ${getSvgX(p.x)} ${getSvgY(p.y)}`).join(" ");
  }

  const currentActiveRoot = newtRoot !== null ? newtRoot : (bisRoot !== null ? bisRoot : 5);

  return (
    <div className="space-y-6 fade-in animate-fadeIn" id="esc-e-propulsion-root-view">

      <div className="bg-slate-900 border border-slate-850 p-6 rounded-2xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="p-1 px-2 text-[9px] font-bold uppercase tracking-wider text-emerald-450 bg-emerald-500/10 border border-emerald-500/20 rounded-md">
              MÉTODO DE DETERMINACIÓN DE RAÍCES NO LINEALES
            </span>
            <h3 className="text-xl font-extrabold text-white uppercase font-mono flex items-center gap-2">
              <Binary className="w-5 h-5 text-emerald-450" />
              Escenario E • Umbrales Críticos de Propulsión FANI
            </h3>
            <p className="text-xs text-slate-400 max-w-4xl leading-relaxed">
              La activación gravitatoria de los propulsores anómalos responde a balances de potencial no lineal. Encuentre de forma exacta el número adimensional de resonancia $v$ que iguala a cero la ecuación energética ($f(v) = 0$).
            </p>
          </div>
          <button
            onClick={handleResetParameters}
            className="self-start lg:self-center flex items-center gap-1 bg-slate-950 border border-slate-850 rounded-xl px-3 py-1.5 text-xs text-slate-350 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reestablecer Parámetros
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3" id="roots-presets-row">
          
          <button
            onClick={() => setActiveModel("resonance")}
            className={`p-4 rounded-xl border text-left cursor-pointer transition-all ${
              activeModel === "resonance"
                ? "bg-emerald-950/20 border-emerald-500/40 text-emerald-400 font-bold"
                : "bg-slate-950 border-slate-850 text-slate-400 hover:border-slate-800"
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-wide text-white">1. Potencial de Resonancia</div>
            <span className="text-[10px] font-mono block text-emerald-500 my-1">f(v) = Av³ - Bv² + Cv - D</span>
            <p className="text-[11px] text-slate-500 leading-tight">
              Ecuación polinómica cúbica que describe la saturación de campo electromagnético inducido.
            </p>
          </button>

          <button
            onClick={() => setActiveModel("warp_threshold")}
            className={`p-4 rounded-xl border text-left cursor-pointer transition-all ${
              activeModel === "warp_threshold"
                ? "bg-cyan-950/20 border-cyan-500/40 text-cyan-400 font-bold"
                : "bg-slate-950 border-slate-850 text-slate-400 hover:border-slate-800"
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-wide text-white">2. Tensión de Alabeo Espacial</div>
            <span className="text-[10px] font-mono block text-cyan-400 my-1">f(v) = E·e^(F·v) - G·v² - H</span>
            <p className="text-[11px] text-slate-500 leading-tight">
              Ecuación trascendente exponencial-cuadrática para las deformaciones relativistas del vacío.
            </p>
          </button>

          <button
            onClick={() => setActiveModel("radiation_field")}
            className={`p-4 rounded-xl border text-left cursor-pointer transition-all ${
              activeModel === "radiation_field"
                ? "bg-purple-950/20 border-purple-500/40 text-purple-400 font-bold"
                : "bg-slate-950 border-slate-850 text-slate-400 hover:border-slate-800"
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-wide text-white">3. Caso 3 • Emisión de Anomalia</div>
            <span className="text-[10px] font-mono block text-purple-400 my-1">f(v) = Q·v·ln(v+1) - R</span>
            <p className="text-[11px] text-slate-500 leading-tight">
              Caso de estudio obligatorio para calibración de radiación de sensores logarítmicos FANI.
            </p>
          </button>

        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        <div className="lg:col-span-5 space-y-4">
          
          <div className="bg-slate-900/60 border border-slate-800 p-5 rounded-xl space-y-4">
            <span className="text-xs font-mono font-bold text-slate-400 block uppercase border-b border-slate-800 pb-2">
              🧪 Coeficientes Físicos de la Ecuación
            </span>

            <div className="bg-slate-950 p-3 rounded-lg text-center font-mono text-xs text-emerald-400 relative">
              <span className="absolute top-1 left-2 text-[8px] text-slate-650 uppercase font-sans">Ecuación de Trabajo</span>
              {activeModel === "resonance" && (
                <span>f(v) = {paramA}v³ - {paramB}v² + {paramC}v - {paramD} = 0</span>
              )}
              {activeModel === "warp_threshold" && (
                <span>f(v) = {paramE}·e^({paramF}v) - {paramG}v² - {paramH} = 0</span>
              )}
              {activeModel === "radiation_field" && (
                <span>f(v) = {paramQ}·v·ln(v+1) - {paramR} = 0</span>
              )}
            </div>

            <div className="space-y-3.5 text-xs">
              {activeModel === "resonance" && (
                <>
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Coeficiente Cúbico (A):</span>
                      <span className="text-white font-mono font-bold">{paramA.toFixed(1)}</span>
                    </div>
                    <input
                      type="range" min="0.5" max="3.0" step="0.1" value={paramA}
                      onChange={(e) => setParamA(parseFloat(e.target.value))}
                      className="w-full accent-emerald-500 cursor-pointer bg-slate-850 h-1 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Amortiguador Cuadrático (B):</span>
                      <span className="text-white font-mono font-bold">{paramB.toFixed(1)}</span>
                    </div>
                    <input
                      type="range" min="1.0" max="10.0" step="0.1" value={paramB}
                      onChange={(e) => setParamB(parseFloat(e.target.value))}
                      className="w-full accent-emerald-500 cursor-pointer bg-slate-850 h-1 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Tensión Lineal (C):</span>
                      <span className="text-white font-mono font-bold">{paramC.toFixed(1)}</span>
                    </div>
                    <input
                      type="range" min="5.0" max="25.0" step="0.5" value={paramC}
                      onChange={(e) => setParamC(parseFloat(e.target.value))}
                      className="w-full accent-emerald-500 cursor-pointer bg-slate-850 h-1 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Empuje Solicitado (D):</span>
                      <span className="text-white font-mono font-bold">{paramD.toFixed(0)}</span>
                    </div>
                    <input
                      type="range" min="10" max="80" step="1" value={paramD}
                      onChange={(e) => setParamD(parseFloat(e.target.value))}
                      className="w-full accent-rose-500 cursor-pointer bg-slate-850 h-1 rounded-lg"
                    />
                  </div>
                </>
              )}

              {activeModel === "warp_threshold" && (
                <>
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Factor de Alabeo (E):</span>
                      <span className="text-white font-mono font-bold">{paramE.toFixed(1)}</span>
                    </div>
                    <input
                      type="range" min="2.0" max="20.0" step="0.5" value={paramE}
                      onChange={(e) => setParamE(parseFloat(e.target.value))}
                      className="w-full accent-cyan-500 cursor-pointer bg-slate-850 h-1 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Exponente Dinámico (F):</span>
                      <span className="text-white font-mono font-bold">{paramF.toFixed(3)}</span>
                    </div>
                    <input
                      type="range" min="0.05" max="0.50" step="0.01" value={paramF}
                      onChange={(e) => setParamF(parseFloat(e.target.value))}
                      className="w-full accent-cyan-500 cursor-pointer bg-slate-850 h-1 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Atracción Cuadrática (G):</span>
                      <span className="text-white font-mono font-bold">{paramG.toFixed(1)}</span>
                    </div>
                    <input
                      type="range" min="0.5" max="8.0" step="0.1" value={paramG}
                      onChange={(e) => setParamG(parseFloat(e.target.value))}
                      className="w-full accent-cyan-500 cursor-pointer bg-slate-850 h-1 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Tensión Externa (H):</span>
                      <span className="text-white font-mono font-bold">{paramH.toFixed(0)}</span>
                    </div>
                    <input
                      type="range" min="15" max="100" step="1" value={paramH}
                      onChange={(e) => setParamH(parseFloat(e.target.value))}
                      className="w-full accent-rose-500 cursor-pointer bg-slate-850 h-1 rounded-lg"
                    />
                  </div>
                </>
              )}

              {activeModel === "radiation_field" && (
                isCase3Active ? (
                  <div className="p-3.5 bg-purple-950/20 border border-purple-500/30 rounded-xl space-y-2 font-mono text-[11px]" id="case3-locked-parameters-alert">
                    <span className="text-purple-400 font-extrabold block">🔒 CASO DE ESTUDIO 3 COMPROBACIÓN</span>
                    <p className="text-slate-405 leading-relaxed text-[10.5px]">
                      FANI de calibración de radiación de sensores logarítmicos:<br />
                      • <strong className="text-white">Sensor de Energía Base (E0):</strong> 500u<br />
                      • <strong className="text-white">Curva de Emisión:</strong> 580 · ln(v + 1)u<br />
                      • <strong className="text-white">Frontera de Equilibrio:</strong> f(v) = 580·ln(v+1) - 500 = 0
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsCase3Active(false)}
                      className="mt-1 px-2.5 py-1 bg-purple-500/15 hover:bg-purple-500/30 border border-purple-500/30 text-purple-300 font-bold rounded text-[9.5px] cursor-pointer transition uppercase"
                    >
                      Liberar Controles Manuales
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-405">Multiplicador Ruido (Q):</span>
                        <span className="text-white font-mono font-bold">{paramQ.toFixed(2)}</span>
                      </div>
                      <input
                        type="range" min="0.5" max="10.0" step="0.1" value={paramQ}
                        onChange={(e) => {
                          setParamQ(parseFloat(e.target.value));
                          setIsCase3Active(false);
                        }}
                        className="w-full accent-purple-500 cursor-pointer bg-slate-850 h-1 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-405">Umbral Radiación Crítica (R):</span>
                        <span className="text-white font-mono font-bold">{paramR.toFixed(1)} GeV</span>
                      </div>
                      <input
                        type="range" min="5.0" max="60.0" step="0.5" value={paramR}
                        onChange={(e) => {
                          setParamR(parseFloat(e.target.value));
                          setIsCase3Active(false);
                        }}
                        className="w-full accent-purple-500 cursor-pointer bg-slate-850 h-1 rounded-lg"
                      />
                    </div>
                  </>
                )
              )}
            </div>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 p-5 rounded-xl space-y-3.5">
            <span className="text-xs font-mono font-bold text-slate-400 block uppercase border-b border-slate-800 pb-2">
              🎯 Semillas e Intervalos de Búsqueda
            </span>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-950 border border-slate-850 rounded-xl space-y-1.5 col-span-2">
                <span className="text-[10px] text-amber-500 font-bold block uppercase">Bisección [a, b]</span>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-slate-900 px-2.5 py-1 rounded">
                    <span className="text-[8px] text-slate-500 block">Extremo a</span>
                    <input
                      type="number" value={bisA} onChange={(e) => setBisA(parseFloat(e.target.value) || 0)}
                      className="w-full bg-transparent outline-none font-mono font-black text-amber-500 text-center"
                    />
                  </div>
                  <div className="bg-slate-900 px-2.5 py-1 rounded">
                    <span className="text-[8px] text-slate-500 block">Extremo b</span>
                    <input
                      type="number" value={bisB} onChange={(e) => setBisB(parseFloat(e.target.value) || 0)}
                      className="w-full bg-transparent outline-none font-mono font-black text-amber-500 text-center"
                    />
                  </div>
                </div>
              </div>

              <div className="p-3 bg-slate-950 border border-slate-850 rounded-xl space-y-1">
                <span className="text-[10px] text-cyan-400 font-bold block uppercase">Newton [x₀]</span>
                <input
                  type="number" value={newtX0} onChange={(e) => setNewtX0(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-900 outline-none font-mono font-bold text-cyan-400 text-center p-1.5 rounded"
                />
              </div>

              <div className="p-3 bg-slate-950 border border-slate-850 rounded-xl space-y-1">
                <span className="text-[10px] text-purple-400 font-bold block uppercase font-mono">Secante [x₀, x₁]</span>
                <div className="flex gap-1.5">
                  <input
                    type="number" value={secX0} onChange={(e) => setSecX0(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-900 outline-none font-mono text-xs text-purple-405 text-center p-1.5 rounded"
                  />
                  <input
                    type="number" value={secX1} onChange={(e) => setSecX1(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-900 outline-none font-mono text-xs text-purple-405 text-center p-1.5 rounded"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs pt-1.5">
              <div>
                <span className="text-[9px] text-slate-500 font-bold uppercase block">Tolerancia</span>
                <select
                  value={tolerance} onChange={(e) => setTolerance(parseFloat(e.target.value))}
                  className="w-full p-2 bg-slate-950 border border-slate-850 text-slate-200 rounded font-mono"
                >
                  <option value={0.01}>1e-2</option>
                  <option value={0.001}>1e-3</option>
                  <option value={0.0001}>1e-4</option>
                  <option value={1e-6}>1e-6</option>
                </select>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 font-bold uppercase block">Iteraciones Máx</span>
                <input
                  type="number" value={maxIter} onChange={(e) => setMaxIter(parseInt(e.target.value) || 12)}
                  className="w-full p-2 bg-slate-950 border border-slate-850 text-slate-200 rounded text-center font-mono"
                />
              </div>
            </div>

          </div>

        </div>

        <div className="lg:col-span-7 space-y-4">
          
          <div className="bg-[#0b0f19] border border-slate-800 p-5 rounded-xl space-y-4">
            <span className="text-xs font-mono font-bold text-slate-400 block uppercase border-b border-slate-850 pb-2">
              📉 Visualización Curva f(v) y Raíz Calculada
            </span>

            <div className="bg-[#02050f] rounded-xl border border-slate-950 p-2 overflow-hidden relative">
              {bisectionIters.length === 0 && (
                <div className="absolute inset-0 bg-[#02050f]/95 flex flex-col items-center justify-center p-4 text-center z-10 transition">
                  <AlertCircle className="w-8 h-8 text-amber-500 mb-1.5 animate-bounce" />
                  <span className="text-amber-500 font-bold text-xs uppercase">Intervalo Bisección Incompatible</span>
                  <p className="text-[10.5px] text-slate-400 max-w-sm mt-1">
                    f(a) y f(b) deben tener signos opuestos para aplicar el Teorema del Valor Medio. Ajuste los extremos del rango para cruzar el eje horizontal.
                  </p>
                </div>
              )}

              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto block select-none">
                <line
                  x1={margin.left} y1={getSvgY(0)} x2={svgW - margin.right} y2={getSvgY(0)}
                  stroke="#1e293b" strokeWidth="1.5"
                />

                {[0.2, 0.4, 0.6, 0.8].map((ratio, index) => {
                  const valX = chartXMin + ratio * (chartXMax - chartXMin);
                  const sx = getSvgX(valX);
                  return (
                    <g key={index}>
                      <line
                        x1={sx} y1={margin.top} x2={sx} y2={svgH - margin.bottom}
                        stroke="#111827" strokeWidth="0.8" strokeDasharray="2 2"
                      />
                      <text
                        x={sx} y={svgH - margin.bottom + 12} textAnchor="middle"
                        className="text-[8px] font-mono fill-slate-550"
                      >
                        {valX.toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                {[-10, 0, 10, 20].map((valY, idx) => {
                  const sy = getSvgY(valY);
                  if (sy < margin.top || sy > svgH - margin.bottom) return null;
                  return (
                    <text
                      key={idx} x={margin.left - 8} y={sy + 3} textAnchor="end"
                      className="text-[8px] font-mono fill-slate-600"
                    >
                      {valY.toFixed(0)}
                    </text>
                  );
                })}

                {curvePathD && (
                  <path d={curvePathD} fill="none" stroke="#10b981" strokeWidth="2" />
                )}

                {currentActiveRoot && currentActiveRoot >= chartXMin && currentActiveRoot <= chartXMax && (
                  <g>
                    <circle
                      cx={getSvgX(currentActiveRoot)} cy={getSvgY(0)} r="6"
                      fill="#3b82f6" fillOpacity="0.3" stroke="#3b82f6" strokeWidth="1.5"
                      className="animate-pulse"
                    />
                    <circle
                      cx={getSvgX(currentActiveRoot)} cy={getSvgY(0)} r="2.5"
                      fill="#ef4444"
                    />
                    <line
                      x1={getSvgX(currentActiveRoot)} y1={margin.top}
                      x2={getSvgX(currentActiveRoot)} y2={svgH - margin.bottom}
                      stroke="#ef4444" strokeWidth="0.5" strokeDasharray="3 3"
                    />
                    <text
                      x={getSvgX(currentActiveRoot) + 8} y={getSvgY(0) - 10}
                      className="fill-cyan-450 font-mono font-black text-[9px]"
                    >
                      Raiz v ≈ {currentActiveRoot.toFixed(4)}
                    </text>
                  </g>
                )}
              </svg>
            </div>
          </div>

          <div className="bg-[#0b101f]/75 border border-slate-850 p-5 rounded-xl space-y-4">
            <span className="text-xs font-mono font-bold text-slate-350 block uppercase border-b border-slate-850 pb-2">
              🛰️ Soluciones Comparadas por Solver
            </span>

            <div className="grid grid-cols-3 gap-3">
              <button
                onClick={() => setShowTableMethod("bisection")}
                className={`p-3.5 border rounded-lg text-xs space-y-1 text-center transition cursor-pointer ${
                  showTableMethod === "bisection"
                    ? "bg-amber-950/30 border-amber-500/50 text-amber-400 font-bold"
                    : "bg-slate-950 border-slate-900 text-slate-400 hover:border-slate-800"
                }`}
              >
                <span className="text-[10px] uppercase font-mono block">Bisección</span>
                <span className="font-black font-mono block text-sm">
                  {bisRoot ? bisRoot.toFixed(5) : "Divergente"}
                </span>
                <span className="text-[9px] opacity-70 block font-mono">
                  {bisectionIters.length} iteraciones • O(1)
                </span>
              </button>

              <button
                onClick={() => setShowTableMethod("newton")}
                className={`p-3.5 border rounded-lg text-xs space-y-1 text-center transition cursor-pointer ${
                  showTableMethod === "newton"
                    ? "bg-cyan-950/30 border-cyan-500/50 text-cyan-400 font-bold"
                    : "bg-slate-950 border-slate-900 text-slate-400 hover:border-slate-800"
                }`}
              >
                <span className="text-[10px] uppercase font-mono block">Newton-Raphson</span>
                <span className="font-black font-mono block text-sm">
                  {newtRoot ? newtRoot.toFixed(5) : "Divergente"}
                </span>
                <span className="text-[9px] opacity-70 block font-mono">
                  {newtonIters.length} iteraciones • O(e²)
                </span>
              </button>

              <button
                onClick={() => setShowTableMethod("secant")}
                className={`p-3.5 border rounded-lg text-xs space-y-1 text-center transition cursor-pointer ${
                  showTableMethod === "secant"
                    ? "bg-purple-950/30 border-purple-500/50 text-purple-400 font-bold"
                    : "bg-slate-950 border-slate-900 text-[#a855f7] hover:border-slate-800"
                }`}
              >
                <span className="text-[10px] uppercase font-mono block">Secante</span>
                <span className="font-black font-mono block text-sm">
                  {secRoot ? secRoot.toFixed(5) : "Divergente"}
                </span>
                <span className="text-[9px] opacity-70 block font-mono">
                  {secantIters.length} iteraciones • Orden ~1.618
                </span>
              </button>
            </div>

            {/* Iteration table element */}
            <div className="space-y-2 pt-2">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold uppercase font-mono text-slate-400">
                  Tabla de Iteraciones Detallada del Método ({showTableMethod === "bisection" ? "Bisección" : showTableMethod === "newton" ? "Newton" : "Secante"})
                </span>
                <span className="text-[9px] font-mono text-slate-550 uppercase">
                  Tolerancia: {tolerance}
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-900 rounded-lg bg-slate-950 max-h-60 overflow-y-auto">
                <table className="w-full text-left text-xs font-mono border-collapse">
                  <thead>
                    <tr className="bg-[#02050f] text-slate-400 border-b border-slate-850 text-[10px] uppercase">
                      <th className="p-2 py-1.5 text-center">Iter (i)</th>
                      {showTableMethod === "bisection" ? (
                        <>
                          <th className="p-2 py-1.5">Izq. (a)</th>
                          <th className="p-2 py-1.5">Der. (b)</th>
                          <th className="p-2 py-1.5 text-amber-400 font-bold">Pto Medio (xm)</th>
                        </>
                      ) : showTableMethod === "newton" ? (
                        <>
                          <th className="p-2 py-1.5">Val. Ant (xi)</th>
                          <th className="p-2 py-1.5 text-cyan-400 font-bold">Siguiente (xi+1)</th>
                        </>
                      ) : (
                        <>
                          <th className="p-2 py-1.5">xi-1</th>
                          <th className="p-2 py-1.5">xi</th>
                          <th className="p-2 py-1.5 text-purple-400 font-bold">Siguiente (xi+1)</th>
                        </>
                      )}
                      <th className="p-2 py-1.5">f(x aprox)</th>
                      <th className="p-2 py-1.5 text-right">Error Rel. (%)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(showTableMethod === "bisection" 
                      ? bisectionIters 
                      : showTableMethod === "newton" 
                        ? newtonIters 
                        : secantIters
                    ).map((row, idx, arr) => {
                      const isLast = idx === arr.length - 1;
                      return (
                        <tr 
                          key={idx} 
                          className={`border-b border-slate-900/40 text-[11px] ${
                            isLast 
                              ? "bg-slate-900/30 text-white font-extrabold font-mono" 
                              : "text-slate-400 hover:bg-slate-900/10"
                          }`}
                        >
                          <td className="p-2 text-center text-slate-500 font-bold">{row.iteration}</td>
                          {showTableMethod === "bisection" ? (
                            <>
                              <td className="p-2 whitespace-nowrap">{row.x0?.toFixed(6)}</td>
                              <td className="p-2 whitespace-nowrap">{row.x1?.toFixed(6)}</td>
                              <td className="p-2 whitespace-nowrap text-amber-400 font-bold">{row.xr.toFixed(6)}</td>
                            </>
                          ) : showTableMethod === "newton" ? (
                            <>
                              <td className="p-2 whitespace-nowrap">{row.x0?.toFixed(6)}</td>
                              <td className="p-2 whitespace-nowrap text-cyan-400 font-bold">{row.xr.toFixed(6)}</td>
                            </>
                          ) : (
                            <>
                              <td className="p-2 whitespace-nowrap">{row.x0?.toFixed(6)}</td>
                              <td className="p-2 whitespace-nowrap">{row.x1?.toFixed(6)}</td>
                              <td className="p-2 whitespace-nowrap text-purple-400 font-bold">{row.xr.toFixed(6)}</td>
                            </>
                          )}
                          <td className="p-2 whitespace-nowrap text-slate-450">
                            {row.fxr.toExponential(4)}
                          </td>
                          <td className="p-2 text-right whitespace-nowrap font-bold">
                            {row.error === 100 ? "100.00" : row.error.toFixed(5)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-[#030612]/90 border border-slate-900 p-4 rounded-xl flex items-start gap-3 text-xs leading-relaxed">
              <Lightbulb className="w-5 h-5 text-emerald-450 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold text-white uppercase block font-mono text-[10px]">Análisis del Orden de Convergencia</span>
                <p className="text-slate-450">
                  Mientras que la <strong className="text-amber-400 font-mono">Bisección</strong> garantiza convergencia con una tasa lineal uniforme reduciendo a la mitad el intervalo a paso fijo, <strong className="text-cyan-400 font-mono">Newton-Raphson</strong> exhibe convergencia cuadrática asintótica cuando el valor inicial reside en el radio de atracción de la raíz, requiriendo significativamente menos pasos. Para el <strong className="text-purple-400">Caso de Estudio Activo</strong>, el cruce exacto de la velocidad aeroespacial dimensional de {currentActiveRoot.toFixed(4)} GeV marca la frontera crítica de estabilidad termodinámica termorreactiva.
                </p>
              </div>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
}
