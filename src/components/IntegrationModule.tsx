import React, { useState, useEffect } from "react";
import { 
  Play, 
  RotateCcw, 
  TrendingUp, 
  Settings, 
  Calculator, 
  Info, 
  Lightbulb, 
  Compass,
  Gauge,
  Plus,
  Trash2,
  Sparkles,
  Award,
  Clock,
  ArrowRight
} from "lucide-react";

interface Point {
  x: number;
  y: number;
}

interface SplineInterval {
  a: number; // constant
  b: number; // linear term
  c: number; // quadratic term
  d: number; // cubic term
  x: number; // interval start
}

export default function IntegrationModule() {
  // Model Selector: analytical formula or spline-interpolated discrete velocity points
  const [velocityModelType, setVelocityModelType] = useState<"analitico" | "interpolado">("analitico");
  
  // Stretch to full 1-hour interval option
  const [scaleToOneHour, setScaleToOneHour] = useState<boolean>(true);

  // Integration boundaries
  const [lowerBoundA, setLowerBoundA] = useState<number>(0.0);
  const [upperBoundB, setUpperBoundB] = useState<number>(3600.0); // 1 hour by default
  const [segmentsN, setSegmentsN] = useState<number>(12); // segment divisions count (even and multiple of 3 if possible)

  // Velocity Parameters for v(t) = w0 * sin(k * t) * exp(-c * t) + v_0
  const [paramW0, setParamW0] = useState<number>(150.0); // wave velocity pulse amplitude
  const [paramK, setParamK] = useState<number>(0.85);   // wave physical wave frequency
  const [paramC, setParamC] = useState<number>(0.12);   // atmospheric damping coefficient
  const [paramV0, setParamV0] = useState<number>(450.0); // baseline MRU translational velocity

  // Discrete Speed Measurement Points representing Escenario C (Erratic tracking seconds 1, 5, 10, 15, 20, 30)
  const [discreteVelocityPoints, setDiscreteVelocityPoints] = useState<Point[]>([
    { x: 1.0, y: 550.0 },
    { x: 5.0, y: 1850.0 },
    { x: 10.0, y: 450.0 },
    { x: 15.0, y: 2800.0 },
    { x: 20.0, y: 950.0 },
    { x: 30.0, y: 3100.0 }
  ]);

  // Cubic Splines calculated intervals for the discrete dataset
  const [splineIntervals, setSplineIntervals] = useState<SplineInterval[]>([]);

  // Numerical Integration Outputs
  const [trapezoidI, setTrapezoidI] = useState<number>(0);
  const [simpson13I, setSimpson13I] = useState<number>(0);
  const [simpson38I, setSimpson38I] = useState<number>(0);
  const [exactI, setExactI] = useState<number>(0); // comparative exact estimate via high density Riemann (i.e. n = 4000)

  // Natural Cubic Spline solver
  const computeCubicSplines = (ptList: Point[]): SplineInterval[] => {
    const sorted = [...ptList].sort((a, b) => a.x - b.x);
    const n = sorted.length;
    if (n < 3) return [];

    const h = Array(n - 1).fill(0);
    for (let i = 0; i < n - 1; i++) {
      h[i] = sorted[i + 1].x - sorted[i].x;
      if (h[i] <= 0) return [];
    }

    const aCoeffs = sorted.map(p => p.y);
    const triadSub = Array(n).fill(0); 
    const triadMain: number[] = Array(n).fill(1).map((_, i) => (i === 0 || i === n - 1) ? 1.0 : 0.0);
    const triadSuper = Array(n).fill(0); 
    const triadConsts = Array(n).fill(0); 

    for (let i = 1; i < n - 1; i++) {
      triadSub[i] = h[i - 1];
      triadMain[i] = 2.0 * (h[i - 1] + h[i]);
      triadSuper[i] = h[i];
      
      const rateRight = (aCoeffs[i + 1] - aCoeffs[i]) / h[i];
      const rateLeft = (aCoeffs[i] - aCoeffs[i - 1]) / h[i - 1];
      triadConsts[i] = 3.0 * (rateRight - rateLeft);
    }

    const cMoments = Array(n).fill(0);
    const cp = Array(n).fill(0);
    const dp = Array(n).fill(0);

    cp[0] = triadSuper[0] / triadMain[0];
    dp[0] = triadConsts[0] / triadMain[0];

    for (let i = 1; i < n; i++) {
      const den = triadMain[i] - triadSub[i] * cp[i - 1];
      if (Math.abs(den) < 1e-12) {
        cp[i] = 0;
        dp[i] = 0;
      } else {
        cp[i] = triadSuper[i] / den;
        dp[i] = (triadConsts[i] - triadSub[i] * dp[i - 1]) / den;
      }
    }

    cMoments[n - 1] = dp[n - 1];
    for (let i = n - 2; i >= 0; i--) {
      cMoments[i] = dp[i] - cp[i] * cMoments[i + 1];
    }

    const computedSplines: SplineInterval[] = [];
    for (let i = 0; i < n - 1; i++) {
      const s_a = aCoeffs[i];
      const s_c = cMoments[i];
      const s_d = (cMoments[i + 1] - cMoments[i]) / (3.0 * h[i]);
      const s_b = (aCoeffs[i + 1] - aCoeffs[i]) / h[i] - (h[i] * (cMoments[i + 1] + 2.0 * cMoments[i])) / 3.0;

      computedSplines.push({
        a: s_a,
        b: s_b,
        c: s_c,
        d: s_d,
        x: sorted[i].x
      });
    }

    return computedSplines;
  };

  const evaluateSplines = (intervals: SplineInterval[], sortedPts: Point[], tx: number): number => {
    if (sortedPts.length === 0) return 0;
    if (sortedPts.length === 2) {
      const slope = (sortedPts[1].y - sortedPts[0].y) / (sortedPts[1].x - sortedPts[0].x);
      return sortedPts[0].y + slope * (tx - sortedPts[0].x);
    }
    if (intervals.length === 0) return 0;

    // Clamp boundary evaluation
    const n = sortedPts.length;
    let tCl = tx;
    if (tx < sortedPts[0].x) tCl = sortedPts[0].x;
    if (tx > sortedPts[n - 1].x) tCl = sortedPts[n - 1].x;

    let segmentIdx = 0;
    for (let idx = 0; idx < intervals.length; idx++) {
      if (tCl >= sortedPts[idx].x && tCl <= sortedPts[idx + 1].x) {
        segmentIdx = idx;
        break;
      }
    }

    const s = intervals[segmentIdx];
    const dx = tCl - s.x;
    return s.a + s.b * dx + s.c * Math.pow(dx, 2) + s.d * Math.pow(dx, 3);
  };

  // Synchronize Spline calculation
  useEffect(() => {
    const computed = computeCubicSplines(discreteVelocityPoints);
    setSplineIntervals(computed);
  }, [discreteVelocityPoints]);

  // Evaluator for v(t) depending on settings
  const evaluateV = (t: number): number => {
    if (velocityModelType === "analitico") {
      if (scaleToOneHour) {
        // Map [0, 3600] interval elegantly to a non-collapsing 10-second math wave profile to avoid crazy oscillations
        const tScaled = (t / 3600.0) * 10.0;
        return paramW0 * Math.sin(paramK * tScaled) * Math.exp(-paramC * tScaled) + paramV0;
      }
      return paramW0 * Math.sin(paramK * t) * Math.exp(-paramC * t) + paramV0;
    } else {
      // Interpolated spline velocity profile
      const sorted = [...discreteVelocityPoints].sort((a,b) => a.x - b.x);
      if (sorted.length < 2) return 0;
      
      const tMin = sorted[0].x;
      const tMax = sorted[sorted.length - 1].x;

      if (scaleToOneHour) {
        // Map the full 1-hour interval [0, 3600] back into the underlying Spline's domain [tMin, tMax]
        const tMapped = tMin + (t / 3600.0) * (tMax - tMin);
        return evaluateSplines(splineIntervals, sorted, tMapped);
      }
      return evaluateSplines(splineIntervals, sorted, t);
    }
  };

  // Adjust bounds dynamically on toggles
  useEffect(() => {
    if (scaleToOneHour) {
      setLowerBoundA(0.0);
      setUpperBoundB(3600.0); // 1 hour in seconds
    } else {
      if (velocityModelType === "analitico") {
        setLowerBoundA(0.0);
        setUpperBoundB(10.0);
      } else {
        const sorted = [...discreteVelocityPoints].sort((a,b) => a.x - b.x);
        setLowerBoundA(sorted[0]?.x || 0.0);
        setUpperBoundB(sorted[sorted.length - 1]?.x || 30.0);
      }
    }
  }, [scaleToOneHour, velocityModelType, discreteVelocityPoints]);

  // Run Integration Calculations
  const runIntegrationCalculations = () => {
    const a = lowerBoundA;
    const b = upperBoundB;
    if (a >= b) return;

    // 1. High-Density Riemann Simpson representing the comparative exact benchmark
    const exactSegmentsCount = 4000;
    const exactH = (b - a) / exactSegmentsCount;
    let exactSum = evaluateV(a) + evaluateV(b);
    for (let i = 1; i < exactSegmentsCount; i++) {
      if (i % 2 === 1) {
        exactSum += 4.0 * evaluateV(a + i * exactH);
      } else {
        exactSum += 2.0 * evaluateV(a + i * exactH);
      }
    }
    const finalExactValue = (exactSum * exactH) / 3.0;
    setExactI(finalExactValue);

    // 2. Composite Trapezoidal Rule
    const hTrap = (b - a) / segmentsN;
    let trapSum = 0.5 * (evaluateV(a) + evaluateV(b));
    for (let i = 1; i < segmentsN; i++) {
      trapSum += evaluateV(a + i * hTrap);
    }
    setTrapezoidI(trapSum * hTrap);

    // 3. Composite Simpson's 1/3 Rule (calculated with current segments, warn if segments odd)
    const hSimp13 = (b - a) / segmentsN;
    let simp13Sum = evaluateV(a) + evaluateV(b);
    for (let i = 1; i < segmentsN; i++) {
      if (i % 2 === 1) {
        simp13Sum += 4.0 * evaluateV(a + i * hSimp13);
      } else {
        simp13Sum += 2.0 * evaluateV(a + i * hSimp13);
      }
    }
    setSimpson13I((simp13Sum * hSimp13) / 3.0);

    // 4. Composite Simpson's 3/8 Rule (calculated with current segments, warn if not multiple of 3)
    const hSimp38 = (b - a) / segmentsN;
    let simp38Sum = evaluateV(a) + evaluateV(b);
    for (let i = 1; i < segmentsN; i++) {
      if (i % 3 === 0) {
        simp38Sum += 2.0 * evaluateV(a + i * hSimp38);
      } else {
        simp38Sum += 3.0 * evaluateV(a + i * hSimp38);
      }
    }
    setSimpson38I((simp38Sum * hSimp38 * 3.0) / 8.0);
  };

  useEffect(() => {
    runIntegrationCalculations();
  }, [lowerBoundA, upperBoundB, segmentsN, paramW0, paramK, paramC, paramV0, velocityModelType, scaleToOneHour, splineIntervals, discreteVelocityPoints]);

  const handleResetParameters = () => {
    setVelocityModelType("analitico");
    setScaleToOneHour(true);
    setSegmentsN(12);
    setParamW0(150.0);
    setParamK(0.85);
    setParamC(0.12);
    setParamV0(450.0);
    setDiscreteVelocityPoints([
      { x: 1.0, y: 550.0 },
      { x: 5.0, y: 1850.0 },
      { x: 10.0, y: 450.0 },
      { x: 15.0, y: 2800.0 },
      { x: 20.0, y: 950.0 },
      { x: 30.0, y: 3100.0 }
    ]);
  };

  const addPoint = () => {
    if (discreteVelocityPoints.length >= 8) return;
    const sorted = [...discreteVelocityPoints].sort((a,b) => a.x - b.x);
    const lastX = sorted[sorted.length - 1].x;
    const lastY = sorted[sorted.length - 1].y;
    setDiscreteVelocityPoints([...discreteVelocityPoints, { x: lastX + 5.0, y: Math.max(100, Math.round(lastY * 0.9 + 250)) }]);
  };

  const removePoint = (idx: number) => {
    if (discreteVelocityPoints.length <= 3) return; // at least 3 points for quadratic splines
    setDiscreteVelocityPoints(discreteVelocityPoints.filter((_, i) => i !== idx));
  };

  const updatePoint = (idx: number, field: "x" | "y", value: string) => {
    const num = parseFloat(value) || 0;
    setDiscreteVelocityPoints(discreteVelocityPoints.map((pt, i) => i === idx ? { ...pt, [field]: num } : pt));
  };

  // Parity / multiplier validations
  const isSimpsonEven = segmentsN % 2 === 0;
  const isSimpson38Mult3 = segmentsN % 3 === 0;

  // Relative errors comparing against reference high-resolution curve
  const errorTrap = Math.abs(trapezoidI - exactI) / (exactI || 1) * 100;
  const errorS13 = isSimpsonEven ? (Math.abs(simpson13I - exactI) / (exactI || 1) * 100) : null;
  const errorS38 = isSimpson38Mult3 ? (Math.abs(simpson38I - exactI) / (exactI || 1) * 100) : null;

  // ----------------------------------------------------
  // CLASSICAL PHYSICS LINEAR MRU MODEL FOR DEVIATION
  // ----------------------------------------------------
  // Classical MRU assumption uses either a uniform cruise velocity, or the average velocity sample values
  const getCruiseV = (): number => {
    if (velocityModelType === "analitico") {
      return paramV0; // baseline translation speed
    } else {
      // average of user selected discrete points
      const sum = discreteVelocityPoints.reduce((acc, p) => acc + p.y, 0);
      return sum / (discreteVelocityPoints.length || 1);
    }
  };

  const cruiseSpeedMRU = getCruiseV();
  const classicalLinearDistanceMRU = cruiseSpeedMRU * (upperBoundB - lowerBoundA);
  
  // Numerical displacement approximation selected for primary output comparing with MRU
  const primaryNumericalDistance = trapezoidI;
  const distanceDifference = Math.abs(primaryNumericalDistance - classicalLinearDistanceMRU);
  const anomalyPercentage = (distanceDifference / (classicalLinearDistanceMRU || 1)) * 100;

  // SVG parameters and coordinates scaling
  const svgW = 600;
  const svgH = 220;
  const margin = { top: 20, right: 35, bottom: 40, left: 65 };

  const chartPoints: { x: number; y: number }[] = [];
  const svgSegs = 70;
  const stepSize = (upperBoundB - lowerBoundA) / svgSegs;

  for (let i = 0; i <= svgSegs; i++) {
    const tx = lowerBoundA + i * stepSize;
    chartPoints.push({ x: tx, y: evaluateV(tx) });
  }

  const plotMinX = lowerBoundA - (upperBoundB - lowerBoundA) * 0.05;
  const plotMaxX = upperBoundB + (upperBoundB - lowerBoundA) * 0.05;

  const yVals = chartPoints.map(p => p.y);
  const minYVal = Math.min(...yVals, 0);
  const maxYVal = Math.max(...yVals, 2500);
  const plotMinY = minYVal - (maxYVal - minYVal) * 0.12;
  const plotMaxY = maxYVal + (maxYVal - minYVal) * 0.12;

  const getSvgX = (vx: number) => {
    return margin.left + ((vx - plotMinX) / (plotMaxX - plotMinX)) * (svgW - margin.left - margin.right);
  };

  const getSvgY = (vy: number) => {
    return margin.top + (1 - (vy - plotMinY) / (plotMaxY - plotMinY)) * (svgH - margin.top - margin.bottom);
  };

  // Build SVG polygon representation of the Area
  let areaPolygonD = "";
  if (chartPoints.length > 0) {
    const zeroY = getSvgY(0);
    const startX = getSvgX(lowerBoundA);
    const endX = getSvgX(upperBoundB);

    areaPolygonD = `M ${startX} ${zeroY} ` +
      chartPoints.map(p => `L ${getSvgX(p.x)} ${getSvgY(p.y)}`).join(" ") +
      ` L ${endX} ${zeroY} Z`;
  }

  // Curve path outline
  let curveD = "";
  if (chartPoints.length > 0) {
    curveD = `M ${getSvgX(chartPoints[0].x)} ${getSvgY(chartPoints[0].y)} ` +
      chartPoints.slice(1).map(p => `L ${getSvgX(p.x)} ${getSvgY(p.y)}`).join(" ");
  }

  // Label names for displaying units
  const rangeDisplayLabel = scaleToOneHour ? "1 hora (3600s)" : `${lowerBoundA.toFixed(1)}s - ${upperBoundB.toFixed(1)}s`;

  return (
    <div className="space-y-6 animate-fadeIn" id="esc-d-integration-dynamic-root">

      {/* Main Feature Headers */}
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        <div className="space-y-1.5 flex-1">
          <span className="text-[10px] uppercase font-mono bg-amber-500/10 text-amber-500 px-2 py-0.5 rounded border border-amber-500/20 font-bold block w-fit">
            Escenario D • Dinámica Integrativa del Fenómeno
          </span>
          <h3 className="text-lg font-black text-white uppercase font-mono tracking-tight flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-amber-500" /> Cálculo del Desplazamiento Tridimensional Acumulado
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
            Integre la curva de velocidad variable ($v(t)$) mediante métodos numéricos compuestos y compárelo frente a un modelo de física lineal MRU para diagnosticar la magnitud del empuje gravitario anómalo.
          </p>
        </div>

        {/* Action controls */}
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            onClick={handleResetParameters}
            className="px-3 py-1.5 font-mono font-bold text-[11px] bg-slate-950 text-slate-400 border border-slate-800 rounded-xl hover:bg-slate-900 transition flex items-center gap-1.5 cursor-pointer"
            id="btn-integration-reset"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500" /> Reconfigurar Todo
          </button>
        </div>
      </div>

      {/* Dual Column Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Left Column: Analytical Math Wave sliders OR custom Discrete Radar speed nodes */}
        <div className="lg:col-span-5 space-y-5">
          
          <div className="bg-slate-900/60 border border-slate-800 p-5 rounded-xl space-y-4">
            
            {/* Tab navigation for velocity selection */}
            <div className="space-y-2">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest block">
                🛠️ Trazado de Velocidad Origen [v(t)]
              </span>
              <div className="grid grid-cols-2 bg-slate-950 p-1 rounded-xl border border-slate-850">
                <button
                  type="button"
                  onClick={() => setVelocityModelType("analitico")}
                  className={`py-1.5 rounded-lg text-xs font-mono font-bold uppercase transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    velocityModelType === "analitico" ? "bg-amber-500/10 text-amber-400 border-b border-amber-500/40 font-black" : "text-slate-500 hover:text-slate-300"
                  }`}
                  id="tab-vel-analitica"
                >
                  <Gauge className="w-3.5 h-3.5" /> Onda Analítica
                </button>
                <button
                  type="button"
                  onClick={() => setVelocityModelType("interpolado")}
                  className={`py-1.5 rounded-lg text-xs font-mono font-bold uppercase transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    velocityModelType === "interpolado" ? "bg-amber-500/10 text-amber-400 border-b border-amber-500/40 font-black" : "text-slate-500 hover:text-slate-300"
                  }`}
                  id="tab-vel-interpolada"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Spline Esc. C
                </button>
              </div>
            </div>

            {/* Model details config */}
            {velocityModelType === "analitico" ? (
              <div className="space-y-4 fade-in" id="panel-inputs-analitico">
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-900 text-center relative">
                  <span className="absolute top-1 left-2 text-[7px] text-slate-600 font-mono font-bold uppercase">fórmula de tasa de velocidad</span>
                  <span className="font-mono text-cyan-400 font-bold block text-xs pt-1">
                    v(t) = {paramW0} · sen({paramK}t) · e^(-{paramC}t) + {paramV0}
                  </span>
                </div>

                <div className="space-y-3.5 text-xs">
                  {/* Amplitude slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Ancho de Onda Oscilante (w₀):</span>
                      <strong className="text-white font-mono">{paramW0.toFixed(0)} m/s</strong>
                    </div>
                    <input
                      type="range" min="30" max="350" step="5" value={paramW0}
                      onChange={(e) => setParamW0(parseFloat(e.target.value) || 120)}
                      className="w-full accent-amber-500 bg-slate-850 h-1 rounded cursor-pointer"
                    />
                  </div>

                  {/* Frequency slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Frecuencia del Pulso Inercial (k):</span>
                      <strong className="text-white font-mono">{paramK.toFixed(2)} rad/s</strong>
                    </div>
                    <input
                      type="range" min="0.2" max="2.5" step="0.05" value={paramK}
                      onChange={(e) => setParamK(parseFloat(e.target.value) || 0.85)}
                      className="w-full accent-amber-500 bg-slate-850 h-1 rounded cursor-pointer"
                    />
                  </div>

                  {/* Damping slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Factor de Fricción / Amortiguación (c):</span>
                      <strong className="text-white font-mono">{paramC.toFixed(3)}</strong>
                    </div>
                    <input
                      type="range" min="0.01" max="0.35" step="0.01" value={paramC}
                      onChange={(e) => setParamC(parseFloat(e.target.value) || 0.1)}
                      className="w-full accent-rose-500 bg-slate-850 h-1 rounded cursor-pointer"
                    />
                  </div>

                  {/* Cruising Speed Base */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Velocidad de Crucero Base (v₀):</span>
                      <strong className="text-amber-400 font-mono">{paramV0.toFixed(0)} m/s</strong>
                    </div>
                    <input
                      type="range" min="200" max="1500" step="25" value={paramV0}
                      onChange={(e) => setParamV0(parseFloat(e.target.value) || 450)}
                      className="w-full accent-amber-500 bg-slate-850 h-1 rounded cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5 fade-in" id="panel-inputs-interpolado">
                <div className="p-3 bg-slate-950 border border-slate-900 rounded-xl space-y-1 text-slate-400 text-xs">
                  <span className="text-[8px] uppercase tracking-wider font-bold text-slate-500 font-mono block">Curva Continua por Splines Cúbicos</span>
                  <p className="leading-snug">
                    Toma los tiempos y vectores de velocidad introducidos a continuación y modela un polinomio continuo segmental de tercer grado $S(t) \in C^2$ para integrarlo.
                  </p>
                </div>

                {/* List point nodes editor */}
                <div className="space-y-2 text-xs font-mono max-h-52 overflow-y-auto pr-1">
                  {discreteVelocityPoints.map((pt, index) => (
                    <div key={index} className="flex gap-2 items-center bg-slate-950 p-1.5 border border-slate-900 rounded-xl">
                      <span className="text-[9px] text-slate-600 font-extrabold px-1">Obs {index + 1}</span>
                      
                      {/* position x - seconds */}
                      <div className="bg-slate-900 rounded p-1 flex-1 relative">
                        <span className="absolute top-0.5 left-1 text-[7px] text-slate-605">T (s)</span>
                        <input
                          type="number" step="0.5" value={pt.x}
                          onChange={(e) => updatePoint(index, "x", e.target.value)}
                          className="w-full text-center text-white bg-transparent outline-none font-bold pt-2 font-mono text-[10.5px]"
                        />
                      </div>

                      {/* position y - velocity */}
                      <div className="bg-slate-900 rounded p-1 flex-1 relative">
                        <span className="absolute top-0.5 left-1 text-[7px] text-slate-605">V (m/s)</span>
                        <input
                          type="number" step="100" value={pt.y}
                          onChange={(e) => updatePoint(index, "y", e.target.value)}
                          className="w-full text-center text-cyan-400 bg-transparent outline-none font-bold pt-2 font-mono text-[10.5px]"
                        />
                      </div>

                      <button
                        onClick={() => removePoint(index)}
                        className="p-1 text-rose-400 bg-rose-500/10 rounded border border-rose-500/20 hover:bg-rose-500/20 hover:text-white cursor-pointer shrink-0 disabled:opacity-40"
                        disabled={discreteVelocityPoints.length <= 3}
                        title="Remover punto"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 justify-between">
                  {/* Append Observation node */}
                  <button
                    onClick={addPoint}
                    disabled={discreteVelocityPoints.length >= 8}
                    className="flex-1 py-1 text-center text-[10.5px] bg-slate-950 text-cyan-400 border border-slate-850 rounded-lg hover:bg-slate-900 transition font-bold cursor-pointer disabled:opacity-40"
                  >
                    + Añadir Nodo ({discreteVelocityPoints.length}/8)
                  </button>
                </div>
              </div>
            )}

          </div>

          {/* Integration range bounds config and scaled to 1-hour toggle */}
          <div className="bg-slate-900/60 border border-slate-800 p-5 rounded-xl space-y-4">
            <span className="text-xs font-mono font-bold text-slate-400 block uppercase border-b border-slate-800 pb-2">
              🧭 Intervalo de Observación & Segmentos
            </span>

            {/* Toggle 3600 seconds (1 hour) block */}
            <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-900 rounded-xl">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500" />
                <div className="text-left">
                  <span className="text-xs font-mono font-black text-white block uppercase">Analizar 1 Hora Completa</span>
                  <span className="text-[9px] text-slate-500 block font-mono leading-none">Estira el recorrido para abarcar 3600s</span>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={scaleToOneHour}
                  onChange={(e) => setScaleToOneHour(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-slate-300 after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500"></div>
              </label>
            </div>

            {/* Interval boundaries inputs (only shows if NOT 1-hour preset, keeping interface super dynamic!) */}
            {!scaleToOneHour ? (
              <div className="grid grid-cols-2 gap-3 text-xs font-mono fade-in">
                <div className="bg-slate-950 p-2 rounded-lg border border-slate-900 text-center">
                  <span className="text-[7.5px] text-slate-500 block uppercase">Tiempo Inicial A (s)</span>
                  <input
                    type="number" step="0.5" value={lowerBoundA}
                    onChange={(e) => setLowerBoundA(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full text-center text-white bg-transparent outline-none font-bold pt-1 text-xs"
                  />
                </div>
                <div className="bg-slate-950 p-2 rounded-lg border border-slate-900 text-center">
                  <span className="text-[7.5px] text-slate-500 block uppercase">Tiempo Final B (s)</span>
                  <input
                    type="number" step="0.5" value={upperBoundB}
                    onChange={(e) => setUpperBoundB(Math.max(lowerBoundA + 1, parseFloat(e.target.value) || 1))}
                    className="w-full text-center text-white bg-transparent outline-none font-bold pt-1 text-xs"
                  />
                </div>
              </div>
            ) : (
              <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-900 flex justify-between items-center text-xs text-white px-4 font-mono">
                <span className="text-slate-500 text-[10px] uppercase">Rango Fijo:</span>
                <span className="font-extrabold text-amber-400">t = 0s a t = 3,600s</span>
              </div>
            )}

            {/* Segments slider */}
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-slate-400 block">
                  Segmentos del Solucionador Numérico (n):
                </span>
                <span className="font-mono text-cyan-400 bg-cyan-950/20 border border-cyan-500/25 p-1 rounded text-[10px] font-black">
                  n = {segmentsN} divisiones
                </span>
              </div>
              <input
                type="range" min="6" max="36" step="2" value={segmentsN}
                onChange={(e) => setSegmentsN(parseInt(e.target.value) || 12)}
                className="w-full accent-cyan-500 cursor-pointer bg-slate-850 h-1.5 rounded"
              />
            </div>

            {/* Verification of composite requirements */}
            <div className="grid grid-cols-2 gap-2 text-[9px] font-mono p-2 bg-slate-950 border border-slate-900 rounded-lg text-slate-500">
              <div className="text-center rounded border border-slate-900 p-1">
                <span className="block opacity-90">Simpson 1/3:</span>
                <span className={`font-bold uppercase ${isSimpsonEven ? "text-emerald-400" : "text-amber-500 bg-amber-500/5 px-2 py-0.5 rounded"}`}>
                  {isSimpsonEven ? "✓ n es par" : "❌ Requiere par"}
                </span>
              </div>
              <div className="text-center rounded border border-slate-900 p-1">
                <span className="block opacity-90">Simpson 3/8:</span>
                <span className={`font-bold uppercase ${isSimpson38Mult3 ? "text-emerald-400" : "text-amber-500 bg-amber-500/5 px-2 py-0.5 rounded"}`}>
                  {isSimpson38Mult3 ? "✓ n mult-3" : "👁️ No mult-3"}
                </span>
              </div>
            </div>

          </div>

        </div>

        {/* Right Column: Mathematical Plot and Numerical Analysis */}
        <div className="lg:col-span-7 space-y-4">
          
          {/* Main Integral Graphic */}
          <div className="bg-[#0b0f19] border border-slate-800 p-5 rounded-xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-850 pb-2.5">
              <span className="text-xs font-mono font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-amber-500 animate-spin-slow" />
                Región de Integral Definida sobre {rangeDisplayLabel}
              </span>
              <span className="text-[9px] font-mono text-slate-500 block uppercase font-bold">
                Área = Desplazamiento Total
              </span>
            </div>

            <div className="bg-[#02050f] rounded-xl border border-slate-950 p-2.5 overflow-hidden relative" id="integration-vectorial-plane">
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto block select-none">
                
                {/* Definite Integral Area shading under the curve */}
                {areaPolygonD && (
                  <path d={areaPolygonD} fill="#f59e0b" fillOpacity="0.12" />
                )}

                {/* Base curve line layout */}
                {curveD && (
                  <path 
                    d={curveD} 
                    fill="none" 
                    stroke="#f59e0b" 
                    strokeWidth="2.5" 
                    className="drop-shadow-[0_0_5px_rgba(245,158,11,0.25)]"
                  />
                )}

                {/* Vertical boundaries indicators */}
                <line
                  x1={getSvgX(lowerBoundA)} y1={margin.top}
                  x2={getSvgX(lowerBoundA)} y2={svgH - margin.bottom}
                  stroke="#ef4444" strokeWidth="1" strokeDasharray="3 3"
                />
                <line
                  x1={getSvgX(upperBoundB)} y1={margin.top}
                  x2={getSvgX(upperBoundB)} y2={svgH - margin.bottom}
                  stroke="#ef4444" strokeWidth="1" strokeDasharray="3 3"
                />

                {/* Horizontal x axis time markers */}
                {hAxisTicks(plotMinX, plotMaxX).map((tick, idx) => {
                  const sx = getSvgX(tick);
                  if (sx < margin.left || sx > svgW - margin.right) return null;
                  return (
                    <g key={idx}>
                      <line x1={sx} y1={margin.top} x2={sx} y2={svgH - margin.bottom} stroke="#111827" strokeWidth="0.8" />
                      <text x={sx} y={svgH - margin.bottom + 11} textAnchor="middle" className="text-[8px] font-mono fill-slate-500">
                        {tick.toLocaleString()}s
                      </text>
                    </g>
                  );
                })}

                {/* Vertical numerical ticks on left */}
                {vAxisTicks(plotMinY, plotMaxY).map((tick, idx) => {
                  const sy = getSvgY(tick);
                  if (sy < margin.top || sy > svgH - margin.bottom) return null;
                  return (
                    <g key={idx}>
                      <line x1={margin.left} y1={sy} x2={svgW - margin.right} y2={sy} stroke="#111827" strokeWidth="0.8" />
                      <text x={margin.left - 8} y={sy + 3} textAnchor="end" className="text-[8px] font-mono fill-slate-500">
                        {tick.toLocaleString()} m/s
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Solutions display table comparing models */}
          <div className="bg-[#0b101f]/75 border border-slate-850 p-5 rounded-xl space-y-4">
            
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-850 pb-2.5 gap-1.5">
              <span className="text-xs font-mono font-bold text-slate-350 uppercase">
                🛰️ Desplazamiento Total Evaluado d = ∫ v(t) dt
              </span>
              <span className="text-[10px] text-slate-500 font-mono">
                Rango: <strong className="text-white font-mono">{rangeDisplayLabel}</strong>
              </span>
            </div>

            {/* Numeric Methods display Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-center">
              
              {/* Composite Trapezoidal */}
              <div className="p-3 bg-slate-950/80 border border-slate-900 rounded-xl space-y-1 relative">
                <span className="text-[9px] text-slate-500 font-extrabold block uppercase tracking-wider font-mono">Trapecio Compuesto</span>
                <span className="text-base font-mono font-black text-white block">
                  {trapezoidI.toLocaleString("es-BO", { maximumFractionDigits: 3 })} m
                </span>
                <span className="text-[8px] text-rose-450 font-semibold block font-mono">
                  Error Local: O(h²) • Dev: {errorTrap.toExponential(3)}%
                </span>
              </div>

              {/* Composite Simpson 1/3 */}
              <div className="p-3 bg-[#021f1d]/30 border border-teal-900/30 rounded-xl space-y-1 relative">
                <span className="text-[9px] text-teal-405 font-bold block uppercase tracking-wider font-mono">Simpson 1/3 Comp.</span>
                <span className="text-base font-mono font-black text-teal-400 block">
                  {simpson13I.toLocaleString("es-BO", { maximumFractionDigits: 3 })} m
                </span>
                <span className="text-[8px] text-emerald-450 block font-mono font-bold">
                  {isSimpsonEven && errorS13 !== null ? `Error: ${errorS13.toExponential(4)}%` : "⚠️ Req. n par para Simpson"}
                </span>
              </div>

              {/* Composite Simpson 3/8 */}
              <div className="p-3 bg-[#110526]/50 border border-purple-900/40 rounded-xl space-y-1 relative">
                <span className="text-[9px] text-purple-400 font-bold block uppercase tracking-wider font-mono font-semibold">Simpson 3/8 Comp.</span>
                <span className="text-base font-mono font-black text-purple-400 block">
                  {simpson38I.toLocaleString("es-BO", { maximumFractionDigits: 3 })} m
                </span>
                <span className="text-[8px] text-purple-450 block font-mono font-bold">
                  {isSimpson38Mult3 && errorS38 !== null ? `Error: ${errorS38.toExponential(4)}%` : "⚠️ Estrecho si n no div-3"}
                </span>
              </div>

            </div>

            {/* Comparative analysis with Classical linear MRU physics */}
            <div className="bg-[#02050e] p-4 rounded-xl border border-slate-900 space-y-3 font-mono">
              <span className="text-[10px] text-slate-400 font-extrabold block uppercase tracking-widest border-b border-slate-900 pb-1.5">
                📈 Ajuste Comparativo con Mecánica Clásica Lineal (M.R.U.)
              </span>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                
                {/* MRU block */}
                <div className="space-y-1.5 p-2 bg-slate-950/40 rounded-lg">
                  <span className="text-slate-500 font-bold block text-[9px] uppercase">Predicción MRU Lineal</span>
                  <span className="text-[10px] text-slate-400 block">Supone velocidad uniforme de cruce:</span>
                  <span className="text-[#94a3b8] font-bold text-xs block">
                    V_mru = {cruiseSpeedMRU.toFixed(2)} m/s
                  </span>
                  <span className="text-white font-black text-[13px] block">
                    Distancia MRU = {classicalLinearDistanceMRU.toLocaleString("es-BO", { maximumFractionDigits: 1 })} m
                  </span>
                </div>

                {/* Integration difference anomaly */}
                <div className="space-y-1.5 p-2 bg-[#1b1202]/30 border border-amber-900/20 rounded-lg">
                  <span className="text-amber-500 font-bold block text-[9px] uppercase">Anomalía Cinemática Detectada</span>
                  <span className="text-[10px] text-slate-400 block">Exceso de desplazamiento neto no lineal:</span>
                  <span className="text-amber-450 font-bold text-xs block">
                    Δd_neto = {distanceDifference.toLocaleString("es-BO", { maximumFractionDigits: 1 })} metros
                  </span>
                  <span className="text-amber-400 font-black text-[13px] block flex items-center gap-1">
                    Anomalía de Ruta: {anomalyPercentage.toFixed(3)}%
                  </span>
                </div>

              </div>
            </div>

            {/* Scientific Interpretation */}
            <div className="bg-slate-950 border border-slate-900 p-4 rounded-xl flex items-start gap-3 text-xs leading-relaxed">
              <Lightbulb className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold text-white uppercase block font-mono text-[10px]">Análisis de Trascendencia & Desviación Académica</span>
                <p className="text-slate-400 block">
                  En física clásica lineal MRU, se asume que un objeto vuela con una velocidad media constante, resultando en un desplazamiento de <strong className="text-white">{classicalLinearDistanceMRU.toLocaleString("es-BO", { maximumFractionDigits: 1 })} metros</strong>.
                </p>
                <p className="text-slate-400 block pt-1.5">
                  Sin embargo, al integrar la función de velocidad anómala real mediante la <strong className="text-amber-405 font-mono">Regla de Simpson 1/3 Compuesta</strong> (cuya convergencia residual es óptima a <strong className="text-white">O(h⁴)</strong>), descubrimos un desplazamiento real de <strong className="text-cyan-400 font-mono">{simpson13I.toLocaleString("es-BO", { maximumFractionDigits: 1 })} metros</strong>.
                  Esto representa una <strong className="text-amber-405">anomalía cinemática neta del {anomalyPercentage.toFixed(2)}%</strong> en el recorrido acumulado del fenómeno FANI. Este empuje adicional denota un vector gravitatorio autoregulado característico, imposible de predecir por modelos cinemáticos tradicionales.
                </p>
              </div>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
}

// Axis helper ticks
function hAxisTicks(min: number, max: number): number[] {
  const ticks = [];
  const range = max - min;
  const step = Math.ceil(range / 6) || 1;
  const start = Math.floor(min / step) * step;
  for (let t = start; t <= max; t += step) {
    if (t >= min) ticks.push(t);
  }
  return ticks;
}

function vAxisTicks(min: number, max: number): number[] {
  const ticks = [];
  const range = max - min;
  const rawStep = range / 5;
  let step = 500;
  if (rawStep < 100) step = 100;
  else if (rawStep < 250) step = 250;
  else if (rawStep < 800) step = 500;
  else step = 1000;

  const start = Math.floor(min / step) * step;
  for (let t = start; t <= max; t += step) {
    ticks.push(t);
  }
  return ticks;
}
