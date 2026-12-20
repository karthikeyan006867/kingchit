import * as THREE from 'three';
import { ROLE_DEFS, getRolePoints } from '../game/roles';
import { PointPresetId, RoleId } from '../game/types';

function configureColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createWalnutWoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#5a3520');
  grad.addColorStop(0.6, '#3f2214');
  grad.addColorStop(1, '#28150c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Concentric wood grain streaks
  for (let i = 0; i < 180; i++) {
    const r = (i / 180) * size * 0.55;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(20, 9, 4, 0.25)' : 'rgba(130, 82, 48, 0.14)';
    ctx.lineWidth = 1 + (i % 4) * 0.6;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.15) {
      const wobble = Math.sin(a * 6 + i * 0.2) * 3.5 + Math.cos(a * 11 - i * 0.1) * 1.5;
      const x = size / 2 + Math.cos(a) * (r + wobble);
      const y = size / 2 + Math.sin(a) * (r + wobble);
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Brass inlay ring near rim
  ctx.strokeStyle = 'rgba(218, 174, 86, 0.75)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.455, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(235, 198, 118, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.432, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle decorative brass diamonds around rim
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const dx = size / 2 + Math.cos(angle) * size * 0.443;
    const dy = size / 2 + Math.sin(angle) * size * 0.443;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(angle);
    ctx.fillStyle = '#d9ac56';
    ctx.beginPath();
    ctx.moveTo(4.5, 0);
    ctx.lineTo(0, 3);
    ctx.lineTo(-4.5, 0);
    ctx.lineTo(0, -3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createVelvetClothTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;
  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.5);
  grad.addColorStop(0, '#852231');
  grad.addColorStop(0.58, '#5f1521');
  grad.addColorStop(1, '#390b13');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Fine woven velvet noise
  for (let i = 0; i < 2800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,210,180,0.03)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Ornate Mughal gold mandala in center
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(222, 178, 92, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 195, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(222, 178, 92, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 180, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 82, 0, Math.PI * 2);
  ctx.stroke();

  // 12 lotus petals
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = 'rgba(228, 186, 98, 0.28)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.quadraticCurveTo(22, -135, 0, -172);
    ctx.quadraticCurveTo(-22, -135, 0, -82);
    ctx.stroke();

    ctx.fillStyle = 'rgba(228, 186, 98, 0.35)';
    ctx.beginPath();
    ctx.arc(0, -187, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Inner compass star
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(228, 186, 98, 0.32)' : 'rgba(228, 186, 98, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, -68);
    ctx.lineTo(11, -18);
    ctx.lineTo(0, 0);
    ctx.lineTo(-11, -18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createCarpetTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#2a1622';
  ctx.fillRect(0, 0, size, size);

  const rings = [
    { r: 248, color: '#6b2332' },
    { r: 226, color: '#d4a24c' },
    { r: 218, color: '#1e1629' },
    { r: 192, color: '#5c1e2b' },
    { r: 145, color: '#271a30' },
    { r: 100, color: '#6e2836' },
  ];
  rings.forEach(({ r, color }) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Radial ornamental motifs
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const x = cx + Math.cos(a) * 204;
    const y = cy + Math.sin(a) * 204;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(220, 174, 86, 0.72)' : 'rgba(195, 118, 72, 0.52)';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(0, 5);
    ctx.lineTo(-8, 0);
    ctx.lineTo(0, -5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.strokeStyle = 'rgba(222, 178, 92, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(100, 0);
    ctx.quadraticCurveTo(145, 18, 190, 0);
    ctx.stroke();
    ctx.restore();
  }

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createMarbleFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b141e';
  ctx.fillRect(0, 0, size, size);

  // Subtle checkerboard stone tiles
  const half = size / 2;
  ctx.fillStyle = '#241a27';
  ctx.fillRect(0, 0, half, half);
  ctx.fillRect(half, half, half, half);

  ctx.strokeStyle = 'rgba(212, 162, 76, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);
  ctx.beginPath();
  ctx.moveTo(half, 0);
  ctx.lineTo(half, size);
  ctx.moveTo(0, half);
  ctx.lineTo(size, half);
  ctx.stroke();

  // Soft stone veining
  for (let i = 0; i < 12; i++) {
    ctx.strokeStyle = 'rgba(255, 232, 200, 0.035)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    let x = Math.random() * size;
    let y = Math.random() * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (Math.random() - 0.5) * 70;
      y += (Math.random() - 0.5) * 70;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  return configureColorTexture(canvas, maxAnisotropy, 10, 10);
}

export function createChitOutsideTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#f5ebd3');
  grad.addColorStop(0.5, '#ede0c1');
  grad.addColorStop(1, '#dfd0aa');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Paper fibers
  for (let i = 0; i < 550; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(130,98,55,0.06)' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 3, 1);
  }

  // Border frame
  ctx.strokeStyle = 'rgba(155, 112, 46, 0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = 'rgba(155, 112, 46, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Subtle folded crease lines
  ctx.strokeStyle = 'rgba(110, 82, 42, 0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.stroke();

  // Crimson wax seal in center
  ctx.fillStyle = '#922230';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#62141f';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.strokeStyle = '#e3bc68';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 23, 0, Math.PI * 2);
  ctx.stroke();

  // Mini crown glyph in wax seal
  ctx.fillStyle = '#ecc878';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 12, h / 2 + 7);
  ctx.lineTo(w / 2 - 10, h / 2 - 5);
  ctx.lineTo(w / 2 - 4, h / 2 + 1);
  ctx.lineTo(w / 2, h / 2 - 9);
  ctx.lineTo(w / 2 + 4, h / 2 + 1);
  ctx.lineTo(w / 2 + 10, h / 2 - 5);
  ctx.lineTo(w / 2 + 12, h / 2 + 7);
  ctx.closePath();
  ctx.fill();

  return configureColorTexture(canvas, maxAnisotropy);
}

function drawRoleEmblem(ctx: CanvasRenderingContext2D, roleId: RoleId, cx: number, cy: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';

  if (roleId === 'king') {
    ctx.beginPath();
    ctx.moveTo(-28, 18);
    ctx.lineTo(-24, -12);
    ctx.lineTo(-10, 4);
    ctx.lineTo(0, -22);
    ctx.lineTo(10, 4);
    ctx.lineTo(24, -12);
    ctx.lineTo(28, 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-30, 22, 60, 7);
  } else if (roleId === 'queen') {
    ctx.beginPath();
    ctx.moveTo(-24, 18);
    ctx.lineTo(-20, -6);
    ctx.lineTo(-9, 6);
    ctx.lineTo(0, -20);
    ctx.lineTo(9, 6);
    ctx.lineTo(20, -6);
    ctx.lineTo(24, 18);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -24, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-20, -10, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(20, -10, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (roleId === 'minister') {
    // Scroll & quill diamond
    ctx.strokeRect(-22, -22, 44, 44);
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 16);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.fill();
  } else if (roleId === 'police') {
    // Shield emblem
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(24, -14);
    ctx.lineTo(20, 10);
    ctx.quadraticCurveTo(0, 28, 0, 28);
    ctx.quadraticCurveTo(0, 28, -20, 10);
    ctx.lineTo(-24, -14);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -1, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (roleId === 'thief') {
    // Domino mask
    ctx.beginPath();
    ctx.ellipse(-14, 0, 14, 9, -0.1, 0, Math.PI * 2);
    ctx.ellipse(14, 0, 14, 9, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-10, -4, 20, 8);
    ctx.fillStyle = '#f5ebd3';
    ctx.beginPath();
    ctx.ellipse(-13, 0, 5.5, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(13, 0, 5.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (roleId === 'judge') {
    // Balance scales
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(0, 20);
    ctx.moveTo(-24, -12);
    ctx.lineTo(24, -12);
    ctx.moveTo(-20, 20);
    ctx.lineTo(20, 20);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-22, 4, 8, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(22, 4, 8, 0, Math.PI);
    ctx.stroke();
  } else if (roleId === 'doctor') {
    ctx.fillRect(-7, -22, 14, 44);
    ctx.fillRect(-22, -7, 44, 14);
  } else {
    // Crossed sword / spear
    ctx.beginPath();
    ctx.moveTo(-20, 20);
    ctx.lineTo(20, -20);
    ctx.moveTo(20, 20);
    ctx.lineTo(-20, -20);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function createChitInsideTexture(
  roleId: RoleId,
  preset: PointPresetId,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const def = ROLE_DEFS[roleId];
  const points = getRolePoints(roleId, preset);
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8f0dc';
  ctx.fillRect(0, 0, w, h);

  // Subtle parchment shading
  const g = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.65);
  g.addColorStop(0, 'rgba(255,252,240,0.6)');
  g.addColorStop(1, 'rgba(195,168,120,0.32)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Colored frame
  ctx.strokeStyle = def.accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.strokeStyle = 'rgba(60, 42, 22, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  drawRoleEmblem(ctx, roleId, w / 2, 74, def.accentHex);

  // Role name
  ctx.fillStyle = '#241812';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(def.englishName.toUpperCase(), w / 2, 148);

  // Traditional name
  ctx.fillStyle = def.accentHex;
  ctx.font = '600 22px sans-serif';
  ctx.fillText(def.traditionalName, w / 2, 178);

  // Points
  ctx.fillStyle = '#2d2018';
  ctx.font = 'bold 32px monospace';
  ctx.fillText(points.toLocaleString(), w / 2, 222);

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
