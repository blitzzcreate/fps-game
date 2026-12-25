import { Mesh, PlaneGeometry, MeshStandardMaterial, CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
export function create(ctx) {
  if (ctx.headless) return {}; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#d8d2c6'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#b9b1a2'; g.lineWidth = 5; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo((i * 97) % 256, 0); g.lineTo((i * 53 + 40) % 256, 256); g.stroke(); g.beginPath(); g.moveTo(0, (i * 71) % 256); g.lineTo(256, (i * 31 + 60) % 256); g.stroke(); }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(200, 200); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; const m = new Mesh(new PlaneGeometry(3000, 3000), new MeshStandardMaterial({ map: t, roughness: 0.95 })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; ctx.scene.add(m);
  return { update() { t.offset.y = (ctx.convoy.distance / 15) % 1; } };
}
