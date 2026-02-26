import React, { useState, useRef, useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Upload, Download, Monitor, RefreshCw, Layers, Clock, Film, HardDrive, Zap } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import gifshot from 'gifshot';

const RATIOS = {
  "1:1": { class: "aspect-square", w: 1080, h: 1080 },
  "4:5": { class: "aspect-[4/5]", w: 1080, h: 1350 },
  "4:3": { class: "aspect-[4/3]", w: 1080, h: 810 },
  "16:9": { class: "aspect-video", w: 1080, h: 608 },
  "9:16": { class: "aspect-[9/16]", w: 1080, h: 1920 },
};

const QUALITIES = {
  "Alta (1080p)": 1,
  "Media (800p)": 0.74, // ~800px width
  "Baja (600p)": 0.55   // ~600px width
};

export default function ScrollGen() {
  const [image, setImage] = useState(null);
  const [ratio, setRatio] = useState("4:5");
  const [duration, setDuration] = useState(10); 
  const [fps, setFps] = useState(10); 
  const [quality, setQuality] = useState("Media (800p)"); // Nueva calidad por defecto
  const [isExporting, setIsExporting] = useState(false);
  const [scrollHeight, setScrollHeight] = useState(0);
  
  const imgRef = useRef(null);
  const previewContainerRef = useRef(null);

  useEffect(() => {
    return () => { if (image) URL.revokeObjectURL(image); };
  }, [image]);

  // --- COMPRESOR DE IMAGEN AL SUBIR ---
  const compressImage = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 1080; // Limitamos el ancho interno
          const scale = Math.min(MAX_WIDTH / img.width, 1);
          
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          
          // Comprimimos a JPG calidad 80% internamente
          resolve(canvas.toDataURL('image/jpeg', 0.8));
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    });
  };

  const onDrop = useCallback(async (acceptedFiles) => {
    const file = acceptedFiles[0];
    if (file) {
      // Usamos el compresor antes de guardar
      const compressedDataUrl = await compressImage(file);
      setImage(compressedDataUrl);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpeg', '.jpg', '.png'] },
    multiple: false
  });

  const calculateScroll = () => {
    if (imgRef.current && previewContainerRef.current) {
      const imgH = imgRef.current.offsetHeight;
      const contH = previewContainerRef.current.offsetHeight;
      setScrollHeight(imgH > contH ? imgH - contH : 0);
    }
  };

  // --- CÁLCULO DE PESO MEJORADO ---
  const totalFrames = duration * fps;
  const baseW = RATIOS[ratio].w * QUALITIES[quality];
  const baseH = RATIOS[ratio].h * QUALITIES[quality];
  // Fórmula ajustada a la realidad del GIF (es mucho más pesado de lo que parece)
  const estimatedSizeMB = ((totalFrames * baseW * baseH) / 3500000).toFixed(1);

  const handleExport = () => {
    if (!image) return;
    setIsExporting(true);

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    // Aplicamos el multiplicador de calidad a la resolución final
    const exportW = RATIOS[ratio].w * QUALITIES[quality];
    const exportH = RATIOS[ratio].h * QUALITIES[quality];
    const browserBarHeight = 40 * QUALITIES[quality]; // Escalamos también la barra
    
    canvas.width = exportW;
    canvas.height = exportH;

    const img = new Image();
    img.src = image;
    img.onload = () => {
      const frames = [];
      const imgScaledWidth = exportW;
      const imgScaledHeight = (img.naturalHeight * exportW) / img.naturalWidth;
      const maxScroll = imgScaledHeight - (exportH - browserBarHeight);

      for (let i = 0; i <= totalFrames; i++) {
        ctx.fillStyle = "#18181b"; 
        ctx.fillRect(0, 0, exportW, exportH);

        const currentY = -(i / totalFrames) * Math.max(0, maxScroll);
        ctx.drawImage(img, 0, currentY + browserBarHeight, imgScaledWidth, imgScaledHeight);

        // Barra de navegador
        ctx.fillStyle = "#27272a";
        ctx.fillRect(0, 0, exportW, browserBarHeight);
        
        const drawDot = (x, color) => {
          ctx.beginPath();
          ctx.arc(x * QUALITIES[quality], browserBarHeight/2, 6 * QUALITIES[quality], 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
        };
        drawDot(40, "#FF5F57");
        drawDot(70, "#FEBC2E");
        drawDot(100, "#28C840");

        // Capturamos el frame a una calidad menor (0.6) para aliviar a gifshot
        frames.push(canvas.toDataURL('image/jpeg', 0.6));
      }

      gifshot.createGIF({
        images: frames,
        gifWidth: exportW,
        gifHeight: exportH,
        interval: 1 / fps, 
        numFrames: totalFrames,
      }, (obj) => {
        if (!obj.error) {
          const link = document.createElement('a');
          link.href = obj.image;
          link.download = `scroll-portfolio-${ratio.replace(':', '-')}.gif`;
          link.click();
        }
        setIsExporting(false);
      });
    };
  };

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100 overflow-hidden font-sans">
      
      <aside className="w-[340px] bg-zinc-900 border-r border-zinc-800 p-6 flex flex-col gap-6 overflow-y-auto custom-scrollbar">
        <div>
          <h2 className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
            ScrollGen Pro
          </h2>
          <p className="text-zinc-500 text-xs mt-1">Exportador de GIFs para UI</p>
        </div>

        <div {...getRootProps()} className={`border-2 border-dashed rounded-xl p-6 transition-all cursor-pointer text-center ${isDragActive ? 'border-indigo-500 bg-indigo-500/10' : 'border-zinc-700 hover:border-zinc-500'}`}>
          <input {...getInputProps()} />
          <Upload className="mx-auto mb-2 text-zinc-500" size={20} />
          <p className="text-sm font-medium">{image ? 'Cambiar diseño' : 'Subir diseño'}</p>
        </div>

        <div className="space-y-6 flex-1">
          {/* Calidad de Exportación (Nuevo) */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-zinc-500 uppercase flex items-center gap-2">
              <Zap size={14} /> Resolución de Salida
            </label>
            <div className="grid grid-cols-3 gap-2">
              {Object.keys(QUALITIES).map((q) => (
                <button
                  key={q}
                  onClick={() => setQuality(q)}
                  className={`py-2 text-[10px] font-medium rounded-md border transition-all ${quality === q ? 'border-indigo-500 bg-indigo-500/20 text-indigo-400' : 'border-zinc-800 bg-zinc-800 hover:bg-zinc-700'}`}
                >
                  {q.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-xs font-semibold text-zinc-500 uppercase flex items-center gap-2">
              <Layers size={14} /> Relación de Aspecto
            </label>
            <div className="grid grid-cols-3 gap-2">
              {Object.keys(RATIOS).map((r) => (
                <button
                  key={r}
                  onClick={() => setRatio(r)}
                  className={`py-2 text-xs rounded-md border transition-all ${ratio === r ? 'border-indigo-500 bg-indigo-500/20 text-indigo-400' : 'border-zinc-800 bg-zinc-800 hover:bg-zinc-700'}`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between items-center text-xs font-semibold text-zinc-500 uppercase">
              <span className="flex items-center gap-2"><Clock size={14} /> Duración</span>
              <span className="text-indigo-400 font-mono">{duration}s</span>
            </div>
            <input 
              type="range" min="2" max="60" value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full accent-indigo-500 opacity-70 hover:opacity-100"
            />
          </div>

          <div className="space-y-3">
            <label className="text-xs font-semibold text-zinc-500 uppercase flex items-center gap-2">
              <Film size={14} /> Frame Rate (FPS)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[5, 10, 15, 24].map((f) => (
                <button
                  key={f}
                  onClick={() => setFps(f)}
                  className={`py-2 text-xs font-mono rounded-md border transition-all ${fps === f ? 'border-indigo-500 bg-indigo-500/20 text-indigo-400' : 'border-zinc-800 bg-zinc-800 hover:bg-zinc-700'}`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 bg-zinc-950 rounded-lg border border-zinc-800 flex items-center justify-between">
            <div className="flex items-center gap-2 text-zinc-400">
              <HardDrive size={16} />
              <span className="text-xs font-medium uppercase">Peso Estimado</span>
            </div>
            <div className="text-right">
              <span className={`text-sm font-mono font-bold ${estimatedSizeMB > 15 ? 'text-amber-400' : 'text-emerald-400'}`}>
                ~{estimatedSizeMB} MB
              </span>
              <p className="text-[10px] text-zinc-600 mt-0.5">{totalFrames} frames totales</p>
            </div>
          </div>
        </div>

        <div>
          <button
            disabled={!image || isExporting}
            onClick={handleExport}
            className={`w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg ${!image || isExporting ? 'bg-zinc-800 text-zinc-600 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-500/20'}`}
          >
            {isExporting ? <RefreshCw className="animate-spin" size={20} /> : <Download size={20} />}
            {isExporting ? 'Procesando...' : 'Exportar GIF'}
          </button>
          
          <div className="mt-5 text-center">
            <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-semibold">
              By Ronald Bonilla • Designer & Front-End • 2026
            </p>
          </div>
        </div>
      </aside>

      <main className="flex-1 relative flex items-center justify-center p-12 bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:32px_32px]">
        {image ? (
          <div className={`w-full max-w-lg transition-all duration-500 ease-in-out`}>
            <div className="rounded-2xl overflow-hidden border border-zinc-800 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.6)] bg-zinc-900 flex flex-col">
              <div className="h-10 bg-zinc-800/50 flex items-center px-4 gap-2 border-b border-zinc-700/30">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-500/80" />
                  <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                  <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
                </div>
                <div className="mx-auto w-1/2 h-5 bg-zinc-950/40 rounded-full border border-zinc-700/20" />
              </div>
              
              <div 
                ref={previewContainerRef}
                className={`relative overflow-hidden w-full ${RATIOS[ratio].class}`}
              >
                <motion.img
                  key={`${image}-${ratio}-${duration}-${fps}`}
                  src={image}
                  ref={imgRef}
                  onLoad={calculateScroll}
                  initial={{ y: 0 }}
                  animate={{ y: -scrollHeight }}
                  transition={{
                    duration: duration,
                    repeat: Infinity,
                    repeatType: "reverse",
                    ease: "easeInOut",
                  }}
                  className="absolute top-0 left-0 w-full h-auto"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-zinc-600 gap-4">
            <div className="w-20 h-20 rounded-full border-2 border-dashed border-zinc-800 flex items-center justify-center">
              <Monitor size={32} />
            </div>
            <p className="text-lg font-medium">Sube un diseño para previsualizar</p>
          </div>
        )}
      </main>
    </div>
  );
}