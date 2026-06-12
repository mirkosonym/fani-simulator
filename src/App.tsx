import React, { useState } from "react";
import { 
  Radar, 
  Binary, 
  TrendingUp, 
  Route, 
  Orbit, 
  Globe, 
  ShieldAlert, 
  Cpu, 
  Layers,
  BookOpen,
  FlaskConical,
  Award,
  ExternalLink
} from "lucide-react";

// Import modules
import EquationsModule from "./components/EquationsModule";
import RootsModule from "./components/RootsModule";
import InterpolationModule from "./components/InterpolationModule";
import IntegrationModule from "./components/IntegrationModule";
import DiffEqModule from "./components/DiffEqModule";

type TabId = "equations" | "roots" | "interpolation" | "integration" | "diffeq";

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>("equations");
  const [activePreset, setActivePreset] = useState<string | null>(null);

  const handleApplyPreset = (tab: TabId, presetName: string) => {
    setActiveTab(tab);
    setActivePreset(presetName);
  };

  const navItems = [
    {
      id: "equations" as TabId,
      name: "Intersección & Radar",
      scenario: "Escenarios A y F",
      desc: "Sistemas De Ecuaciones Lineales y Condicionamiento de Señales",
      icon: Radar,
      color: "text-cyan-400 bg-cyan-950/20 border-cyan-500/25"
    },
    {
      id: "roots" as TabId,
      name: "Umbral de Propulsión",
      scenario: "Escenario E",
      desc: "Raíces No Lineales para Parámetros de Propulsión",
      icon: Binary,
      color: "text-emerald-400 bg-emerald-950/20 border-emerald-500/25"
    },
    {
      id: "interpolation" as TabId,
      name: "Reconstrucción de Ruta",
      scenario: "Escenario C",
      desc: "Interpolación de Alturas por Lagrange, Newton y Splines",
      icon: Route,
      color: "text-blue-400 bg-blue-950/20 border-blue-500/25"
    },
    {
      id: "integration" as TabId,
      name: "Desplazamiento Total",
      scenario: "Escenario D",
      desc: "Análisis Integrativo de Distancia Recorrida y Anomalía",
      icon: TrendingUp,
      color: "text-amber-400 bg-amber-950/20 border-amber-500/25"
    },
    {
      id: "diffeq" as TabId,
      name: "Cinemática & Propagación",
      scenario: "Escenarios B y G",
      desc: "Descenso EDO y Modelo de Contagio Social (Escépticos, Alarmados)",
      icon: Orbit,
      color: "text-rose-400 bg-rose-950/20 border-rose-500/25"
    }
  ];

  return (
    <div className="min-h-screen bg-[#030712] text-slate-200 font-sans antialiased selection:bg-cyan-500/30 selection:text-white" id="fani-viewport-root">
      
      {/* Top Warning/Scientific Banner */}
      <div className="bg-gradient-to-r from-cyan-950/80 via-slate-900/45 to-rose-950/65 border-b border-slate-850 px-4 py-2 sticky top-0 z-55 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-2 text-[11px] font-mono">
          <div className="flex items-center gap-2 text-cyan-400 font-black tracking-wide">
            <span className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-ping"></span>
            <span>U.M.S.A. • DEPARTAMENTO DE MATEMÁTICA Y COMPUTACIÓN CIENTÍFICA</span>
          </div>
          <div className="flex items-center gap-4 text-slate-400">
            <span>PROYECTO ACADÉMICO DE ALTO RENDIMIENTO</span>
            <span className="bg-slate-950 text-emerald-450 border border-emerald-950/65 px-2 py-0.5 rounded text-[10px] font-bold">
              ESTADO: COMPILACIÓN EXITOSA
            </span>
          </div>
        </div>
      </div>

      {/* Main Brand & Problem Banner */}
      <div className="max-w-7xl mx-auto px-4 pt-6 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-b from-[#090e1f] to-[#040816] border border-slate-800/80 p-6 sm:p-8 rounded-3xl space-y-4 relative overflow-hidden shadow-2xl" id="fani-monitoring-banner-card">
          <div className="absolute -right-24 -top-24 w-72 h-72 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute -left-24 -bottom-24 w-72 h-72 bg-purple-500/5 rounded-full blur-3xl pointer-events-none"></div>
          
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-slate-800/60 pb-5">
            <div className="space-y-2 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 text-[9px] uppercase tracking-widest font-extrabold text-cyan-400 bg-cyan-500/10 rounded-md border border-cyan-500/20 font-mono">
                  SISTEMA DE ANÁLISIS FANI / OVNIs
                </span>
                <span className="px-2.5 py-0.5 text-[9px] uppercase tracking-widest font-extrabold text-purple-400 bg-purple-500/10 rounded-md border border-purple-500/20 font-mono">
                  MÉTODOS NUMÉRICOS EXHAUSTIVOS
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl lg:text-3.5xl font-black text-white tracking-tight leading-tight uppercase font-mono">
                Sistema Interactivo de Simulación y Análisis de Fenómenos Anómalos No Identificados (FANI / OVNIs)
              </h1>
              <p className="text-[11px] text-slate-400 font-mono font-bold uppercase tracking-wider text-cyan-500/90">
                PROYECTO INTEGRADOR • PLANIFICACIÓN ACADÉMICA UMSA
              </p>
            </div>
            
            {/* Deploy & Git details widget */}
            <div className="flex flex-wrap lg:flex-col gap-2 font-mono shrink-0 lg:text-right">
              <div className="bg-[#02050e] border border-slate-800 text-slate-450 hover:text-white rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 transition text-xs" id="link-github-repo">
                < Award className="w-4 h-4 text-cyan-400" />
                <div>
                  <div className="text-[9px] text-slate-500 font-sans">REPOSITORIO DEL CÓDIGO</div>
                  <span className="text-[10px] text-slate-350">github.com/mirkosonym/fani-simulator</span>
                </div>
              </div>
              <div className="bg-[#02050e] border border-slate-800 text-slate-450 rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 text-xs" id="badge-deployment-status">
                <Globe className="w-4 h-4 text-emerald-400 animate-pulse" />
                <div>
                  <div className="text-[9px] text-slate-500 font-sans">PUBLICACIÓN DIGITAL</div>
                  <span className="text-[10px] text-slate-300">Enlace Web Activo y Operacional</span>
                </div>
              </div>
            </div>
          </div>
          
          {/* Brief explanation of the Real-World Problem */}
          <div className="space-y-2.5" id="problem-explanation-container">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 font-mono flex items-center gap-2">
              <span className="p-1 px-2.5 bg-cyan-500/10 text-cyan-400 rounded-md border border-cyan-500/20 text-[10px]">
                RECONOCIMIENTO DEL PROBLEMA CIENTÍFICO
              </span>
            </h3>
            <p className="text-xs text-slate-450 leading-relaxed max-w-6xl">
              El análisis computacional de vehículos aeroespaciales hiperveloces con trazas cinemáticas no convencionales —comúnmente clasificados como <strong className="text-slate-300">Fenómenos Anómalos No Identificados (FANI)</strong>— demanda algoritmos numéricos de la más alta robustez. Las estaciones de radar capturan ecos distorsionados que deben ser triangulados resolviendo <strong className="text-slate-300">sistemas de ecuaciones simultáneas</strong> sensibles a la estática. La fricción, masa y empuje termodinámico de estas naves se aproximan encontrando <strong className="text-slate-300">raíces de equilibrio mecánico</strong>. Sus trayectorias se reconstruyen interpolando posiciones discretas espaciadas mediante <strong className="text-slate-300">trazadores cúbicos lisos</strong>, mientras que sus aceleraciones de escape se integran numéricamente para calcular <strong className="text-slate-300">desplazamientos de velocidad</strong>. Finalmente, sus caídas balísticas y los vectores de histeria civíco-periodística (contagio social de escepticismo, pánico y propagación en medios) se simulan resolviendo <strong className="text-slate-300">EDOs de dinámica de propagación acoplada</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* Main Responsive Grid Layout */}
      <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 flex flex-col lg:flex-row gap-6 pt-6">
        
        {/* Left Sidebar Layout */}
        <aside className="w-full lg:w-76 flex flex-col gap-4 shrink-0">
          
          {/* Logo Brand Box */}
          <div className="p-5 bg-gradient-to-br from-cyan-900 to-slate-900 border border-cyan-800/40 rounded-2xl flex items-center gap-3.5 shadow-xl shadow-cyan-950/15">
            <div className="bg-cyan-400/10 border border-cyan-500/20 p-2.5 rounded-xl text-cyan-300">
              <Radar className="w-6 h-6 animate-spin" style={{ animationDuration: '8s' }} />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-white uppercase font-mono">
                FANI <span className="text-cyan-400">LABS</span>
              </h1>
              <p className="text-[10px] text-slate-400 font-mono">Estación Aeroespacial • UMSA</p>
            </div>
          </div>

          {/* Simulations Nav box */}
          <div className="bg-[#090d19]/80 border border-slate-800 p-4 rounded-2xl flex flex-col gap-3">
            <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">
              Consola de Métodos Numéricos
            </div>
            
            <nav className="flex flex-col gap-1.5">
              {navItems.map((item, index) => {
                const IconComponent = item.icon;
                const isSelected = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-3.5 w-full p-3 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? "bg-slate-900/60 border-cyan-500/50 text-cyan-400 font-bold shadow-lg shadow-cyan-950/40"
                        : "bg-transparent border-transparent text-slate-400 hover:bg-slate-900/40 hover:text-slate-200"
                    }`}
                    id={`nav-${item.id}`}
                  >
                    <span className={`text-[10px] font-mono ${isSelected ? "text-cyan-400 font-bold" : "text-slate-500"}`}>
                      {(index + 1).toString().padStart(2, "0")}
                    </span>
                    <IconComponent className={`w-4 h-4 shrink-0 ${isSelected ? "text-cyan-400" : "text-slate-550"}`} />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs truncate">{item.name}</div>
                      <div className="text-[9px] text-slate-500 truncate mt-0.5">{item.scenario}</div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* System status / Telemetry info */}
          <div className="p-4 bg-[#070b14]/70 border border-slate-850 rounded-2xl space-y-2">
            <div className="text-[9px] text-slate-550 uppercase tracking-widest font-mono">Monitoreo de Señal</div>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between font-mono">
                <span className="text-slate-500">Estado Core:</span>
                <span className="text-emerald-450 font-bold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> ONLINE
                </span>
              </div>
              <div className="flex justify-between font-mono">
                <span className="text-slate-500">Radis Ingress:</span>
                <span className="text-slate-350">3000 MHz</span>
              </div>
              <div className="flex justify-between font-mono">
                <span className="text-slate-500">Frecuencia:</span>
                <span className="text-cyan-400">Heun/RK-4 Activo</span>
              </div>
            </div>
          </div>
          
        </aside>

        {/* Main Content Pane */}
        <main className="flex-1 min-w-0 space-y-6">
          
          {/* Active view title banner */}
          <div className="bg-gradient-to-r from-slate-900/65 to-slate-950 border border-slate-800/80 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-[9px] uppercase tracking-widest font-extrabold text-cyan-400 bg-cyan-500/10 px-2.5 py-0.5 rounded-md border border-cyan-500/20 font-mono">
                Submódulo Operativo No Lineal
              </span>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white mt-1.5 uppercase font-mono">
                {navItems.find(n => n.id === activeTab)?.name}
              </h2>
              <p className="text-slate-450 text-xs italic">
                {navItems.find(n => n.id === activeTab)?.desc}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <span className="text-xs text-slate-350 font-mono bg-[#030612]/70 border border-slate-800 rounded-lg px-3 py-1.5 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
                Estudio Aeroespacial UMSA
              </span>
            </div>
          </div>

          {/* Active view title banner */}
          <div className="bg-gradient-to-r from-slate-900/65 to-slate-950 border border-slate-800/80 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-[9px] uppercase tracking-widest font-extrabold text-cyan-400 bg-cyan-500/10 px-2.5 py-0.5 rounded-md border border-cyan-500/20 font-mono">
                Submódulo Operativo No Lineal
              </span>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white mt-1.5 uppercase font-mono">
                {navItems.find(n => n.id === activeTab)?.name}
              </h2>
              <p className="text-slate-450 text-xs italic">
                {navItems.find(n => n.id === activeTab)?.desc}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <span className="text-xs text-slate-350 font-mono bg-[#030612]/70 border border-slate-800 rounded-lg px-3 py-1.5 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
                Estudio Aeroespacial UMSA
              </span>
            </div>
          </div>

          {/* CASOS DE ESTUDIO MANDATORIOS DE PRUEBA (UNIVERSAL CONTROLLER) */}
          <div className="bg-slate-900/80 border border-amber-500/30 p-5 rounded-2xl space-y-4 shadow-lg shadow-amber-950/5 relative overflow-hidden" id="casos-estudio-obligatorios-panel">
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-2xl pointer-events-none"></div>
            
            <div className="flex items-center gap-2.5 border-b border-slate-800 pb-3">
              <div className="p-1.5 bg-amber-500/10 border border-amber-500/25 rounded-lg text-amber-400">
                <FlaskConical className="w-4.5 h-4.5 animate-pulse" />
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-250 font-mono flex items-center gap-1.5">
                  🧪 Casos de Estudio Obligatorios para Pruebas
                  <span className="text-[9px] bg-amber-500/15 text-amber-400 border border-amber-500/20 px-1.5 py-0.2 rounded font-black font-mono">MANDATORIOS</span>
                </h3>
                <p className="text-[10px] text-slate-450 mt-0.5 leading-snug">
                  Ejecute de forma 104% automatizada los tres escenarios preestablecidos del pliego de condiciones de evaluación.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              
              {/* Caso de Estudio 1 */}
              <button
                onClick={() => handleApplyPreset("interpolation", "case1")}
                className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all duration-200 hover:scale-[1.01] flex flex-col justify-between h-full group ${
                  activePreset === "case1" && activeTab === "interpolation"
                    ? "bg-cyan-950/20 border-cyan-500 text-cyan-400 shadow-sm shadow-cyan-500/10"
                    : "bg-slate-950/65 border-slate-850 hover:border-slate-750 text-slate-350"
                }`}
                id="preset-btn-case1"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[9px] font-mono tracking-widest font-black uppercase text-cyan-400">Prueba 1</span>
                    <Award className="w-3.5 h-3.5 text-cyan-500 opacity-60 group-hover:opacity-100 transition" />
                  </div>
                  <h4 className="text-[11.5px] font-bold text-white uppercase mt-1 leading-snug tracking-tight font-mono group-hover:text-cyan-400 transition">
                    Trayectoria del FANI
                  </h4>
                  <p className="text-[10px] text-slate-450 leading-snug mt-1.5">
                    <strong>Datos:</strong> s1 = 800m, s5 = 1200m, s10 = 2500m.<br />
                    <strong>Calcular:</strong> Altitud exacta para Segundo 3.
                  </p>
                </div>
                <div className="mt-3 text-[9px] font-mono text-cyan-450 flex items-center gap-1 uppercase font-bold">
                  <span>Ejecutar Interpolación</span>
                  <span className="group-hover:translate-x-1 transition duration-150">→</span>
                </div>
              </button>

              {/* Caso de Estudio 2 */}
              <button
                onClick={() => handleApplyPreset("diffeq", "case2")}
                className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all duration-200 hover:scale-[1.01] flex flex-col justify-between h-full group ${
                  activePreset === "case2" && activeTab === "diffeq"
                    ? "bg-rose-950/20 border-rose-500 text-rose-450 shadow-sm shadow-rose-500/10"
                    : "bg-slate-950/65 border-slate-850 hover:border-slate-750 text-slate-350"
                }`}
                id="preset-btn-case2"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[9px] font-mono tracking-widest font-black uppercase text-rose-500">Prueba 2</span>
                    <Award className="w-3.5 h-3.5 text-rose-450 opacity-60 group-hover:opacity-100 transition" />
                  </div>
                  <h4 className="text-[11.5px] font-bold text-white uppercase mt-1 leading-snug tracking-tight font-mono group-hover:text-rose-450 transition">
                    EDO Descenso Lineal
                  </h4>
                  <p className="text-[10px] text-slate-450 leading-snug mt-1.5">
                    <strong>Datos:</strong> H₀ = 15k m, pérdida = 1500m/s, empuje = 400m/s.<br />
                    <strong>Calcular:</strong> Tiempo de colapso crítico a 2000m.
                  </p>
                </div>
                <div className="mt-3 text-[9px] font-mono text-rose-450 flex items-center gap-1 uppercase font-bold">
                  <span>Resolver la EDO</span>
                  <span className="group-hover:translate-x-1 transition duration-150">→</span>
                </div>
              </button>

              {/* Caso de Estudio 3 */}
              <button
                onClick={() => handleApplyPreset("roots", "case3")}
                className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all duration-200 hover:scale-[1.01] flex flex-col justify-between h-full group ${
                  activePreset === "case3" && activeTab === "roots"
                    ? "bg-emerald-950/20 border-emerald-500 text-emerald-400 shadow-sm shadow-emerald-500/10"
                    : "bg-slate-950/65 border-slate-850 hover:border-slate-750 text-slate-350"
                }`}
                id="preset-btn-case3"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[9px] font-mono tracking-widest font-black uppercase text-emerald-405">Prueba 3</span>
                    <Award className="w-3.5 h-3.5 text-emerald-450 opacity-60 group-hover:opacity-100 transition" />
                  </div>
                  <h4 className="text-[11.5px] font-bold text-white uppercase mt-1 leading-snug tracking-tight font-mono group-hover:text-emerald-400 transition">
                    Quiebre de Radiación
                  </h4>
                  <p className="text-[10px] text-slate-450 leading-snug mt-1.5">
                    <strong>Datos:</strong> Sensor base = 500u, Radiación = 580u · ln(v+1).<br />
                    <strong>Calcular:</strong> Punto exacto de neutralización f(v)=0.
                  </p>
                </div>
                <div className="mt-3 text-[9px] font-mono text-emerald-455 flex items-center gap-1 uppercase font-bold">
                  <span>Encontrar Raíz</span>
                  <span className="group-hover:translate-x-1 transition duration-150">→</span>
                </div>
              </button>

            </div>
          </div>

          <div id="active-module-view-section" className="transition-all duration-300">
            {activeTab === "equations" && <EquationsModule />}
            {activeTab === "roots" && (
              <RootsModule preset={activePreset} onClearPreset={() => setActivePreset(null)} />
            )}
            {activeTab === "interpolation" && (
              <InterpolationModule preset={activePreset} onClearPreset={() => setActivePreset(null)} />
            )}
            {activeTab === "integration" && <IntegrationModule />}
            {activeTab === "diffeq" && (
              <DiffEqModule preset={activePreset} onClearPreset={() => setActivePreset(null)} />
            )}
          </div>
          
        </main>
      </div>

      {/* Footer Info credit */}
      <footer className="border-t border-slate-900 text-slate-500 py-8 text-center text-xs bg-slate-950 mt-16 font-mono">
        <div className="max-w-7xl mx-auto px-4 space-y-3">
          <p className="font-extrabold text-slate-400 tracking-wider">UNIVERSIDAD MAYOR DE SAN ANDRÉS • MÉTODOS NUMÉRICOS 2026</p>
          <p className="max-w-2xl mx-auto text-slate-500 text-[11px] leading-relaxed">
            Este software fue diseñado cumpliendo rigurosamente los estándares académicos de la UMSA para el modelado interactivo de trayectorias, análisis espectral aeroespacial, raíces cinemáticas y dinámica epidémica local.
          </p>
          <div className="flex justify-center gap-4 text-[10.5px] text-cyan-500">
            <span>Bolsonaro & Runge-Kutta Integrators</span>
            <span>•</span>
            <span>Estable en Navegadores Modernos</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
