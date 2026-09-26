import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";


interface SpotlightImageMaskProps {
  imgBottomSrc: string; // Фото с продуктами,где каждый продукт выделен золотой подсветкой. Становится видной при наведении курсора на canvas
  imgTopSrc: string;    // Фото с продуктами и без подсветки. Видно изначально, при наведении становится прозрачным в области курсора с радиусом
  radius?: number;      // Радиус маски. При наведении курсора на canvas с imgBottomSrc и imgTopSrc в заданном радиусе видна нажняя картинка imgBottomSrc, которая плавно переходит по краям в верзнюю imgTopSrc
  followDelay?: number; // Время сглаживания в мс; 0 — без отставания
  className?: string;
}

export function SpotlightImageMask({
  imgBottomSrc,
  imgTopSrc,
  radius = 120,
  followDelay = 140,
  className = "",
}: SpotlightImageMaskProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  
  // Храним глобальные экранные координаты мыши (clientX / clientY)
  const globalMouseRef = useRef<{ x: number; y: number } | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Создаем виртуальный холст в памяти для генерации маски прозрачности
    const offscreenCanvas = document.createElement("canvas");
    const offscreenCtx = offscreenCanvas.getContext("2d");

    let animationFrameId: number;
    let isComponentMounted = true;
    let maskPosition: { x: number; y: number } | null = null;
    let previousFrameTime: number | null = null;

    const imgBottom = new Image();
    const imgTop = new Image();
    imgBottom.src = imgBottomSrc;
    imgTop.src = imgTopSrc;

    let loadedCount = 0;
    const handleImageLoad = () => {
      loadedCount++;
      if (loadedCount === 2 && isComponentMounted) {
        setIsLoaded(true);
        resizeCanvas();
        draw();
      }
    };

    imgBottom.onload = handleImageLoad;
    imgTop.onload = handleImageLoad;

    // Автоматический ресайз Canvas под высоту окна, как в Hero
    const resizeCanvas = () => {
      if (!canvas || !container || imgTop.width === 0) return;

      const dpr = window.devicePixelRatio || 1;
      const height = window.innerHeight;
      const width = height * (imgTop.width / imgTop.height);

      canvas.width = width * dpr;
      canvas.height = height * dpr;

      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const resizeObserver = new ResizeObserver(() => {
      resizeCanvas();
    });
    resizeObserver.observe(container);

    // ГЛОБАЛЬНЫЕ обработчики мыши (навешены на window)
    const handleGlobalMouseMove = (e: MouseEvent) => {
      globalMouseRef.current = { x: e.clientX, y: e.clientY };
    };

    const handleGlobalMouseLeave = () => {
      globalMouseRef.current = null;
      maskPosition = null;
    };

    window.addEventListener("mousemove", handleGlobalMouseMove);
    document.addEventListener("mouseleave", handleGlobalMouseLeave);

    // Главный цикл отрисовки
    const draw = (time = performance.now()) => {
        if (!canvas || !ctx || !offscreenCtx) return;

        const deltaTime = previousFrameTime === null ? 0 : time - previousFrameTime;
        previousFrameTime = time;
        const dpr = window.devicePixelRatio || 1;
        const displayWidth = canvas.width / dpr;
        const displayHeight = canvas.height / dpr;

        // 1. Очищаем основной холст
        ctx.clearRect(0, 0, displayWidth, displayHeight);

        // 2. Рисуем базовую верхнюю (чёрно-белую) картинку
        ctx.drawImage(imgTop, 0, 0, displayWidth, displayHeight);

        // 3. Подготавливаем размеры виртуального холста
        offscreenCanvas.width = canvas.width;
        offscreenCanvas.height = canvas.height;
        
        offscreenCtx.setTransform(1, 0, 0, 1, 0, 0);
        offscreenCtx.scale(dpr, dpr);
        offscreenCtx.clearRect(0, 0, displayWidth, displayHeight);

        // 4. На виртуальном холсте рисуем нижнюю (цветную) картинку
        offscreenCtx.drawImage(imgBottom, 0, 0, displayWidth, displayHeight);

        // 5. Включаем режим трафарета прозрачности
        offscreenCtx.globalCompositeOperation = "destination-in";

        // Плавно приближаем маску к курсору; скорость не зависит от частоты кадров.
        const rect = canvas.getBoundingClientRect();
        const mouse = globalMouseRef.current;
        if (mouse) {
          const target = { x: mouse.x - rect.left, y: mouse.y - rect.top };
          if (!maskPosition) {
            maskPosition = target;
          } else {
            const alpha = followDelay > 0 ? 1 - Math.exp(-deltaTime / followDelay) : 1;
            maskPosition.x += (target.x - maskPosition.x) * alpha;
            maskPosition.y += (target.y - maskPosition.y) * alpha;
          }
        }
        const localX = maskPosition?.x ?? -radius * 2;
        const localY = maskPosition?.y ?? -radius * 2;

        // 6. Создаем радиальный градиент прозрачности (Альфа-канал)
        const gradient = offscreenCtx.createRadialGradient(localX, localY, 0, localX, localY, radius);

        gradient.addColorStop(0, "rgba(0, 0, 0, 1)");       
        gradient.addColorStop(0.65, "rgba(0, 0, 0, 1)");
        gradient.addColorStop(1, "rgba(0, 0, 0, 0)");       

        // Наносим градиент поверх цветного кадра на черновике
        offscreenCtx.fillStyle = gradient;
        offscreenCtx.beginPath();
        offscreenCtx.arc(localX, localY, radius, 0, Math.PI * 2);
        offscreenCtx.fill();

        // 7. Отрисовываем получившийся мягкий цветной круг поверх чёрно-белого фона
        ctx.drawImage(offscreenCanvas, 0, 0, displayWidth, displayHeight);

        animationFrameId = requestAnimationFrame(draw);
    };

    return () => {
      isComponentMounted = false;
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      window.removeEventListener("mousemove", handleGlobalMouseMove);
      document.removeEventListener("mouseleave", handleGlobalMouseLeave);
      imgBottom.onload = null;
      imgTop.onload = null;
    };
  }, [imgBottomSrc, imgTopSrc, radius, followDelay]);

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.9, delay: 0.2 }}
      className={`relative w-full overflow-hidden ${className}`}
      style={{
        height: "100vh",
        minHeight: "100vh",
        border: "1px solid var(--mito-hairline)",
        backgroundColor: "var(--mito-black)",
        borderRadius: 0,
      }}
    >
      {/* Сanvas теперь плавно реагирует на мышь, даже если она перекрыта другими DOM-элементами */}
      <motion.canvas
        ref={canvasRef}
        animate={{ opacity: isLoaded ? 1 : 0 }}
        transition={{ duration: 0.4 }}
        // Центрируем даже тогда, когда холст шире контейнера; края обрезает overflow-hidden.
        className="absolute left-1/2 top-0 block h-full w-auto max-w-none -translate-x-1/2"
      />
      
      {/* Skeleton-заглушка на время загрузки */}
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center animate-pulse bg-[var(--mito-black)]">
          <div className="h-2 w-2 rounded-full bg-[var(--mito-gold-soft)]" />
        </div>
      )}
    </motion.div>
  );
}
