import React, { useState, useEffect } from "react";
import { 
  Play, 
  RotateCcw, 
  Calculator, 
  Settings, 
  HelpCircle, 
  TrendingDown, 
  Info, 
  AlertTriangle,
  Lightbulb,
  Radio,
  FileSpreadsheet,
  Gauge,
  LineChart,
  Shuffle
} from "lucide-react";

export default function EquationsModule() {
  // Inputs Matrix (3x3)
  const [matrixA, setMatrixA] = useState<number[][]>([
    [3.0, -0.1, -0.2],
    [0.1, 7.0, -0.3],
    [0.3, -0.2, 10.0]
  ]);
  const [vectorB, setVectorB] = useState<number[]>([7.85, -19.3, 71.4]);
  
  // Solvers Controls
  const [tolerance, setTolerance] = useState<number>(0.0001);
  const [maxIterations, setMaxIterations] = useState<number>(30);
  const [initialGuess, setInitialGuess] = useState<number[]>([0.0, 0.0, 0.0]);
  const [perturbationPercentage, setPerturbationPercentage] = useState<number>(5.0); // 5% for ill-conditioned tests
  
  // Selected Sub-method for interactive view
  const [activeTabSub, setActiveTabSub] = useState<"A" | "F">("A");

  // Escenario A Atmospheric Interference simulator
  const [activeInterferenceAntenna, setActiveInterferenceAntenna] = useState<number>(0); // 0 = Alfa, 1 = Beta, 2 = Gamma, -1 = Ninguna
  const [interferenceIntensity, setInterferenceIntensity] = useState<number>(3.5); // Additive offset
  const [rightPanelTab, setRightPanelTab] = useState<"geo" | "convergencia">("geo");

  // Solver outputs
  interface IterationLog {
    iteration: number;
    x: number[];
    errors: number[];
    maxError: number;
  }
  
  const [jacobiLogs, setJacobiLogs] = useState<IterationLog[]>([]);
  const [gsLogs, setGsLogs] = useState<IterationLog[]>([]);
  const [luSolution, setLuSolution] = useState<number[] | null>(null);
  const [diagonalDominance, setDiagonalDominance] = useState<{ isDominant: boolean; rowDominances: boolean[] }>({
    isDominant: true,
    rowDominances: [true, true, true]
  });

  // Calculate Diagonal Dominance
  const checkDiagonalDominance = (matrix: number[][]) => {
    const rowDominances = [false, false, false];
    let isDominant = true;
    for (let r = 0; r < 3; r++) {
      let sumOfRow = 0;
      for (let c = 0; c < 3; c++) {
        if (c !== r) {
          sumOfRow += Math.abs(matrix[r][c]);
        }
      }
      rowDominances[r] = Math.abs(matrix[r][r]) > sumOfRow;
      if (!rowDominances[r]) {
        isDominant = false;
      }
    }
    setDiagonalDominance({ isDominant, rowDominances });
  };

  useEffect(() => {
    checkDiagonalDominance(matrixA);
  }, [matrixA]);

  // Load Presets (Standard well-conditioned vs. High Condition/Ill-Conditioned)
  const loadPreset = (type: "standard" | "ill-conditioned") => {
    if (type === "standard") {
      setMatrixA([
        [5.0, -1.0, 1.0],
        [2.0, 4.0, 0.0],
        [1.0, 1.0, 5.0]
      ]);
      setVectorB([10.0, 12.0, -1.0]);
      setInitialGuess([0, 0, 0]);
    } else {
      // Classic Ill-Conditioned System (Escenario F)
      setMatrixA([
        [1.0, 1.0, 1.0],
        [1.0, 1.002, 1.0],
        [1.0, 1.0, 1.005]
      ]);
      setVectorB([3.0, 3.004, 3.010]);
      setInitialGuess([0, 0, 0]);
    }
  };

  // Matrix Norm L1 (Maximum column absolute sum)
  const computeMatrixNormL1 = (M: number[][]): number => {
    let maxColSum = 0;
    for (let c = 0; c < 3; c++) {
      let colSum = 0;
      for (let r = 0; r < 3; r++) {
        colSum += Math.abs(M[r][c]);
      }
      if (colSum > maxColSum) maxColSum = colSum;
    }
    return maxColSum;
  };

  // Invert 3x3 Matrix Analytically
  const invertMatrix3x3 = (M: number[][]): number[][] | null => {
    const det = M[0][0]*(M[1][1]*M[2][2] - M[1][2]*M[2][1])
              - M[0][1]*(M[1][0]*M[2][2] - M[1][2]*M[2][0])
              + M[0][2]*(M[1][0]*M[2][1] - M[1][1]*M[2][0]);
    if (Math.abs(det) < 1e-12) return null;
    const invDet = 1 / det;
    const inv = [
      [
        (M[1][1]*M[2][2] - M[1][2]*M[2][1]) * invDet,
        (M[0][2]*M[2][1] - M[0][1]*M[2][2]) * invDet,
        (M[0][1]*M[1][2] - M[0][2]*M[1][1]) * invDet
      ],
      [
        (M[1][2]*M[2][0] - M[1][0]*M[2][2]) * invDet,
        (M[0][0]*M[2][2] - M[0][2]*M[2][0]) * invDet,
        (M[0][2]*M[1][0] - M[0][0]*M[1][2]) * invDet
      ],
      [
        (M[1][0]*M[2][1] - M[1][1]*M[2][0]) * invDet,
        (M[0][1]*M[2][0] - M[0][0]*M[2][1]) * invDet,
        (M[0][0]*M[1][1] - M[0][1]*M[1][0]) * invDet
      ]
    ];
    return inv;
  };

  // 1. DIRECT LU FACTORIZATION SOLVER
  const solveLU = (A: number[][], B: number[]): number[] | null => {
    try {
      const L = [
        [1.0, 0.0, 0.0],
        [0.0, 1.0, 0.0],
        [0.0, 0.0, 1.0]
      ];
      const U = [
        [0.0, 0.0, 0.0],
        [0.0, 0.0, 0.0],
        [0.0, 0.0, 0.0]
      ];

      // Row 0
      for (let j = 0; j < 3; j++) U[0][j] = A[0][j];

      // Row 1
      if (Math.abs(U[0][0]) < 1e-12) return null;
      L[1][0] = A[1][0] / U[0][0];
      for (let j = 1; j < 3; j++) {
        U[1][j] = A[1][j] - L[1][0] * U[0][j];
      }

      // Row 2
      L[2][0] = A[2][0] / U[0][0];
      if (Math.abs(U[1][1]) < 1e-12) return null;
      L[2][1] = (A[2][1] - L[2][0] * U[0][1]) / U[1][1];
      for (let j = 2; j < 3; j++) {
        U[2][j] = A[2][j] - L[2][0] * U[0][j] - L[2][1] * U[1][j];
      }

      // Forward substitution: L * Y = B
      const Y = [0, 0, 0];
      Y[0] = B[0];
      Y[1] = B[1] - L[1][0] * Y[0];
      Y[2] = B[2] - L[2][0] * Y[0] - L[2][1] * Y[1];

      // Back substitution: U * X = Y
      const X = [0, 0, 0];
      if (Math.abs(U[2][2]) < 1e-12 || Math.abs(U[1][1]) < 1e-12 || Math.abs(U[0][0]) < 1e-12) return null;
      X[2] = Y[2] / U[2][2];
      X[1] = (Y[1] - U[1][2] * X[2]) / U[1][1];
      X[0] = (Y[0] - U[0][1] * X[1] - U[0][2] * X[2]) / U[0][0];

      return X;
    } catch {
      return null;
    }
  };

  // Convert inputs to floating values
  const updateMatrixCell = (r: number, c: number, val: string) => {
    const newVal = parseFloat(val) || 0;
    const nextArr = matrixA.map((row, rowIdx) => 
      row.map((cell, colIdx) => (rowIdx === r && colIdx === c ? newVal : cell))
    );
    setMatrixA(nextArr);
  };

  const updateVectorCell = (index: number, val: string) => {
    const newVal = parseFloat(val) || 0;
    setVectorB(prev => prev.map((item, idx) => (idx === index ? newVal : item)));
  };

  const updateInitialGuessCell = (index: number, val: string) => {
    const newVal = parseFloat(val) || 0;
    setInitialGuess(prev => prev.map((item, idx) => (idx === index ? newVal : item)));
  };

  // Execute computations
  const runCalculations = () => {
    // 1. Jacobi iteration solver
    const jacIters: IterationLog[] = [];
    let xCurrJacobi = [...initialGuess];
    
    for (let k = 1; k <= maxIterations; k++) {
      const xNext = [0.0, 0.0, 0.0];
      const errors = [0.0, 0.0, 0.0];
      
      for (let r = 0; r < 3; r++) {
        let sumNonDiags = 0.0;
        for (let c = 0; c < 3; c++) {
          if (c !== r) {
            sumNonDiags += matrixA[r][c] * xCurrJacobi[c];
          }
        }
        if (Math.abs(matrixA[r][r]) < 1e-12) {
          xNext[r] = 0; // Guard división por cero
        } else {
          xNext[r] = (vectorB[r] - sumNonDiags) / matrixA[r][r];
        }
        errors[r] = Math.abs(xNext[r] - xCurrJacobi[r]);
      }
      
      const maxErr = Math.max(...errors);
      jacIters.push({ iteration: k, x: [...xNext], errors, maxError: maxErr });
      
      if (maxErr < tolerance) {
        break;
      }
      xCurrJacobi = [...xNext];
    }
    setJacobiLogs(jacIters);

    // 2. Gauss Seidel iteration solver
    const gsIters: IterationLog[] = [];
    let xCurrGS = [...initialGuess];
    
    for (let k = 1; k <= maxIterations; k++) {
      const xNext = [...xCurrGS];
      const errors = [0.0, 0.0, 0.0];
      
      for (let r = 0; r < 3; r++) {
        let sumNonDiags = 0.0;
        for (let c = 0; c < 3; c++) {
          if (c !== r) {
            sumNonDiags += matrixA[r][c] * xNext[c];
          }
        }
        if (Math.abs(matrixA[r][r]) < 1e-12) {
          xNext[r] = 0;
        } else {
          xNext[r] = (vectorB[r] - sumNonDiags) / matrixA[r][r];
        }
        errors[r] = Math.abs(xNext[r] - xCurrGS[r]);
      }
      
      const maxErr = Math.max(...errors);
      gsIters.push({ iteration: k, x: [...xNext], errors, maxError: maxErr });
      
      if (maxErr < tolerance) {
        break;
      }
      xCurrGS = [...xNext];
    }
    setGsLogs(gsIters);

    // 3. LU Solved
    const solLU = solveLU(matrixA, vectorB);
    setLuSolution(solLU);
  };

  useEffect(() => {
    runCalculations();
  }, [matrixA, vectorB, tolerance, maxIterations, initialGuess]);

  // Derived Values for Scenario F (Ill conditioned)
  const normA = computeMatrixNormL1(matrixA);
  const invA = invertMatrix3x3(matrixA);
  const normInvA = invA ? computeMatrixNormL1(invA) : 0;
  const conditionNumber = normA * normInvA;

  // Perturbed analysis computation
  const deltaFactor = perturbationPercentage / 100;
  // Perturbing vector B slightly by adding deltaFactor
  const perturbedVectorB = vectorB.map(b => b * (1 + deltaFactor));
  const normalSolution = luSolution || [1, 1, 1];
  const perturbedSolution = solveLU(matrixA, perturbedVectorB) || [1, 1, 1];

  // Norm Calculations for error bounded checking
  const normX = Math.max(...normalSolution.map(Math.abs)) || 1;
  const deltaX = normalSolution.map((val, idx) => Math.abs(perturbedSolution[idx] - val));
  const normDeltaX = Math.max(...deltaX);
  const relativeX = normDeltaX / normX;

  const normB = Math.max(...vectorB.map(Math.abs)) || 1;
  const deltaB = vectorB.map((val, idx) => Math.abs(perturbedVectorB[idx] - val));
  const normDeltaB = Math.max(...deltaB);
  const relativeB = normDeltaB / normB;

  // Derived Values for Scenario A (Atmospheric Interference Simulator)
  const perturbedVectorB_A = vectorB.map((bVal, idx) => {
    if (activeInterferenceAntenna === idx) {
      return bVal + interferenceIntensity;
    }
    return bVal;
  });

  const trueSolution_A = luSolution || [0.0, 0.0, 0.0];
  const perturbedSolution_A = solveLU(matrixA, perturbedVectorB_A) || [...trueSolution_A];

  const driftX_A = trueSolution_A.map((val, idx) => perturbedSolution_A[idx] - val);
  const driftDistance_A = Math.sqrt(driftX_A.reduce((sum, d) => sum + d * d, 0));

  // Norm tracking for Scenario A sensitivity bounds checks
  const normTrueX_A = Math.max(...trueSolution_A.map(Math.abs)) || 1;
  const normDeltaX_A = Math.max(...driftX_A.map(Math.abs));
  const relativeX_A = normDeltaX_A / normTrueX_A;

  const normTrueB_A = Math.max(...vectorB.map(Math.abs)) || 1;
  const deltaB_A = vectorB.map((val, idx) => Math.abs(perturbedVectorB_A[idx] - val));
  const normDeltaB_A = Math.max(...deltaB_A);
  const relativeB_A = normDeltaB_A / normTrueB_A;

  // Isometric projection coordinates calculation for Radar Map inside Scenario A
  const maxCoord_A = Math.max(
    ...trueSolution_A.map(Math.abs),
    ...perturbedSolution_A.map(Math.abs),
    10 // minimum size limit to prevent division by zero or infinite zoom
  );

  const radarScale = 45 / maxCoord_A; // auto-scale to keep visualization tight

  // 3D coordinates for Radars
  const radarAlfa3D = { x: -maxCoord_A * 0.7, y: -maxCoord_A * 0.7, z: 0 };
  const radarBeta3D = { x: maxCoord_A * 0.7, y: -maxCoord_A * 0.5, z: 0 };
  const radarGamma3D = { x: -maxCoord_A * 0.2, y: maxCoord_A * 0.8, z: 0 };

  // Projection helper
  const project3D = (x: number, y: number, z: number) => {
    const centerX = 160;
    const centerY = 110;
    // Isometric view transforms
    const px = centerX + (x - y) * radarScale * 1.6;
    const py = centerY + (x + y) * radarScale * 0.8 - z * radarScale * 1.3;
    return { x: px, y: py };
  };

  const pAlfa = project3D(radarAlfa3D.x, radarAlfa3D.y, radarAlfa3D.z);
  const pBeta = project3D(radarBeta3D.x, radarBeta3D.y, radarBeta3D.z);
  const pGamma = project3D(radarGamma3D.x, radarGamma3D.y, radarGamma3D.z);

  const pTarget = project3D(trueSolution_A[0], trueSolution_A[1], trueSolution_A[2]);
  const pPerturbedTarget = project3D(perturbedSolution_A[0], perturbedSolution_A[1], perturbedSolution_A[2]);

  return (
    <div className="space-y-6 animate-fadeIn" id="equations-workspace">
      
      {/* Scenario Sub-selectors */}
      <div className="flex border-b border-slate-800 gap-2 pb-px" id="scenarios-axf-subtabs">
        <button
          onClick={() => setActiveTabSub("A")}
          className={`px-4 py-2.5 text-xs font-mono font-black border-t-2 uppercase ${
            activeTabSub === "A"
              ? "border-cyan-400 text-cyan-400 bg-cyan-950/20"
              : "border-transparent text-slate-450 hover:text-slate-200"
          }`}
        >
          🛰️ Escenario A • Triangulación de Radar
        </button>
        <button
          onClick={() => setActiveTabSub("F")}
          className={`px-4 py-2.5 text-xs font-mono font-black border-t-2 uppercase flex items-center gap-1.5 ${
            activeTabSub === "F"
              ? "border-rose-450 text-rose-450 bg-rose-950/20"
              : "border-transparent text-slate-450 hover:text-slate-200"
          }`}
        >
          ⚠️ Escenario F • Sistemas Mal Condicionados
        </button>
      </div>

      {activeTabSub === "A" ? (
        // ESCENARIO A CONTENT
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="esc-a-grids">
          
          {/* Inputs matrix left */}
          <div className="lg:col-span-5 space-y-4">
            
            <div className="bg-slate-900/60 border border-slate-800 p-5 rounded-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="text-xs font-mono font-bold text-cyan-400 uppercase flex items-center gap-1.5">
                  <Settings className="w-4 h-4 text-cyan-500 animate-spin" style={{ animationDuration: "12s" }} />
                  Matriz de Intersección Radar [A]
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => loadPreset("standard")}
                    className="px-2 py-0.5 text-[9px] bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded hover:bg-cyan-500/20 cursor-pointer font-bold"
                  >
                    Estándar
                  </button>
                  <button
                    onClick={() => loadPreset("ill-conditioned")}
                    className="px-2 py-0.5 text-[9px] bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded hover:bg-rose-500/20 cursor-pointer font-bold"
                  >
                    Nave Anómala (Ill)
                  </button>
                </div>
              </div>

              {/* Grid 3x3 */}
              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  {matrixA.map((row, rIdx) => 
                    row.map((cell, cIdx) => (
                      <div key={`cell-${rIdx}-${cIdx}`} className="bg-slate-950 p-2 border border-slate-850 rounded-xl relative">
                        <span className="absolute top-1 left-2 text-[8px] font-mono text-slate-600">A[{rIdx},{cIdx}]</span>
                        <input
                          type="number"
                          step="0.1"
                          value={cell}
                          onChange={(e) => updateMatrixCell(rIdx, cIdx, e.target.value)}
                          className="w-full text-center font-mono font-extrabold text-white bg-transparent outline-none pt-2 text-xs"
                        />
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Vector B demands */}
              <div className="space-y-2 pt-2 border-t border-slate-800/50">
                <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-slate-500 block">
                  Vector de Desplazamientos Radiales [B] (Ecos s)
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {vectorB.map((item, idx) => (
                    <div key={`vector-${idx}`} className="bg-slate-950 p-2 border border-slate-850 rounded-xl relative text-xs">
                      <span className="absolute top-1 left-2 text-[8px] font-mono text-slate-600">b[{idx}]</span>
                      <input
                        type="number"
                        step="0.1"
                        value={item}
                        onChange={(e) => updateVectorCell(idx, e.target.value)}
                        className="w-full text-center font-mono font-extrabold text-cyan-400 bg-transparent outline-none pt-2 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Iterative Controls Details */}
            <div className="bg-slate-900/60 border border-slate-800 p-5 rounded-2xl space-y-4">
              <span className="text-xs font-mono font-bold text-slate-400 block uppercase border-b border-slate-800 pb-2">
                📡 Parámetros de Convergencia Iterativa
              </span>
              
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-slate-500 block mb-1">Epsilon (Tolerancia)</label>
                  <select
                    value={tolerance}
                    onChange={(e) => setTolerance(parseFloat(e.target.value))}
                    className="w-full p-2 bg-slate-950 border border-slate-850 text-slate-350 rounded-xl font-mono focus:outline-none"
                  >
                    <option value={0.01}>1e-2</option>
                    <option value={0.001}>1e-3</option>
                    <option value={0.0001}>1e-4</option>
                    <option value={1e-6}>1e-6</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Iteraciones Máx.</label>
                  <input
                    type="number"
                    value={maxIterations}
                    onChange={(e) => setMaxIterations(parseInt(e.target.value) || 20)}
                    className="w-full p-2 bg-slate-950 border border-slate-850 text-slate-350 rounded-xl font-mono focus:outline-none text-center"
                    min="5"
                    max="100"
                  />
                </div>
              </div>

              {/* Initial Guess */}
              <div className="space-y-1.5 pt-1.5">
                <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-slate-500 block">
                  Aproximación Vectorial Inicial [X⁰]
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {initialGuess.map((item, idx) => (
                    <div key={`guess-${idx}`} className="bg-slate-950 p-2 border border-slate-850 rounded-xl text-center text-xs">
                      <span className="text-[8px] font-mono text-slate-650 block">x⁰[{idx}]</span>
                      <input
                        type="number"
                        value={item}
                        onChange={(e) => updateInitialGuessCell(idx, e.target.value)}
                        className="w-full text-center font-mono font-extrabold text-slate-400 bg-transparent outline-none focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Diagonal Dominance Alert */}
              <div className={`p-3 rounded-xl border flex items-start gap-2.5 text-[11px] ${
                diagonalDominance.isDominant 
                  ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400"
                  : "bg-amber-500/5 border-amber-500/20 text-amber-400"
              }`}>
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <div className="font-bold uppercase tracking-wide">
                    {diagonalDominance.isDominant ? "Matriz Diagonalmente Dominante" : "No Dominante Diagonalmente"}
                  </div>
                  <p className="leading-snug text-slate-400">
                    {diagonalDominance.isDominant 
                      ? "Se garantiza analíticamente la convergencia absoluta de los métodos matemáticos Jacobi y Gauss-Seidel."
                      : "La convergencia no está garantizada teóricamente, aunque los algoritmos podrían converger dependiendo de la semilla inicial."}
                  </p>
                </div>
              </div>
            </div>

          </div>

          {/* Results dashboard right */}
          <div className="lg:col-span-12 xl:col-span-7 space-y-4">
            
            {/* Solutions Compare widget */}
            <div className="bg-[#0b0f19] border border-slate-800 p-5 rounded-2xl space-y-4" id="solutions-comparison">
              <span className="text-xs font-mono font-bold text-slate-400 uppercase tracking-widest block border-b border-slate-850 pb-2">
                📈 Triangulación Aeroespacial Resultante (Jacobi vs GS vs LU)
              </span>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Jacobi Card */}
                <div className="p-3 bg-slate-950 border border-slate-850 rounded-xl space-y-2">
                  <div className="flex justify-between items-center border-b border-slate-900 pb-1.5">
                    <span className="text-[10px] text-slate-404 font-bold uppercase">Iterativo Jacobi</span>
                    <span className="text-[9px] bg-cyan-500/10 text-cyan-400 px-1.5 rounded font-mono">
                      {jacobiLogs.length} iters
                    </span>
                  </div>
                  {jacobiLogs.length > 0 ? (
                    <div className="space-y-1 text-xs">
                      {jacobiLogs[jacobiLogs.length - 1].x.map((xVal, idx) => (
                        <div key={idx} className="flex justify-between font-mono">
                          <span className="text-slate-500">Coord X[{idx}]</span>
                          <span className="text-white font-bold">{xVal.toFixed(4)}</span>
                        </div>
                      ))}
                      <div className="text-[9px] text-cyan-400 font-mono text-right pt-1.5 border-t border-slate-900">
                        Error: {jacobiLogs[jacobiLogs.length - 1].maxError.toExponential(3)}
                      </div>
                    </div>
                  ) : <span className="text-xs text-slate-650">Sin resultado</span>}
                </div>

                {/* Gauss-Seidel Card */}
                <div className="p-3 bg-slate-950 border border-slate-850 rounded-xl space-y-2">
                  <div className="flex justify-between items-center border-b border-slate-900 pb-1.5">
                    <span className="text-[10px] text-slate-405 font-bold uppercase">Gauss-Seidel</span>
                    <span className="text-[9px] bg-emerald-500/10 text-emerald-400 px-1.5 rounded font-mono">
                      {gsLogs.length} iters
                    </span>
                  </div>
                  {gsLogs.length > 0 ? (
                    <div className="space-y-1 text-xs">
                      {gsLogs[gsLogs.length - 1].x.map((xVal, idx) => (
                        <div key={idx} className="flex justify-between font-mono">
                          <span className="text-slate-500">Coord X[{idx}]</span>
                          <span className="text-emerald-400 font-bold">{xVal.toFixed(4)}</span>
                        </div>
                      ))}
                      <div className="text-[9px] text-emerald-400 font-mono text-right pt-1.5 border-t border-slate-900">
                        Error: {gsLogs[gsLogs.length - 1].maxError.toExponential(3)}
                      </div>
                    </div>
                  ) : <span className="text-xs text-slate-650">Sin resultado</span>}
                </div>

                {/* LU Direct Card */}
                <div className="p-3 bg-slate-950 border border-slate-850 rounded-xl space-y-2">
                  <div className="flex justify-between items-center border-b border-slate-900 pb-1.5">
                    <span className="text-[10px] text-amber-400 font-bold uppercase">Factorización LU</span>
                    <span className="text-[9px] bg-amber-500/10 text-amber-400 px-1.5 rounded font-mono">
                      1 paso (Exacto)
                    </span>
                  </div>
                  {luSolution ? (
                    <div className="space-y-1 text-xs">
                      {luSolution.map((xVal, idx) => (
                        <div key={idx} className="flex justify-between font-mono">
                          <span className="text-slate-500">Coord X[{idx}]</span>
                          <span className="text-amber-400 font-bold">{xVal.toFixed(4)}</span>
                        </div>
                      ))}
                      <div className="text-[9px] text-slate-500 font-mono text-right pt-1.5 border-t border-slate-900">
                        Método Directo Analítico
                      </div>
                    </div>
                  ) : <span className="text-xs text-red-400">Divergente</span>}
                </div>
              </div>
            </div>

            {/* Segment Tab Controls for Radar Map vs Convergence Chart */}
            <div className="flex bg-[#0a0e1a] border border-slate-800 p-1 rounded-xl" id="radar-sub-tabs">
              <button
                onClick={() => setRightPanelTab("geo")}
                className={`flex-1 py-1.5 text-center text-[10.5px] font-mono font-bold uppercase transition rounded-lg cursor-pointer ${
                  rightPanelTab === "geo"
                    ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                🛰️ Geolocalización 3D & Sensibilidad
              </button>
              <button
                onClick={() => setRightPanelTab("convergencia")}
                className={`flex-1 py-1.5 text-center text-[10.5px] font-mono font-bold uppercase transition rounded-lg cursor-pointer ${
                  rightPanelTab === "convergencia"
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                📉 Velocidad de Convergencia Numérica
              </button>
            </div>

            {rightPanelTab === "geo" ? (
              /* TAB 1: GEOLOCALIZACION & INTERFERENCIA */
              <div className="space-y-4" id="right-geo-panel">
                
                {/* Isometric SVG Radar Map */}
                <div className="bg-slate-900/60 border border-slate-800 p-5 rounded-2xl space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider block">
                      🛰️ Mapa Espacial de Geolocalización de Radares y Objetivo (Vista Isométrica)
                    </span>
                    <span className="text-[9px] bg-slate-950 font-mono text-slate-400 px-2 py-0.5 rounded border border-slate-850">
                      Escala dinámica: {maxCoord_A.toFixed(1)} km
                    </span>
                  </div>

                  <div className="bg-[#02050f] rounded-xl border border-slate-950 relative overflow-hidden flex items-center justify-center p-2" style={{ height: "260px" }}>
                    <svg viewBox="0 0 320 220" className="w-full h-full overflow-visible">
                      {/* Concentrate circles representing radar coverage ranges on the ground */}
                      <ellipse cx={160} cy={130} rx={maxCoord_A * radarScale * 1.6} ry={maxCoord_A * radarScale * 0.8} fill="none" stroke="#101b33" strokeWidth="1" strokeDasharray="4 4" />
                      <ellipse cx={160} cy={130} rx={maxCoord_A * 0.5 * radarScale * 1.6} ry={maxCoord_A * 0.5 * radarScale * 0.8} fill="none" stroke="#131e3b" strokeWidth="1" strokeDasharray="3 3" />
                      
                      {/* Grid center axis */}
                      <line x1={160} y1={130} x2={project3D(maxCoord_A, 0, 0).x} y2={project3D(maxCoord_A, 0, 0).y} stroke="#1e293b" strokeWidth="1" strokeDasharray="2 2" />
                      <line x1={160} y1={130} x2={project3D(0, maxCoord_A, 0).x} y2={project3D(0, maxCoord_A, 0).y} stroke="#1e293b" strokeWidth="1" strokeDasharray="2 2" />
                      <line x1={160} y1={130} x2={project3D(0, 0, maxCoord_A).x} y2={project3D(0, 0, maxCoord_A).y} stroke="#1e293b" strokeWidth="1" strokeDasharray="2 2" />

                      {/* Origin label */}
                      <text x={160} y={142} fill="#64748b" fontSize="8" fontFamily="monospace" textAnchor="middle">Origen [0,0,0]</text>

                      {/* Links from Radars to Target */}
                      {luSolution && (
                        <>
                          <line x1={pAlfa.x} y1={pAlfa.y} x2={pTarget.x} y2={pTarget.y} stroke="#22d3ee" strokeWidth="1" strokeOpacity="0.45" />
                          <line x1={pBeta.x} y1={pBeta.y} x2={pTarget.x} y2={pTarget.y} stroke="#22d3ee" strokeWidth="1" strokeOpacity="0.45" />
                          <line x1={pGamma.x} y1={pGamma.y} x2={pTarget.x} y2={pTarget.y} stroke="#22d3ee" strokeWidth="1" strokeOpacity="0.45" />
                        </>
                      )}

                      {/* Target ground line (Visual orthographic projection to ground) */}
                      {luSolution && (
                        <line
                          x1={pTarget.x} y1={pTarget.y}
                          x2={project3D(trueSolution_A[0], trueSolution_A[1], 0).x}
                          y2={project3D(trueSolution_A[0], trueSolution_A[1], 0).y}
                          stroke="#22d3ee" strokeWidth="1" strokeDasharray="3 3" strokeOpacity="0.75"
                        />
                      )}

                      {/* Perturbed Target ground line and connection drift line */}
                      {activeInterferenceAntenna !== -1 && (
                        <>
                          <line
                            x1={pPerturbedTarget.x} y1={pPerturbedTarget.y}
                            x2={project3D(perturbedSolution_A[0], perturbedSolution_A[1], 0).x}
                            y2={project3D(perturbedSolution_A[0], perturbedSolution_A[1], 0).y}
                            stroke="#f43f5e" strokeWidth="1" strokeDasharray="3 3" strokeOpacity="0.65"
                          />
                          {/* Drift line directly connecting Target and Perturbed Target */}
                          <line x1={pTarget.x} y1={pTarget.y} x2={pPerturbedTarget.x} y2={pPerturbedTarget.y} stroke="#f43f5e" strokeWidth="1.5" strokeDasharray="2 2" />
                        </>
                      )}

                      {/* Radars Emitters and labels */}
                      {/* Radar Alfa (0) */}
                      <g>
                        <circle cx={pAlfa.x} cy={pAlfa.y} r="6" fill="#1e293b" stroke="#0ea5e9" strokeWidth="1.5" />
                        <line x1={pAlfa.x} y1={pAlfa.y} x2={pAlfa.x} y2={pAlfa.y - 12} stroke="#38bdf8" strokeWidth="1.5" />
                        <circle cx={pAlfa.x} cy={pAlfa.y - 12} r={activeInterferenceAntenna === 0 ? "5" : "3"} fill={activeInterferenceAntenna === 0 ? "#f43f5e" : "#0ea5e9"} className={activeInterferenceAntenna === 0 ? "animate-pulse" : ""} />
                        {activeInterferenceAntenna === 0 && (
                          <circle cx={pAlfa.x} cy={pAlfa.y - 12} r="10" fill="none" stroke="#f43f5e" strokeWidth="1" className="animate-ping" style={{ transformOrigin: `${pAlfa.x}px ${pAlfa.y - 12}px` }} />
                        )}
                        <text x={pAlfa.x} y={pAlfa.y + 11} fill="#e2e8f0" fontSize="7" fontFamily="monospace" textAnchor="middle" fontWeight="bold">α-Alfa</text>
                      </g>

                      {/* Radar Beta (1) */}
                      <g>
                        <circle cx={pBeta.x} cy={pBeta.y} r="6" fill="#1e293b" stroke="#0ea5e9" strokeWidth="1.5" />
                        <line x1={pBeta.x} y1={pBeta.y} x2={pBeta.x} y2={pBeta.y - 12} stroke="#38bdf8" strokeWidth="1.5" />
                        <circle cx={pBeta.x} cy={pBeta.y - 12} r={activeInterferenceAntenna === 1 ? "5" : "3"} fill={activeInterferenceAntenna === 1 ? "#f43f5e" : "#0ea5e9"} className={activeInterferenceAntenna === 1 ? "animate-pulse" : ""} />
                        {activeInterferenceAntenna === 1 && (
                          <circle cx={pBeta.x} cy={pBeta.y - 12} r="10" fill="none" stroke="#f43f5e" strokeWidth="1" className="animate-ping" style={{ transformOrigin: `${pBeta.x}px ${pBeta.y - 12}px` }} />
                        )}
                        <text x={pBeta.x} y={pBeta.y + 11} fill="#e2e8f0" fontSize="7" fontFamily="monospace" textAnchor="middle" fontWeight="bold">β-Beta</text>
                      </g>

                      {/* Radar Gamma (2) */}
                      <g>
                        <circle cx={pGamma.x} cy={pGamma.y} r="6" fill="#1e293b" stroke="#0ea5e9" strokeWidth="1.5" />
                        <line x1={pGamma.x} y1={pGamma.y} x2={pGamma.x} y2={pGamma.y - 12} stroke="#38bdf8" strokeWidth="1.5" />
                        <circle cx={pGamma.x} cy={pGamma.y - 12} r={activeInterferenceAntenna === 2 ? "5" : "3"} fill={activeInterferenceAntenna === 2 ? "#f43f5e" : "#0ea5e9"} className={activeInterferenceAntenna === 2 ? "animate-pulse" : ""} />
                        {activeInterferenceAntenna === 2 && (
                          <circle cx={pGamma.x} cy={pGamma.y - 12} r="10" fill="none" stroke="#f43f5e" strokeWidth="1" className="animate-ping" style={{ transformOrigin: `${pGamma.x}px ${pGamma.y - 12}px` }} />
                        )}
                        <text x={pGamma.x} y={pGamma.y + 11} fill="#e2e8f0" fontSize="7" fontFamily="monospace" textAnchor="middle" fontWeight="bold">γ-Gamma</text>
                      </g>

                      {/* Target representation */}
                      {luSolution && (
                        <g>
                          {/* Real target (Cyan glowing node) */}
                          <polygon points={`${pTarget.x},${pTarget.y - 6} ${pTarget.x - 5},${pTarget.y + 3} ${pTarget.x + 5},${pTarget.y + 3}`} fill="#22d3ee" stroke="#e2e8f0" strokeWidth="0.5" />
                          <circle cx={pTarget.x} cy={pTarget.y} r="7" fill="none" stroke="#22d3ee" strokeWidth="1" className="animate-pulse" />
                          <text x={pTarget.x} y={pTarget.y - 9} fill="#22d3ee" fontSize="8" fontFamily="monospace" textAnchor="middle" fontWeight="black" stroke="#020617" strokeWidth="1.5" paintOrder="stroke">Objeto Real (LU)</text>
                        </g>
                      )}

                      {/* Perturbed Target representation */}
                      {luSolution && activeInterferenceAntenna !== -1 && (
                        <g>
                          <circle cx={pPerturbedTarget.x} cy={pPerturbedTarget.y} r="4" fill="#f43f5e" stroke="#ffffff" strokeWidth="0.5" />
                          <circle cx={pPerturbedTarget.x} cy={pPerturbedTarget.y} r="10" fill="none" stroke="#f43f5e" strokeWidth="1" className="animate-ping" style={{ transformOrigin: `${pPerturbedTarget.x}px ${pPerturbedTarget.y}px` }} />
                          <line x1={pPerturbedTarget.x - 7} y1={pPerturbedTarget.y} x2={pPerturbedTarget.x + 7} y2={pPerturbedTarget.y} stroke="#f43f5e" strokeWidth="1" />
                          <line x1={pPerturbedTarget.x} y1={pPerturbedTarget.y - 7} x2={pPerturbedTarget.x} y2={pPerturbedTarget.y + 7} stroke="#f43f5e" strokeWidth="1" />
                          <text x={pPerturbedTarget.x} y={pPerturbedTarget.y + 15} fill="#f43f5e" fontSize="7.5" fontFamily="monospace" textAnchor="middle" fontWeight="black" stroke="#020617" strokeWidth="1.5" paintOrder="stroke">Trayect. Distorsionada</text>
                        </g>
                      )}
                    </svg>

                    {/* Left overlay legends */}
                    <div className="absolute bottom-2.5 left-2.5 flex flex-col gap-1 text-[8.5px] font-mono text-slate-400 bg-slate-950/80 p-2 rounded-lg border border-slate-900 leading-tight">
                      <div className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 bg-cyan-400 rounded-sm"></span> Obj. Real: ({trueSolution_A[0].toFixed(1)}, {trueSolution_A[1].toFixed(1)}, {trueSolution_A[2].toFixed(1)})
                      </div>
                      {activeInterferenceAntenna !== -1 && (
                        <div className="flex items-center gap-1.5 text-rose-400">
                          <span className="w-1.5 h-1.5 bg-rose-500 rounded-sm"></span> Obj. Distor: ({perturbedSolution_A[0].toFixed(1)}, {perturbedSolution_A[1].toFixed(1)}, {perturbedSolution_A[2].toFixed(1)})
                        </div>
                      )}
                      <div className="flex items-center gap-1.5 text-slate-500">
                        <span className="w-3 border-t border-slate-750 border-dashed inline-block"></span> Proyección vertical
                      </div>
                    </div>
                  </div>
                </div>

                {/* Atmospheric Interference Simulator Panel */}
                <div className="bg-[#0e1220]/75 border border-slate-800 p-5 rounded-2xl space-y-4">
                  <div className="flex items-center gap-1.5 border-b border-slate-800/80 pb-2">
                    <Radio className="w-4 h-4 text-rose-450 animate-pulse" />
                    <span className="text-xs font-mono font-bold text-slate-350 uppercase">
                      Simulación Interactiva de Interferencia Atmosférica
                    </span>
                  </div>

                  <div className="space-y-3.5">
                    {/* Selector of which radar suffers interference */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-mono font-bold text-slate-500 block">Antena Transmisora Afectada</label>
                      <div className="grid grid-cols-4 gap-1.5 text-[10px] font-mono font-bold">
                        <button
                          onClick={() => setActiveInterferenceAntenna(-1)}
                          className={`p-2 rounded-xl border text-center transition cursor-pointer ${
                            activeInterferenceAntenna === -1
                              ? "bg-slate-850 border-slate-700 text-white"
                              : "bg-slate-950 border-slate-900 text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          Ninguna (Limpia)
                        </button>
                        <button
                          onClick={() => setActiveInterferenceAntenna(0)}
                          className={`p-2 rounded-xl border text-center transition cursor-pointer ${
                            activeInterferenceAntenna === 0
                              ? "bg-rose-950/40 border-rose-800/60 text-rose-400"
                              : "bg-slate-950 border-slate-900 text-slate-400 hover:text-white"
                          }`}
                        >
                          Antena Alfa
                        </button>
                        <button
                          onClick={() => setActiveInterferenceAntenna(1)}
                          className={`p-2 rounded-xl border text-center transition cursor-pointer ${
                            activeInterferenceAntenna === 1
                              ? "bg-rose-950/40 border-rose-800/60 text-rose-400"
                              : "bg-slate-950 border-slate-900 text-slate-400 hover:text-white"
                          }`}
                        >
                          Antena Beta
                        </button>
                        <button
                          onClick={() => setActiveInterferenceAntenna(2)}
                          className={`p-2 rounded-xl border text-center transition cursor-pointer ${
                            activeInterferenceAntenna === 2
                              ? "bg-rose-950/40 border-rose-800/60 text-rose-400"
                              : "bg-slate-950 border-slate-900 text-slate-400 hover:text-white"
                          }`}
                        >
                          Antena Gamma
                        </button>
                      </div>
                    </div>

                    {/* Interference quantity slider (Intensity delta) */}
                    {activeInterferenceAntenna !== -1 && (
                      <div className="space-y-2 pt-1 border-t border-slate-900">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-400 font-mono text-[10px] uppercase">
                            Intensidad del Ruido Atmosférico ($\Delta b$)
                          </span>
                          <span className="text-rose-400 font-bold font-mono">
                            {interferenceIntensity > 0 ? `+${interferenceIntensity.toFixed(1)}` : interferenceIntensity.toFixed(1)} km (LQF)
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-15"
                          max="15"
                          step="0.5"
                          value={interferenceIntensity}
                          onChange={(e) => setInterferenceIntensity(parseFloat(e.target.value))}
                          className="w-full accent-rose-500 cursor-pointer bg-slate-850 h-1.5 rounded-lg appearance-none"
                        />
                        <div className="flex justify-between text-[9px] font-mono text-slate-650">
                          <span>Atenuación estática (-15.0)</span>
                          <span>Efecto neutro (0.0)</span>
                          <span>Amplificación estática (+15.0)</span>
                        </div>
                      </div>
                    )}

                    {/* Result comparative summary */}
                    <div className="bg-[#02050e] p-4 rounded-xl border border-slate-950 text-xs font-mono leading-relaxed space-y-2">
                      <div className="text-slate-400 uppercase text-[10px] font-bold tracking-wide border-b border-slate-900 pb-1.5 flex justify-between items-center">
                        <span>Análisis Absoluto de Desviación</span>
                        <span className="font-sans px-2 py-0.5 rounded text-[9px] font-bold bg-slate-900 text-cyan-400 border border-slate-850">
                          Estabilidad L₁
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-2 text-[11px] pb-1">
                        <div>
                          <span className="text-slate-500 block">Posición Geográfica Teórica:</span>
                          <span className="text-white font-extrabold flex items-center gap-1">
                            ({trueSolution_A[0].toFixed(3)}, {trueSolution_A[1].toFixed(3)}, {trueSolution_A[2].toFixed(3)})
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Posición Con Interferencia:</span>
                          <span className={`font-extrabold ${activeInterferenceAntenna === -1 ? "text-slate-300" : "text-rose-400"}`}>
                            ({perturbedSolution_A[0].toFixed(3)}, {perturbedSolution_A[1].toFixed(3)}, {perturbedSolution_A[2].toFixed(3)})
                          </span>
                        </div>
                      </div>

                      <div className="border-t border-slate-900/60 pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                        <span className="text-slate-500">Separación Espacial Absoluta ($||\Delta P||$):</span>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-black ${
                            activeInterferenceAntenna === -1 
                              ? "bg-slate-900 text-slate-400"
                              : driftDistance_A > 15 
                                ? "bg-rose-500/10 text-rose-400 border border-rose-500/20 animate-pulse" 
                                : "bg-amber-500/10 text-amber-450 border border-amber-500/20"
                          }`}>
                            {driftDistance_A.toFixed(4)} km
                          </span>
                        </div>
                      </div>

                      {/* Scientific explanation bound */}
                      {activeInterferenceAntenna !== -1 && (
                        <div className="pt-2 border-t border-slate-900/60 text-[10px] text-slate-400 leading-relaxed space-y-1.5 font-sans">
                          <p>
                            <strong>Deducción de Sensibilidad:</strong> La matriz del radar tiene un número de condición de <strong>{conditionNumber.toFixed(2)}</strong>. 
                            Una perturbación de <strong>{relativeB_A.toExponential(3)}</strong> unidades de señal ($||\Delta b||/||b||$) produjo una desviación relativa de coordenadas de <strong>{relativeX_A.toExponential(3)}</strong> ($||\Delta x||/||x||$).
                          </p>
                          <div className={`p-2 rounded-lg border text-[9.5px] leading-snug font-mono ${
                            conditionNumber > 100 
                              ? "bg-rose-500/5 border-rose-500/20 text-rose-400" 
                              : "bg-emerald-500/5 border-emerald-500/20 text-emerald-400"
                          }`}>
                            Límite Teórico: {relativeX_A.toExponential(3)} ≤ {(conditionNumber * relativeB_A).toExponential(3)} ({conditionNumber > 100 ? "⚠️ ALERTA: Mal condicionamiento geométrico severo." : "🟢 ESTABLE: El desfase físico está acotado adecuadamente."})
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

              </div>
            ) : (
              /* TAB 2: CONVERGENCIA NUMERICA (CHART + SCIENTIFIC LIGHTBULB) */
              <div className="space-y-4" id="right-convergencia-panel">
                {/* Convergence Chart SVG */}
                <div className="bg-slate-900/40 border border-slate-800 p-5 rounded-2xl space-y-3">
                  <span className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider block">
                    📉 Gráfico De Convergencia de Error Logarítmico (Velocidad Comparada)
                  </span>

                  <div className="bg-[#02050f] p-4 rounded-xl border border-slate-950 relative h-40 flex items-end">
                    {/* SVG plotted curves of errors */}
                    <svg viewBox="0 0 400 120" className="w-full h-full overflow-visible">
                      {/* Grid lines */}
                      {[0.25, 0.5, 0.75, 1.0].map((ratio, idx) => (
                        <line
                          key={idx}
                          x1="0"
                          y1={120 * ratio}
                          x2="400"
                          y2={120 * ratio}
                          stroke="#1e293b"
                          strokeWidth="0.5"
                          strokeDasharray="2 2"
                        />
                      ))}
                      
                      {/* Jacobi path (Red/Cyan) */}
                      {jacobiLogs.length > 1 && (
                        <path
                          d={jacobiLogs.map((log, index) => {
                            const px = (index / (maxIterations - 1)) * 400;
                            const errorExponent = Math.log10(log.maxError || 1e-15);
                            // map exponent from [-15, 2] to [0, 120]
                            const py = 120 - ((errorExponent + 15) / 17) * 120;
                            return `${index === 0 ? "M" : "L"} ${px} ${Math.max(0, Math.min(120, py))}`;
                          }).join(" ")}
                          fill="none"
                          stroke="#22d3ee"
                          strokeWidth="1.8"
                        />
                      )}

                      {/* Gauss-Seidel path (Green) */}
                      {gsLogs.length > 1 && (
                        <path
                          d={gsLogs.map((log, index) => {
                            const px = (index / (maxIterations - 1)) * 400;
                            const errorExponent = Math.log10(log.maxError || 1e-15);
                            const py = 120 - ((errorExponent + 15) / 17) * 120;
                            return `${index === 0 ? "M" : "L"} ${px} ${Math.max(0, Math.min(120, py))}`;
                          }).join(" ")}
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="1.8"
                        />
                      )}
                    </svg>

                    <div className="absolute top-2 right-3 flex flex-col gap-1 text-[9px] font-mono text-slate-450 z-10 bg-slate-950/85 p-1.5 rounded border border-slate-900">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-0.5 bg-cyan-400 block"></span> Jacobi (Estela Azul)
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-0.5 bg-emerald-500 block"></span> Gauss-Seidel (Rápido)
                      </div>
                    </div>
                  </div>
                </div>

                {/* Scientific Interpretation */}
                <div className="bg-slate-950 border border-slate-900 p-4 rounded-xl flex items-start gap-3 text-xs leading-relaxed">
                  <Lightbulb className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="font-bold text-white uppercase block font-mono text-[10.5px]">Deducción Científica del Triangulado</span>
                    <p className="text-slate-450 text-[11.5px]">
                      El solver de <strong className="text-white">Gauss-Seidel</strong> {gsLogs.length <= jacobiLogs.length ? "superó en rendimiento a Jacobi" : "convergió más despacio"} al integrar el nuevo valor de la iteración actual en la sustitución secuencial directamente. Si la distancia crítica de triangulación de ecos fluctúa bruscamente ante mínimos cambios decimales de la posición de la antena, se confirma una señal de <strong className="text-rose-450">Inestabilidad Física Aeroespacial (Mal Condicionamiento)</strong>, analizado en el sub-módulo F.
                    </p>
                  </div>
                </div>
              </div>
            )}

          </div>

        </div>
      ) : (
        // ESCENARIO F CONTENT (ILL CONDITIONED SYSTEMS)
        <div className="space-y-6 animate-fadeIn" id="esc-f-section">
          
          {/* Quick instructions indicator */}
          <div className="bg-[#0b101f] border border-slate-850 p-5 rounded-2.5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8 space-y-1.5">
              <span className="text-[10px] uppercase font-mono bg-rose-500/10 text-rose-400 px-2 py-0.5 rounded border border-rose-500/20 font-bold">
                Módulo F • Estabilidad y Sensibilidad ante Perturbaciones
              </span>
              <h3 className="text-lg font-black text-white uppercase font-mono">
                Análisis Espectral de Mal Condicionamiento ($Cond(A)$)
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Los sistemas físicos representados por matrices casi singulares amplifican drásticamente el error de medición. Aquí analizamos cómo una variación de apenas el <strong className="text-white">{perturbationPercentage}%</strong> en el vector de retardos radar $B$ desmorona o desvía la solución real de posición.
              </p>
            </div>
            
            <div className="lg:col-span-4 bg-slate-950 p-4 border border-slate-850 rounded-xl space-y-1 text-center font-mono">
              <span className="text-slate-500 text-[10px] block font-sans">NÚMERO DE CONDICIÓN DEL SISTEMA</span>
              <span className={`text-2xl font-black block tracking-wider ${
                conditionNumber > 100 ? "text-rose-400 animate-pulse" : "text-emerald-400"
              }`}>
                {conditionNumber.toFixed(2)}
              </span>
              <span className="text-[9px] text-slate-400 uppercase font-bold">
                {conditionNumber > 150 ? "⚠️ ALTAMENTE INESTABLE (Mal Condicionado)" : "🟢 ESTABLE (Bien Condicionado)"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Norm steps left */}
            <div className="lg:col-span-5 bg-slate-900/60 border border-slate-800 p-5 rounded-2xl space-y-4">
              <span className="text-xs font-mono font-bold text-slate-350 block uppercase border-b border-slate-850 pb-2">
                📂 Deducción del Número de Condición L₁
              </span>

              <div className="space-y-3.5 text-xs font-mono">
                {/* L1 Norm display A */}
                <div className="flex justify-between items-center bg-slate-950 p-3 rounded-lg border border-slate-850">
                  <span className="text-slate-400">Norma L₁ de A $||A||_1$:</span>
                  <span className="text-white font-extrabold">{normA.toFixed(4)}</span>
                </div>

                {/* Inverse existence */}
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-850 space-y-1.5">
                  <span className="text-slate-400 block text-[11px]">Matriz Inversa $A^{-1}$:</span>
                  {invA ? (
                    <div className="grid grid-cols-3 gap-1 text-[10px] font-mono text-cyan-400 bg-slate-900/40 p-2 rounded">
                      {invA.map((row, r_i) => 
                        row.map((cell, c_i) => (
                          <div key={`${r_i}-${c_i}`} className="text-center">
                            {cell.toFixed(2)}
                          </div>
                        ))
                      )}
                    </div>
                  ) : <span className="text-red-400 block">Inversa singular o indefinida</span>}
                </div>

                {/* L1 Norm inverse */}
                <div className="flex justify-between items-center bg-slate-950 p-3 rounded-lg border border-slate-850">
                  <span className="text-slate-400">Norma L₁ $||A^{-1}||_1$:</span>
                  <span className="text-white font-extrabold">{normInvA.toFixed(4)}</span>
                </div>

                {/* Perturb controls */}
                <div className="space-y-1.5 pt-2 border-t border-slate-800">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Factor Perturbación de Distancias [B]:</span>
                    <span className="text-rose-450 font-bold">{perturbationPercentage}%</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="15"
                    step="0.5"
                    value={perturbationPercentage}
                    onChange={(e) => setPerturbationPercentage(parseFloat(e.target.value))}
                    className="w-full accent-rose-500 cursor-pointer bg-slate-800 h-1 rounded-lg appearance-none"
                  />
                </div>
              </div>
            </div>

            {/* Matrix Side-by-Side Comparison tables */}
            <div className="lg:col-span-7 bg-[#0b0e1a] border border-slate-800 p-5 rounded-2xl space-y-4">
              <span className="text-xs font-mono font-bold text-slate-350 block uppercase border-b border-slate-850 pb-2">
                📈 Sensibilidad Ante Perturbación (Solución Original vs Solución Perturbada)
              </span>

              {/* Table listing differences */}
              <div className="overflow-x-auto text-xs" id="ill-conditioned-comparative-table">
                <table className="w-full text-left font-mono">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500 text-[10px]">
                      <th className="py-2">Componente</th>
                      <th className="py-2 text-center">Solución Real ($X$)</th>
                      <th className="py-2 text-center">Perturbado ($X + \Delta X$)</th>
                      <th className="py-2 text-right">Variación Absoluta ($|\Delta X|$)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {normalSolution.map((val, idx) => {
                      const diff = Math.abs(perturbedSolution[idx] - val);
                      return (
                        <tr key={idx} className="border-b border-slate-900 hover:bg-slate-900/20">
                          <td className="py-3 font-semibold text-slate-350">UFO Coordenada X[{idx}]</td>
                          <td className="py-3 text-center text-white">{val.toFixed(5)}</td>
                          <td className="py-3 text-center text-rose-400">{perturbedSolution[idx].toFixed(5)}</td>
                          <td className="py-3 text-right text-rose-500 font-bold">{diff.toFixed(5)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Sensitivity Bound verification on screen */}
              <div className="bg-slate-950 p-4 border border-slate-900 rounded-xl space-y-2 text-xs leading-relaxed font-mono">
                <div className="text-cyan-400 font-bold uppercase text-[10.5px]">Límite Matemático De Sensibilidad Analítica</div>
                <div className="space-y-1 text-slate-450 border-b border-slate-900 pb-2 mb-2">
                  <div className="flex justify-between">
                    <span>Relación de perturbación en entrada ($||\Delta b|| / ||b||$):</span>
                    <span className="text-white">{relativeB.toExponential(4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Variación relativa real obtenida ($||\Delta x|| / ||x||$):</span>
                    <span className="text-rose-400 font-bold">{relativeX.toExponential(4)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-400 font-black">
                    <span>Límite teórico superior ($Cond(A) \cdot (||\Delta b|| / ||b||$):</span>
                    <span className="text-amber-500">{ (conditionNumber * relativeB).toExponential(4) }</span>
                  </div>
                </div>
                <div className="text-[10px] text-slate-500 italic">
                  *Se cumple estrictamente el teorema de perturbaciones matriciales: la variación en el resultado {relativeX <= conditionNumber * relativeB ? "está acotada correctamente" : "superó el límite (falla de precisión)"} por el número de condición.
                </div>
              </div>

            </div>

          </div>

        </div>
      )}

    </div>
  );
}
