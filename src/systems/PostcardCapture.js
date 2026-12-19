/** Renders a clean archival Christmas postcard PNG from the live WebGL canvas without preserveDrawingBuffer overhead. */
export function createPostcardCapture({
  canvas,
  renderFrame,
  modalElement,
  getMetadata,
}) {
  const imgEl = modalElement?.querySelector('#winter-postcard-img');
  const downloadBtn = modalElement?.querySelector('#winter-postcard-download');
  const closeBtn = modalElement?.querySelector('#winter-postcard-close');
  let latestDataUrl = '';

  function composePostcardDataUrl() {
    // Synchronously render a fresh frame right before reading the WebGL drawing buffer.
    renderFrame();

    const srcW = canvas.width || 1280;
    const srcH = canvas.height || 800;
    const portrait = srcH > srcW * 1.05;

    const outW = portrait ? 1080 : 1600;
    const outH = portrait ? 1520 : 1140;
    const padX = portrait ? 48 : 56;
    const padTop = portrait ? 52 : 52;
    const footerH = portrait ? 248 : 186;
    const artW = outW - padX * 2;
    const artH = outH - padTop - footerH;

    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext('2d');

    // 1. Deep archival midnight paper matte
    const bg = ctx.createLinearGradient(0, 0, outW, outH);
    bg.addColorStop(0, '#0a1628');
    bg.addColorStop(0.55, '#07101f');
    bg.addColorStop(1, '#0d192b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, outW, outH);

    // Subtle paper warmth vignette
    const glow = ctx.createRadialGradient(outW * 0.5, outH * 0.42, outW * 0.1, outW * 0.5, outH * 0.5, outW * 0.72);
    glow.addColorStop(0, 'rgba(229, 195, 130, 0.06)');
    glow.addColorStop(1, 'rgba(3, 8, 16, 0.36)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, outW, outH);

    // 2. Cover-crop the 3D WebGL frame cleanly into the postcard window
    const srcAspect = srcW / Math.max(1, srcH);
    const dstAspect = artW / Math.max(1, artH);
    let sx = 0, sy = 0, sw = srcW, sh = srcH;
    if (srcAspect > dstAspect) {
      sw = srcH * dstAspect;
      sx = (srcW - sw) * 0.5;
    } else {
      sh = srcW / dstAspect;
      sy = (srcH - sh) * 0.5;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(padX, padTop, artW, artH);
    ctx.clip();
    ctx.drawImage(canvas, sx, sy, sw, sh, padX, padTop, artW, artH);
    ctx.restore();

    // 3. Double hairline champagne-gold archival border around the card & artwork
    ctx.strokeStyle = 'rgba(229, 195, 130, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, outW - 40, outH - 40);

    ctx.strokeStyle = 'rgba(229, 195, 130, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(padX - 1, padTop - 1, artW + 2, artH + 2);

    // Subtle corner star accents
    ctx.fillStyle = 'rgba(240, 209, 146, 0.62)';
    for (const [cx, cy] of [[34, 34], [outW - 34, 34], [34, outH - 34], [outW - 34, outH - 34]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Typography & embossed crimson wax seal in bottom matte
    const meta = getMetadata?.() || {};
    const msg = (meta.message || 'Merry Christmas').trim() || 'Merry Christmas';
    const sig = (meta.signature || '').trim();
    const themeLabel = meta.themeLabel || '极夜蓝调';
    const year = new Date().getFullYear();

    const textCenterX = outW * 0.5;
    const footerTop = padTop + artH;
    const isCJK = /[\u4e00-\u9fff]/.test(msg);
    const titleFont = isCJK
      ? '"Songti SC", "STSong", SimSun, "Noto Serif CJK SC", Georgia, serif'
      : 'Baskerville, "Palatino Linotype", Georgia, "Songti SC", serif';

    let titleSize = portrait ? 48 : 42;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    while (titleSize > 24) {
      ctx.font = `500 ${titleSize}px ${titleFont}`;
      if (ctx.measureText(msg).width <= artW - 220) break;
      titleSize -= 2;
    }

    ctx.fillStyle = '#f2e3c2';
    ctx.fillText(msg, textCenterX, footerTop + (sig ? footerH * 0.34 : footerH * 0.42));

    if (sig) {
      const sigLine = sig.startsWith('—') || sig.startsWith('-') ? sig : `— ${sig} —`;
      ctx.font = `400 ${portrait ? 26 : 23}px "Songti SC", "STSong", Baskerville, Georgia, serif`;
      ctx.fillStyle = 'rgba(232, 214, 178, 0.86)';
      ctx.fillText(sigLine, textCenterX, footerTop + footerH * 0.58);
    }

    ctx.font = `400 ${portrait ? 18 : 16}px "Songti SC", Baskerville, Georgia, serif`;
    ctx.fillStyle = 'rgba(182, 200, 220, 0.58)';
    ctx.fillText(`${themeLabel} · SNOW GLOBE WINTER DREAM · ${year}`, textCenterX, footerTop + footerH * 0.80);

    // Embossed crimson snowflake wax seal at bottom-right
    const sealX = outW - padX - (portrait ? 54 : 62);
    const sealY = footerTop + footerH * 0.50;
    const sealR = portrait ? 34 : 32;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    const sealGrad = ctx.createRadialGradient(sealX - 9, sealY - 9, 4, sealX, sealY, sealR);
    sealGrad.addColorStop(0, '#be2937');
    sealGrad.addColorStop(0.7, '#8c1722');
    sealGrad.addColorStop(1, '#5d0d15');
    ctx.fillStyle = sealGrad;
    ctx.beginPath();
    ctx.arc(sealX, sealY, sealR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(245, 208, 148, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sealX, sealY, sealR - 6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(247, 224, 180, 0.88)';
    ctx.font = `400 ${portrait ? 30 : 28}px Georgia, serif`;
    ctx.fillText('❄', sealX, sealY + 1);

    return out.toDataURL('image/png');
  }

  function close() {
    if (!modalElement) return;
    modalElement.hidden = true;
  }

  function open() {
    latestDataUrl = composePostcardDataUrl();
    if (imgEl) imgEl.src = latestDataUrl;
    if (modalElement) modalElement.hidden = false;
    return latestDataUrl;
  }

  function download() {
    if (!latestDataUrl) return;
    const a = document.createElement('a');
    a.href = latestDataUrl;
    a.download = `snow-globe-postcard-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function handleBackdropClick(e) {
    if (e.target === modalElement) close();
  }

  function handleKeydown(e) {
    if (modalElement && !modalElement.hidden && e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  }

  downloadBtn?.addEventListener('click', download);
  closeBtn?.addEventListener('click', close);
  modalElement?.addEventListener('click', handleBackdropClick);
  if (typeof window !== 'undefined') window.addEventListener('keydown', handleKeydown);

  return {
    capture: open,
    close,
    get isOpen() { return Boolean(modalElement && !modalElement.hidden); },
    dispose() {
      downloadBtn?.removeEventListener('click', download);
      closeBtn?.removeEventListener('click', close);
      modalElement?.removeEventListener('click', handleBackdropClick);
      if (typeof window !== 'undefined') window.removeEventListener('keydown', handleKeydown);
      close();
    },
  };
}
