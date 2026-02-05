
import React, { useState, useMemo, useEffect } from 'react';
import { ProductDetails, AIState, AspectRatio, ValidationErrors } from './types';
import { BUSINESS_CATEGORIES } from './constants';
import { calculateSettlement } from './utils/calculations';
import { GoogleGenAI } from "@google/genai";

const App: React.FC = () => {
  // --- UI State ---
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied'>('idle');
  const [details, setDetails] = useState<ProductDetails>({
    category: BUSINESS_CATEGORIES[0],
    sellingPrice: 549,
    productCost: 300,
    length: 40,
    breadth: 7,
    height: 7,
    daysToSell: 30
  });

  const [errors, setErrors] = useState<ValidationErrors>({});

  // --- AI State ---
  const [aiState, setAiState] = useState<AIState>({
    loading: false,
    response: null,
    imageUrl: null,
    thinking: false
  });
  const [prompt, setPrompt] = useState("");
  const [selectedAspectRatio, setSelectedAspectRatio] = useState<AspectRatio>("1:1");

  const result = useMemo(() => {
    if (Object.values(errors).some(e => !!e)) {
      return {
        inwardingFee: 0,
        storageFee: 0,
        fulfillmentFee: 0,
        categoryCommission: 0,
        totalCommission: 0,
        settlementPrice: 0,
        commissionPercentage: 0,
        netProfit: 0,
        marginPercentage: 0
      };
    }
    return calculateSettlement(details);
  }, [details, errors]);

  // --- Theme Sync ---
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const validate = (name: string, value: any) => {
    let error = "";
    const numValue = Number(value);

    switch (name) {
      case 'sellingPrice':
        if (numValue <= 0) error = "Price must be > 0";
        if (numValue > 1000000) error = "Max price ₹10L";
        break;
      case 'productCost':
        if (numValue < 0) error = "Cost cannot be negative";
        break;
      case 'length':
      case 'breadth':
      case 'height':
        if (numValue <= 0) error = "Min 1cm";
        if (numValue > 200) error = "Max 200cm";
        break;
      case 'daysToSell':
        if (numValue < 1 || numValue > 120) error = "1-120 days";
        break;
      default:
        break;
    }

    setErrors(prev => ({ ...prev, [name]: error }));
    return error === "";
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const isNumField = name !== 'category';
    const finalValue = isNumField ? Number(value) : value;

    if (isNumField) {
      validate(name, value);
    }

    setDetails(prev => ({
      ...prev,
      [name]: finalValue
    }));
  };

  const isFormInvalid = useMemo(() => Object.values(errors).some(e => !!e), [errors]);

  const handleCopyResults = () => {
    if (isFormInvalid) return;

    const text = `--- Blinkit Settlement Summary ---
Category: ${details.category}
Product Cost: ₹${details.productCost}
Selling Price: ₹${details.sellingPrice}
----------------------------------
Total Fees & Comm: ₹${result.totalCommission.toFixed(2)}
Platform Settlement: ₹${result.settlementPrice.toFixed(2)}
----------------------------------
NET PROFIT: ₹${result.netProfit.toFixed(2)}
MARGIN: ${result.marginPercentage}%
----------------------------------
Dimensions: ${details.length}x${details.breadth}x${details.height} cm
Estimated Storage: ${details.daysToSell} Days`;

    navigator.clipboard.writeText(text).then(() => {
      setCopyStatus('copied');
      setTimeout(() => setCopyStatus('idle'), 2000);
    });
  };

  // --- AI Functions ---
  const handleQuickSummary = async () => {
    if (isFormInvalid) return;
    setAiState({ ...aiState, loading: true, response: null, imageUrl: null, thinking: false });
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-flash-lite-latest',
        contents: `Blinkit Seller Summary: Category: ${details.category}, Cost: ₹${details.productCost}, SP: ₹${details.sellingPrice}, Profit: ₹${result.netProfit} (${result.marginPercentage}% margin). Summarize in 2 sentences.`,
      });
      setAiState(prev => ({ ...prev, loading: false, response: response.text || "No summary available." }));
    } catch (err) {
      setAiState(prev => ({ ...prev, loading: false, response: "Unable to generate summary." }));
    }
  };

  const handleDeepAnalysis = async () => {
    if (isFormInvalid) return;
    setAiState({ ...aiState, loading: true, response: null, imageUrl: null, thinking: true });
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: `Analyze Blinkit profit for ${details.category}. SP ₹${details.sellingPrice}, Cost ₹${details.productCost}, Profit ₹${result.netProfit}. Give 3 specific profitability tips.`,
        config: { thinkingConfig: { thinkingBudget: 32768 } }
      });
      setAiState(prev => ({ ...prev, loading: false, response: response.text || "Analysis complete." }));
    } catch (err) {
      setAiState(prev => ({ ...prev, loading: false, response: "Analysis failed." }));
    }
  };

  const handleMarketSearch = async () => {
    if (isFormInvalid) return;
    setAiState({ ...aiState, loading: true, response: null, imageUrl: null, thinking: false });
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      let latLng = undefined;
      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
        });
        latLng = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      } catch (geoErr) { console.warn("Geo denied."); }

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Find competitors for '${details.category}' near ₹${details.sellingPrice} on Blinkit. Return images ![img](url).`,
        config: {
          tools: [{ googleMaps: {} }, { googleSearch: {} }],
          toolConfig: { retrievalConfig: { latLng: latLng } }
        },
      });

      let text = response.text || "";
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (groundingChunks && groundingChunks.length > 0) {
        text += "\n\n--- \n### Market Sources:";
        groundingChunks.forEach((chunk: any) => {
          if (chunk.maps?.uri) text += `\n- [Map: ${chunk.maps.title || 'Store'}](${chunk.maps.uri})`;
          if (chunk.web?.uri) text += `\n- [Web: ${chunk.web.title || 'Source'}](${chunk.web.uri})`;
        });
      }
      setAiState(prev => ({ ...prev, loading: false, response: text }));
    } catch (err) {
      setAiState(prev => ({ ...prev, loading: false, response: "Market research failed." }));
    }
  };

  const handleGenerateImage = async () => {
    if (!prompt || isFormInvalid) return;
    // @ts-ignore
    if (!(await window.aistudio.hasSelectedApiKey())) {
      // @ts-ignore
      await window.aistudio.openSelectKey();
    }
    setAiState({ ...aiState, loading: true, imageUrl: null, response: null, thinking: false });
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-image-preview',
        contents: { parts: [{ text: `Professional Blinkit listing photo: ${prompt}` }] },
        config: { imageConfig: { aspectRatio: selectedAspectRatio, imageSize: "1K" } }
      });
      
      const candidates = response.candidates;
      if (candidates?.[0]?.content?.parts) {
        for (const part of candidates[0].content.parts) {
          if (part.inlineData) {
            setAiState(prev => ({ ...prev, loading: false, imageUrl: `data:image/png;base64,${part.inlineData.data}` }));
            return;
          }
        }
      }
      setAiState(prev => ({ ...prev, loading: false, response: "Image not generated." }));
    } catch (err: any) {
      setAiState(prev => ({ ...prev, loading: false, response: "Image generation error." }));
    }
  };

  const renderMarkdownLine = (line: string, index: number) => {
    const imgRegex = /!\[(.*?)\]\((.*?)\)/g;
    const imgMatch = imgRegex.exec(line);
    if (imgMatch) {
      return (
        <div key={index} className="my-2">
          <img src={imgMatch[2]} alt={imgMatch[1]} className="w-full h-32 object-cover rounded-lg border dark:border-slate-700 bg-white" />
        </div>
      );
    }
    const linkRegex = /\[(.*?)\]\((.*?)\)/g;
    let parts = [];
    let lastIndex = 0;
    let match;
    while ((match = linkRegex.exec(line)) !== null) {
      parts.push(line.substring(lastIndex, match.index));
      parts.push(<a key={match[2] + index} href={match[2]} target="_blank" rel="noreferrer" className="text-indigo-500 font-bold underline">{match[1]}</a>);
      lastIndex = match.index + match[0].length;
    }
    parts.push(line.substring(lastIndex));
    return <p key={index} className="mb-0.5 leading-tight">{parts.length > 0 ? parts : line}</p>;
  };

  return (
    <div className={`h-screen w-screen flex flex-col transition-colors duration-300 ${isDarkMode ? 'bg-[#0f172a] text-white' : 'bg-[#f4f7fa] text-slate-900'}`}>
      
      {/* NAVBAR */}
      <nav className={`px-6 py-3 flex items-center justify-between border-b ${isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'} backdrop-blur-md z-50 shadow-sm shrink-0`}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-yellow-400 rounded-lg flex items-center justify-center font-black text-black text-lg shadow-sm">b!</div>
          <div>
            <h1 className="font-black text-sm uppercase tracking-tight">Blinkit <span className="text-indigo-500">Seller Pro</span></h1>
            <p className="text-[9px] font-bold opacity-40 uppercase tracking-widest">Marketplace Engine</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={handleCopyResults}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all flex items-center gap-2 ${
              copyStatus === 'copied' 
              ? 'bg-green-500 text-white' 
              : 'bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95'
            }`}
          >
            {copyStatus === 'copied' ? '✓ Copied!' : '📋 Copy Results'}
          </button>
          <button 
            onClick={() => setIsDarkMode(!isDarkMode)}
            className={`w-9 h-9 flex items-center justify-center rounded-xl border transition-all ${isDarkMode ? 'border-slate-700 text-yellow-400 bg-slate-800' : 'border-slate-200 text-slate-500 bg-white shadow-sm'}`}
          >
            {isDarkMode ? '☀️' : '🌙'}
          </button>
        </div>
      </nav>

      {/* MAIN DASHBOARD */}
      <main className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-0">
        
        {/* LEFT: CONFIG (3 Units) */}
        <section className={`lg:col-span-3 p-6 overflow-y-auto border-r ${isDarkMode ? 'bg-slate-900/40 border-slate-800' : 'bg-white border-slate-200'}`}>
          <div className="space-y-5">
            <header className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-xs font-black uppercase opacity-40 tracking-widest">Product Config</h2>
            </header>
            
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase opacity-60">Purchase Cost</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-slate-400">₹</span>
                  <input type="number" name="productCost" value={details.productCost} onChange={handleInputChange} className="w-full p-3 pl-8 rounded-xl border-2 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-black text-slate-900 dark:text-white focus:border-indigo-500 outline-none transition-all" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase opacity-60">Selling Price</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-green-500">₹</span>
                  <input type="number" name="sellingPrice" value={details.sellingPrice} onChange={handleInputChange} className="w-full p-4 pl-8 rounded-xl border-2 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-black text-xl text-slate-900 dark:text-white focus:border-green-500 outline-none transition-all" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase opacity-60">Category</label>
                <select name="category" value={details.category} onChange={handleInputChange} className="w-full p-3 rounded-xl border-2 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-black text-slate-900 dark:text-white outline-none">
                  {BUSINESS_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['length', 'breadth', 'height'] as const).map(dim => (
                  <div key={dim} className="space-y-1">
                    <label className="text-[9px] font-black uppercase opacity-40 text-center block">{dim}</label>
                    <input type="number" name={dim} value={details[dim]} onChange={handleInputChange} className="w-full p-2.5 text-center rounded-xl border-2 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-black text-slate-900 dark:text-white outline-none" />
                  </div>
                ))}
              </div>

              <div className="pt-2 space-y-2">
                <div className="flex justify-between text-[10px] font-black uppercase opacity-60">
                  <span>Inventory Days</span>
                  <span className="text-indigo-500">{details.daysToSell}d</span>
                </div>
                <input type="range" name="daysToSell" min="1" max="120" value={details.daysToSell} onChange={handleInputChange} className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full appearance-none accent-indigo-500 cursor-pointer" />
              </div>
            </div>

            <div className="pt-4 grid grid-cols-2 gap-2">
              <button onClick={handleQuickSummary} className="p-3 bg-slate-50 dark:bg-slate-800 border-2 border-transparent hover:border-indigo-500 rounded-xl text-[10px] font-black uppercase tracking-tight transition-all">Summary</button>
              <button onClick={handleDeepAnalysis} className="p-3 bg-slate-50 dark:bg-slate-800 border-2 border-transparent hover:border-indigo-500 rounded-xl text-[10px] font-black uppercase tracking-tight transition-all">Reasoning</button>
              <button onClick={handleMarketSearch} className="col-span-2 p-4 bg-yellow-400 hover:bg-yellow-500 text-black rounded-xl text-[11px] font-black uppercase shadow-lg shadow-yellow-400/20 active:scale-95 transition-all">
                🔎 Market Analysis
              </button>
            </div>
          </div>
        </section>

        {/* CENTER: PRIMARY RESULTS (5 Units) */}
        <section className={`lg:col-span-5 p-8 overflow-y-auto flex flex-col space-y-8 ${isDarkMode ? 'bg-slate-950/20' : 'bg-white shadow-inner'}`}>
          <div className="flex flex-col items-center text-center space-y-4">
            <span className="text-[10px] font-black uppercase tracking-[0.3em] opacity-40">Net Profit Estimate</span>
            <div className={`p-10 rounded-[3.5rem] shadow-2xl transition-all transform hover:scale-105 min-w-[280px] ${isFormInvalid ? 'blur-lg opacity-20' : result.netProfit > 0 ? 'bg-green-400' : 'bg-red-400'}`}>
              <p className="text-black text-7xl font-black tracking-tighter">₹{result.netProfit.toLocaleString()}</p>
              <p className="text-black/60 text-base font-black uppercase mt-1 tracking-widest">{result.marginPercentage}% Margin</p>
            </div>
          </div>

          <div className={`grid grid-cols-2 gap-4 ${isFormInvalid ? 'opacity-0' : 'opacity-100'}`}>
            <div className="p-5 rounded-3xl border-2 border-slate-100 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 flex flex-col justify-center overflow-hidden">
              <span className="text-[10px] font-black uppercase opacity-40 mb-1 truncate">Total Fees & Tax</span>
              <span className="text-xl font-black text-red-500 truncate">₹{result.totalCommission.toFixed(2)}</span>
            </div>
            <div className="p-5 rounded-3xl border-2 border-slate-100 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 flex flex-col justify-center overflow-hidden">
              <span className="text-[10px] font-black uppercase opacity-40 mb-1 truncate">Settlement Price</span>
              <span className="text-xl font-black text-indigo-600 truncate">₹{result.settlementPrice.toFixed(2)}</span>
            </div>
          </div>

          <div className={`space-y-4 p-6 rounded-3xl bg-slate-50 dark:bg-slate-900/80 border dark:border-slate-800 ${isFormInvalid ? 'opacity-0' : 'opacity-100'}`}>
            <h3 className="text-[10px] font-black uppercase opacity-40 border-b dark:border-slate-800 pb-2">Fee Breakdown</h3>
            <div className="space-y-3">
              {[
                { label: 'Category Commission', val: result.categoryCommission, sub: `${result.commissionPercentage}%` },
                { label: 'Fixed Fulfillment', val: result.fulfillmentFee },
                { label: 'Storage & Inwarding', val: result.storageFee + result.inwardingFee }
              ].map(item => (
                <div key={item.label} className="flex justify-between items-center group">
                  <div className="flex flex-col">
                    <span className="text-[11px] font-bold group-hover:text-indigo-500 transition-colors">{item.label}</span>
                    {item.sub && <span className="text-[8px] font-black opacity-30">{item.sub}</span>}
                  </div>
                  <span className="font-black text-sm">₹{item.val.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* RIGHT: AI INSIGHTS & TOOLS (4 Units) */}
        <section className={`lg:col-span-4 p-6 flex flex-col space-y-6 overflow-hidden ${isDarkMode ? 'bg-slate-900/50' : 'bg-slate-100'}`}>
          <div className="flex-1 flex flex-col overflow-hidden space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[10px] font-black uppercase tracking-widest opacity-40">Partner Intelligence</h2>
              {aiState.thinking && <div className="flex gap-1 animate-pulse"><div className="w-1 h-1 bg-indigo-500 rounded-full"></div><div className="w-1 h-1 bg-indigo-500 rounded-full"></div><div className="w-1 h-1 bg-indigo-500 rounded-full"></div></div>}
            </div>

            <div className={`flex-1 rounded-[2.5rem] border-2 p-6 overflow-y-auto relative transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-inner' : 'bg-white border-white shadow-xl shadow-slate-200/50'}`}>
              {aiState.loading ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center space-y-4">
                  <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
                  <p className="text-[10px] font-black text-indigo-500 animate-pulse">Syncing Data...</p>
                </div>
              ) : aiState.response ? (
                <div className="text-[11px] space-y-1">
                  {aiState.response.split('\n').map((line, i) => renderMarkdownLine(line, i))}
                </div>
              ) : aiState.imageUrl ? (
                <div className="space-y-4 h-full flex flex-col">
                  <img src={aiState.imageUrl} className="w-full aspect-square object-cover rounded-3xl shadow-lg" alt="Gen" />
                  <p className="text-[10px] font-black text-center opacity-40 uppercase">AI Creative Studio</p>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center opacity-20 space-y-4 p-4">
                  <div className="w-12 h-12 border-4 border-dashed rounded-2xl border-slate-400"></div>
                  <p className="text-[10px] font-black leading-relaxed">Select analysis above to activate insights.</p>
                </div>
              )}
            </div>
          </div>

          <div className={`space-y-4 shrink-0 ${isFormInvalid ? 'opacity-20 pointer-events-none' : ''}`}>
             <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
              {["1:1", "16:9", "9:16", "4:3", "3:4"].map(ratio => (
                <button key={ratio} onClick={() => setSelectedAspectRatio(ratio as AspectRatio)} className={`px-3 py-1 text-[9px] font-black rounded-full border-2 transition-all ${selectedAspectRatio === ratio ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white dark:bg-slate-800 border-transparent opacity-60'}`}>{ratio}</button>
              ))}
            </div>
            <div className="relative group">
              <input type="text" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Generate listing visual..." className="w-full p-4 pr-16 rounded-2xl border-2 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:border-indigo-500 font-bold text-xs shadow-sm transition-all" />
              <button onClick={handleGenerateImage} disabled={!prompt || aiState.loading} className="absolute right-2 top-2 bottom-2 px-4 bg-indigo-600 text-white rounded-xl font-black text-[10px] uppercase active:scale-95 disabled:opacity-20 transition-all">Gen</button>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className={`px-6 py-2 border-t flex justify-between items-center text-[9px] font-black uppercase opacity-30 shrink-0 ${isDarkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-white border-slate-100'}`}>
        <div className="flex gap-6">
          <span>Engine v2.6-FIX</span>
          <span>Blinkit Partner API</span>
        </div>
        <div className="flex gap-4">
          <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="hover:text-indigo-500 transition-colors">Billing Policy</a>
          <span>© {new Date().getFullYear()} ProfitHub</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
