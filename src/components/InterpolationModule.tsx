import React, { useState, useEffect } from "react";
import { 
  Play, 
  RotateCcw, 
  Route, 
  Plus, 
  Trash2, 
  Info, 
  Lightbulb, 
  Compass,
  TrendingUp,
  Award,
  AlertTriangle,
  Settings,
  Sparkles
} from "lucide-react";

interface Point {
  x: number;
  y: number;
}

interface InterpolationModuleProps {
  preset?: string | null;
  onClearPreset?: () => void;
}

export default function InterpolationModule({ preset, onClearPreset }: InterpolationModuleProps = {}) {
  const [points, setPoints] = useState<Point[]>([
    { x: 1.0, y: 800.0 },
    { x: 5.0, y: 1200.0 },
    { x: 10.0, y: 2500.0 }
  ]);
  
  const [targetX, setTargetX] = useState<number>(3.0);
  const [variableMode, setVariableMode] = useState<"altitud" | "velocidad">("altitud");

  useEffect(() => {
    if (preset === "case1") {
      loadCaseStudy1();
      if (onClearPreset) {
        onClearPreset();
      }
    }
  }, [preset]);
  
  const [lagrangeResult, setLagrangeResult] = useState<number | null>(null);
  const [newtonResult, setNewtonResult] = useState<number | null>(null);
  const [splineResult, setSplineResult] = useState<number | null>(null);

  // States for divided difference table
  const [dividedDiffTable, setDividedDiffTable] = useState<number[][]>([]);
  const [newtonCoeffs, setNewtonCoeffs] = useState<number[]>([]);
  
  // Tab for showing coefficients or full triangle
  const [mathTab, setMathTab] = useState<"coeffs" | "table">("coeffs");

  // Load Case Study 1 (Standard 3 Points)
  const loadCaseStudy1 = () => {
    setVariableMode("altitud");
    setPoints([
      { x: 1.0, y: 800.0 },
      { x: 5.0, y: 1200.0 },
      { x: 10.0, y: 2500.0 }
    ]);
    setTargetX(3.0);
  };

  // Load Case Study 2 (Erratic FANI tracking at seconds 1, 5, 10, 15, 20, 30)
  const loadCaseStudy2 = () => {
    setVariableMode("velocidad");
    setPoints([
      { x: 1.0, y: 550.0 },
      { x: 5.0, y: 1850.0 },
      { x: 10.0, y: 450.0 },
      { x: 15.0, y: 2800.0 },
      { x: 20.0, y: 950.0 },
      { x: 30.0, y: 3100.0 }
    ]);
    setTargetX(12.5);
  };

  const addPoint = () => {
    if (points.length >= 9) return; // limit for UX sanity
    const nextX = points.length > 0 ? Math.round((points[points.length - 1].x + 4.0) * 10) / 10 : 0;
    const nextY = points.length > 0 ? Math.round(points[points.length - 1].y * 0.95 + 150) : 500;
    setPoints([...points, { x: nextX, y: nextY }]);
  };

  const removePoint = (idx: number) => {
    if (points.length <= 2) return; // minimum 2 points
    setPoints(points.filter((_, i) => i !== idx));
  };

  const updatePoint = (idx: number, field: "x" | "y", val: string) => {
    const newVal = parseFloat(val) || 0;
    setPoints(points.map((p, i) => i === idx ? { ...p, [field]: newVal } : p));
  };

  const handleReset = () => {
    loadCaseStudy1();
  };

  // Check unique times to prevent division by zero
  const duplicateTimes = points.filter((p, i) => points.findIndex(op => op.x === p.x) !== i);
  const hasDuplicates = duplicateTimes.length > 0;

  // ==========================================
  // 1. LAGRANGE INTERPOLATION METHOD
  // ==========================================
  const evaluateLagrange = (ptList: Point[], tx: number): number => {
    let sum = 0;
    const n = ptList.length;
    for (let i = 0; i < n; i++) {
      let term = ptList[i].y;
      for (let j = 0; j < n; j++) {
        if (j !== i) {
          const delta = ptList[i].x - ptList[j].x;
          if (Math.abs(delta) < 1e-10) continue;
          term *= (tx - ptList[j].x) / delta;
        }
      }
      sum += term;
    }
    return sum;
  };

  // ==========================================
  // 2. NEWTON DIVIDED DIFFERENCES
  // ==========================================
  const computeNewtonDividedDifferences = (ptList: Point[]) => {
    const n = ptList.length;
    const sorted = [...ptList].sort((a,b) => a.x - b.x);
    
    // Create divided diff pyramid table (n x n)
    const table: number[][] = Array(n).fill(0).map(() => Array(n).fill(0));
    
    // Column 0 is the initial function value y
    for (let i = 0; i < n; i++) {
      table[i][0] = sorted[i].y;
    }
    
    // Calculate subsequent columns
    for (let j = 1; j < n; j++) {
      for (let i = 0; i < n - j; i++) {
        const den = sorted[i + j].x - sorted[i].x;
        if (Math.abs(den) < 1e-10) {
          table[i][j] = 0;
        } else {
          table[i][j] = (table[i + 1][j - 1] - table[i][j - 1]) / den;
        }
      }
    }
    
    // Coefficients are the top diagonal of the table
    const coeffs = [];
    for (let j = 0; j < n; j++) {
      coeffs.push(table[0][j]);
    }
    
    setDividedDiffTable(table);
    setNewtonCoeffs(coeffs);
  };

  const evaluateNewton = (ptList: Point[], coeffs: number[], tx: number): number => {
    const sorted = [...ptList].sort((a,b) => a.x - b.x);
    let result = coeffs[0];
    let productTerm = 1.0;
    
    for (let i = 1; i < ptList.length; i++) {
      productTerm *= (tx - sorted[i - 1].x);
      result += coeffs[i] * productTerm;
    }
    return result;
  };

  // ==========================================
  // 3. NATURAL CUBIC SPLINES
  // ==========================================
  interface SplineInterval {
    a: number; // custom coeff constant
    b: number; // linear
    c: number; // quadratic
    d: number; // cubic
    x: number; // interval start
  }

  const [splineIntervals, setSplineIntervals] = useState<SplineInterval[]>([]);

  const computeCubicSplines = (ptList: Point[]) => {
    const sorted = [...ptList].sort((a, b) => a.x - b.x);
    const n = sorted.length;
    if (n < 3) {
      setSplineIntervals([]);
      return;
    }

    // Step 1: Compute interval steps h
    const h = Array(n - 1).fill(0);
    for (let i = 0; i < n - 1; i++) {
      h[i] = sorted[i + 1].x - sorted[i].x;
      if (h[i] <= 0) {
        setSplineIntervals([]);
        return; // invalid layout
      }
    }

    // Step 2: Establish linear tridiagonal equations system for natural moments (c_0 = 0, c_{n-1} = 0)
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

    // Tridiagonal Thomas algorithm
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

    // Fill structural spline coefficients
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

    setSplineIntervals(computedSplines);
  };

  const evaluateSplines = (intervals: SplineInterval[], sortedPts: Point[], tx: number): number => {
    if (intervals.length === 0) return 0;
    const n = sortedPts.length;
    
    // Find matching spline interval
    let segmentIdx = 0;
    for (let idx = 0; idx < intervals.length; idx++) {
      if (tx >= sortedPts[idx].x && tx <= sortedPts[idx + 1].x) {
        segmentIdx = idx;
        break;
      }
      if (tx < sortedPts[0].x) {
        segmentIdx = 0;
      } else if (tx > sortedPts[n - 1].x) {
        segmentIdx = intervals.length - 1;
      }
    }

    const s = intervals[segmentIdx];
    const dx = tx - s.x;
    return s.a + s.b * dx + s.c * Math.pow(dx, 2) + s.d * Math.pow(dx, 3);
  };

  // Evaluate all math in sequence
  useEffect(() => {
    if (hasDuplicates) {
      setLagrangeResult(null);
      setNewtonResult(null);
      setSplineResult(null);
      return;
    }

    const sorted = [...points].sort((a,b) => a.x - b.x);
    
    // 1. Lagrange
    const rLag = evaluateLagrange(sorted, targetX);
    setLagrangeResult(rLag);

    // 2. Newton
    computeNewtonDividedDifferences(sorted);
    
    // 3. Splines
    computeCubicSplines(sorted);
  }, [points, targetX, hasDuplicates]);

  useEffect(() => {
    if (hasDuplicates) return;
    if (newtonCoeffs.length > 0) {
      const rNewt = evaluateNewton(points, newtonCoeffs, targetX);
      setNewtonResult(rNewt);
    }
  }, [newtonCoeffs, targetX, points, hasDuplicates]);

  useEffect(() => {
    if (hasDuplicates) return;
    if (splineIntervals.length > 0) {
      const rSpl = evaluateSplines(splineIntervals, [...points].sort((a,b) => a.x - b.x), targetX);
      setSplineResult(rSpl);
    } else {
      // Piecewise linear fallback for 2 elements
      if (points.length === 2) {
        const sorted = [...points].sort((a,b) => a.x - b.x);
        const slope = (sorted[1].y - sorted[0].y) / (sorted[1].x - sorted[0].x);
        setSplineResult(sorted[0].y + slope * (targetX - sorted[0].x));
      }
    }
  }, [splineIntervals, targetX, points, hasDuplicates]);

  // Viewport calculation bounds
  const xVals = points.map(p => p.x);
  const minX = Math.min(...xVals, targetX, 0);
  const maxX = Math.max(...xVals, targetX, 32);
  const xPadding = (maxX - minX) * 0.1 || 2;
  const plotMinX = Math.max(0, minX - xPadding);
  const plotMaxX = maxX + xPadding;

  const yVals = points.map(p => p.y);
  const minY = Math.min(...yVals, 0);
  const maxY = Math.max(...yVals, 3000);
  const yPadding = (maxY - minY) * 0.12 || 400;
  const plotMinY = Math.max(-500, minY - yPadding); // allow negative for lagrange wild overshoot demo
  const plotMaxY = maxY + yPadding;

  // SVG configurations
  const svgW = 600;
  const svgH = 260;
  const margin = { top: 25, right: 35, bottom: 45, left: 65 };

  const getSvgX = (vx: number) => {
    return margin.left + ((vx - plotMinX) / (plotMaxX - plotMinX)) * (svgW - margin.left - margin.right);
  };

  const getSvgY = (vy: number) => {
    return margin.top + (1 - (vy - plotMinY) / (plotMaxY - plotMinY)) * (svgH - margin.top - margin.bottom);
  };

  // Click on SVG to calculate targetX
  const handleSvgInteraction = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickXFromLeft = e.clientX - rect.left;
    const clickPercent = clickXFromLeft / rect.width;
    
    const leftFrac = margin.left / svgW;
    const rightFrac = (svgW - margin.right) / svgW;
    
    if (clickPercent >= leftFrac && clickPercent <= rightFrac) {
      const plotFrac = (clickPercent - leftFrac) / (rightFrac - leftFrac);
      const computedValue = plotMinX + plotFrac * (plotMaxX - plotMinX);
      setTargetX(Math.round(computedValue * 10) / 10);
    }
  };

  // Curves plotting arrays (high density)
  const lagrangeCurvePoints: { x: number; y: number }[] = [];
  const splinesCurvePoints: { x: number; y: number }[] = [];
  const sortedPoints = [...points].sort((a, b) => a.x - b.x);

  if (sortedPoints.length > 1 && !hasDuplicates) {
    const span = sortedPoints[sortedPoints.length - 1].x - sortedPoints[0].x;
    const steps = 120; // dense curve lines
    const delta = span / steps;
    for (let i = 0; i <= steps; i++) {
      const curX = sortedPoints[0].x + i * delta;
      
      const yLag = evaluateLagrange(sortedPoints, curX);
      lagrangeCurvePoints.push({ x: curX, y: yLag });

      if (splineIntervals.length > 0) {
        const ySpl = evaluateSplines(splineIntervals, sortedPoints, curX);
        splinesCurvePoints.push({ x: curX, y: ySpl });
      } else if (points.length === 2) {
        const slope = (sortedPoints[1].y - sortedPoints[0].y) / (sortedPoints[1].x - sortedPoints[0].x);
        splinesCurvePoints.push({ x: curX, y: sortedPoints[0].y + slope * (curX - sortedPoints[0].x) });
      }
    }
  }

  let lagCurveD = "";
  if (lagrangeCurvePoints.length > 0) {
    lagCurveD = `M ${getSvgX(lagrangeCurvePoints[0].x)} ${getSvgY(lagrangeCurvePoints[0].y)} ` +
      lagrangeCurvePoints.map(p => `L ${getSvgX(p.x)} ${getSvgY(p.y)}`).join(" ");
  }

  let splCurveD = "";
  if (splinesCurvePoints.length > 0) {
    splCurveD = `M ${getSvgX(splinesCurvePoints[0].x)} ${getSvgY(splinesCurvePoints[0].y)} ` +
      splinesCurvePoints.map(p => `L ${getSvgX(p.x)} ${getSvgY(p.y)}`).join(" ");
  }

  // Label configuration depending on Variable choice
  const varUnit = variableMode === "altitud" ? "m" : "m/s";
  const varName = variableMode === "altitud" ? "Altitud (h)" : "Velocidad (v)";
  const varDescription = variableMode === "altitud" 
    ? "la altitud de vuelo del objeto errático" 
    : "la velocidad instantánea registrada por el radar";

  return (
    <div className="space-y-6 animate-fadeIn" id="esc-c-interpolation-control-view">

      {/* Hero Header Options */}
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        <div className="space-y-1.5 flex-1">
          <span className="text-[10px] uppercase font-mono bg-cyan-500/10 text-cyan-400 px-2 py-0.5 rounded border border-cyan-500/20 font-bold block w-fit">
            Escenario C • Ajuste Cinemático Segmental
          </span>
          <h3 className="text-lg font-black text-white uppercase font-mono tracking-tight flex items-center gap-2">
            <Route className="w-5 h-5 text-cyan-400 animate-pulse" /> Reconstrucción de Ruta con Datos Dispersos
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
            Un objeto vuela erráticamente. Al ingresar un instante de tiempo arbitrario, el modelo deduce y grafica la posición exacta interpolante por tres enfoques fundamentales: Lagrange, Newton y trazadores de Splines Cúbicos.
          </p>
        </div>

        {/* Buttons Preset */}
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            onClick={loadCaseStudy1}
            className={`px-3 py-1.5 font-mono font-bold text-[11px] rounded-xl border cursor-pointer transition flex items-center gap-1.5 ${
              points.length === 3 && points[1].x === 5
                ? "bg-cyan-500/10 text-cyan-400 border-cyan-550"
                : "bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-900"
            }`}
            title="Caso básico de 3 puntos de la UMSA para validación elemental."
          >
            <Award className="w-3.5 h-3.5 text-amber-400" /> Caso 1: Básico (3pt)
          </button>
          
          <button
            onClick={loadCaseStudy2}
            className={`px-3 py-1.5 font-mono font-bold text-[11px] rounded-xl border cursor-pointer transition flex items-center gap-1.5 ${
              points.length === 6 && points[5].x === 30
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-550 shadow-md"
                : "bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-900"
            }`}
            title="Caso con segundos 1, 5, 10, 15, 20, 30 de recorrido FANI."
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Caso 2: Errático (1,5..30s)
          </button>
        </div>
      </div>

      {/* Main Grid: Inputs Left vs Chart and Results Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Side: Coordinate Table and Controls */}
        <div className="lg:col-span-5 space-y-5">
          
          <div className="bg-slate-900/60 border border-slate-800 p-5 rounded-xl space-y-4">
            
            {/* Header with Type selector */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-800 pb-3 gap-2">
              <span className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-widest flex items-center gap-1.5">
                📊 Nodos Interactivos (T, Y)
              </span>
              
              {/* Variable mode select */}
              <div className="flex bg-slate-950 p-0.5 rounded-lg border border-slate-800">
                <button
                  type="button"
                  onClick={() => setVariableMode("altitud")}
                  className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase transition cursor-pointer ${
                    variableMode === "altitud" ? "bg-cyan-500/20 text-cyan-400" : "text-slate-400"
                  }`}
                >
                  Altitud
                </button>
                <button
                  type="button"
                  onClick={() => setVariableMode("velocidad")}
                  className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase transition cursor-pointer ${
                    variableMode === "velocidad" ? "bg-cyan-500/20 text-cyan-400" : "text-slate-400"
                  }`}
                >
                  Velocidad
                </button>
              </div>
            </div>

            {/* Error Duplicate alert */}
            {hasDuplicates && (
              <div className="bg-rose-500/10 border border-rose-500/30 p-3 rounded-lg flex items-start gap-2 text-rose-400 text-xs font-mono leading-relaxed">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 animate-bounce" />
                <div>
                  <strong className="block font-black uppercase text-[10px]">Tiempos Duplicados Detectados</strong>
                  La interpolación requiere coordenadas de tiempo únicas. Modifique los valores repetidos para restaurar el cómputo.
                </div>
              </div>
            )}

            {/* Add list inputs */}
            <div className="space-y-2 text-xs font-mono max-h-60 overflow-y-auto pr-1">
              {points.map((pt, idx) => (
                <div key={idx} className="flex gap-2 items-center bg-slate-950 p-2 border border-slate-900 rounded-xl">
                  <span className="text-[9px] text-slate-500 font-bold px-1">{idx + 1}</span>
                  
                  {/* variable t input */}
                  <div className="bg-slate-900/80 rounded px-2 py-1 flex-1 relative border border-transparent focus-within:border-slate-700">
                    <span className="absolute top-0.5 left-1 text-[7.5px] text-slate-500 uppercase">Tiempo t (s)</span>
                    <input
                      type="number" step="0.5" value={pt.x}
                      onChange={(e) => updatePoint(idx, "x", e.target.value)}
                      className="w-full text-center text-white bg-transparent outline-none font-bold pt-2.5"
                    />
                  </div>

                  {/* variable y input */}
                  <div className="bg-slate-900/80 rounded px-2 py-1 flex-1 relative border border-transparent focus-within:border-slate-700">
                    <span className="absolute top-0.5 left-1 text-[7.5px] text-slate-500 uppercase">
                      {variableMode === "altitud" ? "Altitud h (m)" : "Velocidad v (m/s)"}
                    </span>
                    <input
                      type="number" step="100" value={pt.y}
                      onChange={(e) => updatePoint(idx, "y", e.target.value)}
                      className="w-full text-center text-cyan-400 bg-transparent outline-none font-bold pt-2.5"
                    />
                  </div>

                  <button
                    onClick={() => removePoint(idx)}
                    className="p-1.5 bg-rose-550/10 text-rose-400 border border-rose-500/20 rounded-lg hover:bg-rose-500/20 hover:text-white cursor-pointer transition shrink-0"
                    disabled={points.length <= 2}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Append point button */}
            <button
              onClick={addPoint}
              disabled={points.length >= 9}
              className="w-full py-1.5 text-center text-xs bg-slate-950 text-cyan-400 border border-slate-800 rounded-xl hover:bg-slate-900 transition font-bold font-mono cursor-pointer disabled:opacity-40"
            >
              + Agregar Punto de Observación ({points.length}/9)
            </button>

            {/* Target Value Input Slider */}
            <div className="bg-slate-950/80 p-3.5 border border-slate-900 rounded-xl space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="text-[10px] text-slate-400 font-bold uppercase font-mono">
                  🎯 Evaluar Instante Arbitrario (t)
                </span>
                <span className="text-cyan-400 font-bold font-mono text-xs">t = {targetX} s</span>
              </div>
              <input
                type="range"
                min={Math.max(0, Math.floor(Math.min(...points.map(p => p.x)) - 3))}
                max={Math.ceil(Math.max(...points.map(p => p.x)) + 3)}
                step="0.1"
                value={targetX}
                onChange={(e) => setTargetX(parseFloat(e.target.value) || 0)}
                className="w-full accent-cyan-500 h-1 cursor-pointer bg-slate-800"
              />
              <p className="text-[9.5px]/relaxed text-slate-400">
                Se estimará {varDescription} correspondientes para {targetX}s por Lagrange, Newton y Splines.
              </p>
            </div>

          </div>

          {/* Expanded Newton Divided Differences section */}
          <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl space-y-3">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <span className="text-[10px] font-mono font-bold text-slate-350 uppercase tracking-wider">
                📑 Polinomio de Newton Dividido
              </span>
              <div className="flex bg-slate-950 p-0.5 rounded border border-slate-850">
                <button
                  onClick={() => setMathTab("coeffs")}
                  className={`px-1.5 py-0.5 rounded text-[8px] font-mono cursor-pointer uppercase font-bold text-center ${
                    mathTab === "coeffs" ? "bg-slate-850 text-cyan-400" : "text-slate-500"
                  }`}
                >
                  Coefs
                </button>
                <button
                  onClick={() => setMathTab("table")}
                  className={`px-1.5 py-0.5 rounded text-[8px] font-mono cursor-pointer uppercase font-bold text-center ${
                    mathTab === "table" ? "bg-slate-850 text-cyan-400" : "text-slate-500"
                  }`}
                >
                  Pirámide Completa
                </button>
              </div>
            </div>

            {hasDuplicates ? (
              <p className="text-[10px] font-mono text-slate-500 italic text-center py-2">
                Sin datos por tiempos duplicados
              </p>
            ) : mathTab === "coeffs" ? (
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-900 text-[10.5px] font-mono text-slate-400 space-y-1.5 max-h-48 overflow-y-auto">
                <span className="text-[8px] text-slate-500 font-bold uppercase block tracking-wider mb-1">Coeficientes Unilaterales $b_i$:</span>
                {newtonCoeffs.map((coeff, i) => (
                  <div key={i} className="flex justify-between items-center border-b border-slate-900/80 pb-1 text-xs">
                    <span className="text-slate-500 text-[10px]">f[x₀..x_{i}] (b_{i})</span>
                    <span className="text-cyan-400 font-bold font-mono">{coeff.toExponential(4)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-900 text-[10.5px] font-mono text-slate-400 overflow-x-auto max-h-48 overflow-y-auto">
                <span className="text-[8px] text-slate-500 font-bold uppercase block tracking-wider mb-2">Tabla de Diferencias Divididas:</span>
                <table className="w-full text-left text-[10px]">
                  <thead>
                    <tr className="border-b border-slate-800 text-[8px] text-slate-500 uppercase font-bold">
                      <th className="pb-1 pr-2">Node x_i</th>
                      <th className="pb-1 pr-2">Orden 0 (y)</th>
                      {points.slice(1).map((_, i) => (
                        <th key={i} className="pb-1 pr-2">Ord {i+1}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedPoints.map((pt, i) => (
                      <tr key={i} className="border-b border-slate-900/50 hover:bg-slate-900/20">
                        <td className="py-1 font-bold text-white text-[10px]">{pt.x}</td>
                        {dividedDiffTable[i]?.map((val, colIdx) => (
                          <td key={colIdx} className="py-1 pr-2 text-cyan-500/90 font-mono text-[9px]" title={`Fila ${i}, Col ${colIdx}`}>
                            {i < sortedPoints.length - colIdx ? val.toExponential(3) : ""}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>

        {/* Right Side: Graph Engine and Numerical Results */}
        <div className="lg:col-span-7 space-y-5">
          
          {/* Coordinates Graph plot container */}
          <div className="bg-[#0b0f19] border border-slate-800 p-5 rounded-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-850 pb-2.5 gap-2">
              <span className="text-xs font-mono font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-cyan-500 animate-spin-slow" />
                Intersección Continua de Ruta de Vuelo
              </span>
              
              <div className="flex flex-wrap gap-2 text-[9px] font-mono font-bold uppercase">
                <span className="flex items-center gap-1 bg-cyan-500/10 text-cyan-400 px-2 py-0.5 rounded border border-cyan-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span> Lagrange / Newton (Global)
                </span>
                <span className="flex items-center gap-1 bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Trazador Splines Cúbicos
                </span>
              </div>
            </div>

            {/* SVG area */}
            <div className="bg-[#02050f] rounded-xl border border-slate-950 p-2 overflow-hidden relative cursor-crosshair group" id="interpolation-plot-block">
              
              {/* Hint badge on hover */}
              <div className="absolute top-2 right-2 bg-slate-950/80 border border-slate-800 text-[8px] font-mono text-cyan-400 px-2 py-0.5 rounded pointer-events-none opacity-0 group-hover:opacity-100 transition duration-200">
                👆 Haga clic en el plano para definir [t]
              </div>

              <svg 
                viewBox={`0 0 ${svgW} ${svgH}`} 
                className="w-full h-auto block select-none"
                onClick={handleSvgInteraction}
              >
                
                {/* Horizontal time markers ticks */}
                {hAxisTicks(plotMinX, plotMaxX).map((tick, idx) => {
                  const sx = getSvgX(tick);
                  if (sx < margin.left || sx > svgW - margin.right) return null;
                  return (
                    <g key={idx}>
                      <line x1={sx} y1={margin.top} x2={sx} y2={svgH - margin.bottom} stroke="#111827" strokeWidth="0.8" />
                      <text x={sx} y={svgH - margin.bottom + 12} textAnchor="middle" className="text-[8px] font-mono fill-slate-500">{tick}s</text>
                    </g>
                  );
                })}

                {/* Vertical variable ticks */}
                {vAxisTicks(plotMinY, plotMaxY).map((tick, idx) => {
                  const sy = getSvgY(tick);
                  if (sy < margin.top || sy > svgH - margin.bottom) return null;
                  return (
                    <g key={idx}>
                      <line x1={margin.left} y1={sy} x2={svgW - margin.right} y2={sy} stroke="#111827" strokeWidth="0.8" />
                      <text x={margin.left - 8} y={sy + 3} textAnchor="end" className="text-[8px] font-mono fill-slate-500">
                        {tick.toLocaleString()} {varUnit}
                      </text>
                    </g>
                  );
                })}

                {/* Plot Interpolation Curves */}
                {!hasDuplicates && lagCurveD && (
                  <path 
                    d={lagCurveD} 
                    fill="none" 
                    stroke="#22d3ee" 
                    strokeWidth="1.5" 
                    strokeDasharray="4 3" 
                    opacity="0.75" 
                  />
                )}
                {!hasDuplicates && splCurveD && (
                  <path 
                    d={splCurveD} 
                    fill="none" 
                    stroke="#10b981" 
                    strokeWidth="2.5" 
                    className="drop-shadow-[0_0_4px_rgba(16,185,129,0.3)]"
                  />
                )}

                {/* Highlight discrete measurements points */}
                {points.map((pt, idx) => {
                  const sx = getSvgX(pt.x);
                  const sy = getSvgY(pt.y);
                  
                  const isOutOfLimits = sy < margin.top || sy > svgH - margin.bottom || sx < margin.left || sx > svgW - margin.right;
                  if (isOutOfLimits) return null;

                  return (
                    <g key={idx} className="transition duration-150 transform hover:scale-125 hover:cursor-pointer">
                      <circle cx={sx} cy={sy} r="5" fill="#020617" stroke="#06b6d4" strokeWidth="2.5" />
                      <circle cx={sx} cy={sy} r="2" fill="#22d3ee" />
                      <text 
                        x={sx} 
                        y={sy - 12} 
                        textAnchor="middle" 
                        className="fill-white font-mono text-[8px] font-black bg-slate-950/90 tracking-tighter"
                      >
                        P{idx + 1}({pt.x}s, {pt.y}{varUnit})
                      </text>
                    </g>
                  );
                })}

                {/* Crosshair reference lines for user selected TargetX */}
                {targetX !== null && !hasDuplicates && (
                  <g>
                    {/* Vertical guideline on targetX */}
                    <line 
                      x1={getSvgX(targetX)} 
                      y1={margin.top} 
                      x2={getSvgX(targetX)} 
                      y2={svgH - margin.bottom} 
                      stroke="#ef4444" 
                      strokeWidth="1" 
                      strokeDasharray="4 4" 
                    />
                    
                    {/* Circle indicators on the curves */}
                    {lagrangeResult !== null && !isNaN(lagrangeResult) && lagrangeResult >= plotMinY && lagrangeResult <= plotMaxY && (
                      <g>
                        <circle cx={getSvgX(targetX)} cy={getSvgY(lagrangeResult)} r="4" fill="#0ea5e9" stroke="#fff" strokeWidth="1" />
                        <text x={getSvgX(targetX) + 8} y={getSvgY(lagrangeResult) - 4} className="fill-cyan-300 font-mono text-[8px] font-bold">
                          Lagrange {lagrangeResult.toFixed(1)}
                        </text>
                      </g>
                    )}

                    {splineResult !== null && !isNaN(splineResult) && splineResult >= plotMinY && splineResult <= plotMaxY && (
                      <g>
                        <circle cx={getSvgX(targetX)} cy={getSvgY(splineResult)} r="5.5" fill="#ef4444" stroke="#fff" strokeWidth="1.5" />
                        <text x={getSvgX(targetX) + 8} y={getSvgY(splineResult) + 8} className="fill-emerald-450 font-mono text-[8px] font-black uppercase">
                          Spline {splineResult.toFixed(1)}
                        </text>
                      </g>
                    )}
                  </g>
                )}
              </svg>
            </div>
          </div>

          {/* Numerical values Comparison Results Panel */}
          <div className="bg-[#0b101f]/75 border border-slate-850 p-5 rounded-xl space-y-4">
            <span className="text-xs font-mono font-bold text-slate-350 block uppercase border-b border-slate-850 pb-2.5">
              🛰️ Posiciones Analíticas Estimadas a t = {targetX}s
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              
              {/* Lagrange card */}
              <div className="p-3 bg-slate-950/80 border border-slate-900 rounded-lg text-center space-y-1 relative">
                <span className="text-[9px] text-slate-500 font-bold block uppercase tracking-wider">Polinomio de Lagrange</span>
                <span className="text-sm font-mono font-black text-white block">
                  {lagrangeResult !== null && !isNaN(lagrangeResult) ? `${lagrangeResult.toFixed(3)} ${varUnit}` : "Inestable"}
                </span>
                <p className="text-[8.5px] text-slate-550 italic leading-snug">
                  Interpolador global de sumatoria ponderada.
                </p>
              </div>

              {/* Newton card (exactly equals Lagrange but computed recursively) */}
              <div className="p-3 bg-slate-950/80 border border-slate-900 rounded-lg text-center space-y-1 relative">
                <span className="text-[9px] text-slate-500 font-bold block uppercase tracking-wider">Polinomio de Newton</span>
                <span className="text-sm font-mono font-black text-cyan-400 block">
                  {newtonResult !== null && !isNaN(newtonResult) ? `${newtonResult.toFixed(3)} ${varUnit}` : "Inestable"}
                </span>
                <p className="text-[8.5px] text-slate-550 italic leading-snug">
                  Mismo resultado teórico vía diferencias divididas.
                </p>
              </div>

              {/* Cubic Spline card */}
              <div className="p-3 bg-emerald-950/20 border border-emerald-900/30 rounded-lg text-center space-y-1 relative">
                <div className="absolute top-1 right-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 block animate-pulse"></span>
                </div>
                <span className="text-[9px] text-emerald-400 font-bold block uppercase tracking-wider">Splines Cúbicos Nat.</span>
                <span className="text-sm font-mono font-black text-emerald-400 block">
                  {splineResult !== null && !isNaN(splineResult) ? `${splineResult.toFixed(3)} ${varUnit}` : "Estable s"}
                </span>
                <p className="text-[8.5px] text-emerald-500/80 italic leading-snug">
                  Ajuste por segmentos $C^2$ que elimina el Efecto Runge.
                </p>
              </div>

            </div>

            {/* Scientific Interpretation and Runge deduction display */}
            <div className="bg-[#030612]/90 border border-slate-900 p-4 rounded-xl flex items-start gap-3 text-xs leading-relaxed">
              <Lightbulb className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <span className="font-bold text-white uppercase block font-mono text-[10px]">Deducción de Runge & Estabilidad Física</span>
                <p className="text-slate-400 leading-snug">
                  Si carga el <strong className="text-white">Caso 2 (FANI Errático de 6 puntos)</strong>, notará que los polinomios de Lagrange y Newton de grado 5 oscilan violentamente cerca de los extremos (el llamado <strong className="text-rose-400">Fenómeno de Runge</strong>). Este fenómeno distorsiona la física real porque asume que el objeto viaja a velocidades y alturas astronómicas o negativas entre mediciones.
                </p>
                <p className="text-slate-400 leading-snug border-t border-slate-900 pt-1.5">
                  Los <strong className="text-emerald-405 font-semibold">Splines Cúbicos Naturales</strong>, en cambio, resuelven una familia de polinomios locales de 3er grado coordinados mediante continuidad de velocidad ($S'(x)$) y aceleración ($S''(x)$) en cada nodo, eliminando cualquier oscilación inestable y produciendo una aproximación suave y físicamente plausible.
                </p>
              </div>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
}

// Axis helper ticks generator
function hAxisTicks(min: number, max: number): number[] {
  const ticks = [];
  const range = max - min;
  const step = Math.ceil(range / 6) || 1;
  const start = Math.floor(min);
  for (let t = start; t <= max; t += step) {
    if (t >= 0) ticks.push(t);
  }
  return ticks;
}

function vAxisTicks(min: number, max: number): number[] {
  const ticks = [];
  const range = max - min;
  // Dynamic scaling steps
  const rawStep = range / 5;
  let step = 500;
  if (rawStep < 100) step = 50;
  else if (rawStep < 250) step = 100;
  else if (rawStep < 1000) step = 500;
  else step = 1000;

  const start = Math.floor(min / step) * step;
  for (let t = start; t <= max; t += step) {
    ticks.push(t);
  }
  return ticks;
}
