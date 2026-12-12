import * as THREE from 'three';
import { TEAM_COLORS } from './rules';
import type { ArenaObstacle, StageSpec, TeamId, WeaponId } from './types';

function makeWoodParquetTexture(maxAnisotropy: number, repeatX = 6, repeatY = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d6a46f';
  ctx.fillRect(0, 0, 512, 512);

  const plankW = 64;
  const plankH = 128;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      const x = col * plankW;
      const y = row * plankH + (col % 2 === 0 ? 0 : plankH * 0.5);
      const tone = 195 + ((row * 7 + col * 13) % 28);
      ctx.fillStyle = `rgb(${tone}, ${Math.round(tone * 0.73)}, ${Math.round(tone * 0.45)})`;
      ctx.fillRect(x + 1, y % 512, plankW - 2, plankH - 2);

      ctx.strokeStyle = 'rgba(110, 65, 25, 0.14)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 5; g++) {
        ctx.beginPath();
        ctx.moveTo(x + 8 + g * 11, y % 512);
        ctx.lineTo(x + 10 + g * 11, (y % 512) + plankH);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeCourtyardTileTexture(maxAnisotropy: number, repeatX = 6, repeatY = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ddd7cb';
  ctx.fillRect(0, 0, 512, 512);

  const size = 64;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const isAccent = (x + y) % 2 === 0;
      ctx.fillStyle = isAccent ? '#efe8da' : '#d2c6b2';
      ctx.fillRect(x * size + 2, y * size + 2, size - 4, size - 4);
      if ((x === 3 || x === 4) && (y === 3 || y === 4)) {
        ctx.fillStyle = '#c48d5e';
        ctx.fillRect(x * size + 2, y * size + 2, size - 4, size - 4);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeGymCourtTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#dfb172';
  ctx.fillRect(0, 0, 1024, 768);

  // Subtle planks
  for (let y = 0; y < 768; y += 24) {
    ctx.fillStyle = y % 48 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(130,80,30,0.05)';
    ctx.fillRect(0, y, 1024, 12);
  }

  // Painted court border & lanes (classic school green/white court)
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(48, 48, 928, 672);

  // Center line & circle
  ctx.beginPath();
  ctx.moveTo(512, 48);
  ctx.lineTo(512, 720);
  ctx.stroke();

  ctx.fillStyle = 'rgba(42, 157, 143, 0.25)';
  ctx.beginPath();
  ctx.arc(512, 384, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Key areas & 3-pt arcs
  ctx.fillStyle = 'rgba(42, 157, 143, 0.22)';
  ctx.fillRect(48, 284, 175, 200);
  ctx.strokeRect(48, 284, 175, 200);
  ctx.fillRect(801, 284, 175, 200);
  ctx.strokeRect(801, 284, 175, 200);

  ctx.beginPath();
  ctx.arc(105, 384, 210, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(919, 384, 210, Math.PI * 0.55, Math.PI * 1.45);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeGroundsTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  // Lush athletic field grass + clay court overlay
  ctx.fillStyle = '#71b35d';
  ctx.fillRect(0, 0, 1024, 768);
  for (let x = 0; x < 1024; x += 64) {
    if ((x / 64) % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(x, 0, 64, 768);
    }
  }

  // Two clay/omni tennis courts centered north & south
  const drawCourt = (cy: number) => {
    ctx.fillStyle = '#d49a6a';
    ctx.fillRect(280, cy - 125, 464, 250);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(305, cy - 102, 414, 204);
    ctx.beginPath();
    ctx.moveTo(512, cy - 102);
    ctx.lineTo(512, cy + 102);
    ctx.moveTo(395, cy - 72);
    ctx.lineTo(629, cy - 72);
    ctx.moveTo(395, cy + 72);
    ctx.lineTo(629, cy + 72);
    ctx.moveTo(305, cy - 72);
    ctx.lineTo(719, cy - 72);
    ctx.moveTo(305, cy + 72);
    ctx.lineTo(719, cy + 72);
    ctx.stroke();
  };
  drawCourt(215);
  drawCourt(553);

  // Chalk running track / baseball diamond circle in center
  ctx.fillStyle = '#c88c58';
  ctx.beginPath();
  ctx.arc(512, 384, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeMegaCampusFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  // Helper to convert world (x in [-54, 54], z in [-40, 40]) to canvas coords
  const wx = (x: number) => ((x + 54) / 108) * 1024;
  const wz = (z: number) => ((z + 40) / 80) * 768;
  const rect = (x1: number, z1: number, x2: number, z2: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(wx(x1), wz(z1), wx(x2) - wx(x1), wz(z2) - wz(z1));
  };

  // Base Courtyard Stone Tiles (中庭・交流館・連絡通路)
  rect(-54, -40, 54, 40, '#e3dccb');
  ctx.strokeStyle = 'rgba(130, 118, 98, 0.18)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1024; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 768);
    ctx.stroke();
  }
  for (let y = 0; y <= 768; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // 第1グラウンド＆テニスコート (North-West: x [-54, 16], z [-40, -21])
  rect(-54, -40, 16, -21, '#73b55f');
  ctx.fillStyle = '#d49a6a';
  ctx.fillRect(wx(-4), wz(-37), wx(12) - wx(-4), wz(-23) - wz(-37));
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(wx(-2.5), wz(-35.5), wx(10.5) - wx(-2.5), wz(-24.5) - wz(-35.5));
  ctx.beginPath();
  ctx.arc(wx(-24), wz(-29), 42, 0, Math.PI * 2);
  ctx.stroke();

  // カフェテリアテラス (x [-26, 15], z [-21, -13])
  rect(-26, -21, 15, -13, '#ead6ba');

  // 中央棟・図書室・美術室 (West-South: x [-51, -14], z [-7, 20])
  rect(-51, -7, -14, 20, '#d8a66e');
  ctx.fillStyle = 'rgba(58, 110, 124, 0.25)';
  ctx.fillRect(wx(-50), wz(4), wx(-14) - wx(-50), wz(9) - wz(4));

  // 中学棟 (South: x [-34, 8], z [22, 39])
  rect(-34, 22, 8, 39, '#e2be8a');
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(wx(-33), wz(29), wx(7) - wx(-33), wz(33) - wz(29));

  // 高校棟 (East: x [18, 52], z [-4, 34])
  rect(18, -4, 52, 34, '#d19e66');
  ctx.fillStyle = 'rgba(58, 110, 124, 0.22)';
  ctx.fillRect(wx(20), wz(11), wx(50) - wx(20), wz(16) - wz(11));

  // 大体育館 (North-East: x [16, 52], z [-39, -12])
  rect(16, -39, 52, -12, '#e2b77a');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(wx(19), wz(-36), wx(49) - wx(19), wz(-15) - wz(-36));
  ctx.beginPath();
  ctx.arc(wx(34), wz(-25.5), 32, 0, Math.PI * 2);
  ctx.stroke();

  // Paved walkways connecting all buildings cleanly
  ctx.fillStyle = '#c5ccd4';
  ctx.fillRect(wx(-15), wz(-13), wx(-12) - wx(-15), wz(23) - wz(-13));
  ctx.fillRect(wx(15), wz(-13), wx(18.5) - wx(15), wz(30) - wz(-13));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeFacadeWindowTexture(maxAnisotropy: number, wallColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 124, 512, 14);

  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      const wx = 18 + c * 62;
      const wy = 28 + r * 124;
      ctx.fillStyle = '#334e68';
      ctx.fillRect(wx, wy, 44, 72);
      ctx.fillStyle = '#9fd3f5';
      ctx.fillRect(wx + 4, wy + 4, 36, 64);
      ctx.fillStyle = '#f0f4f8';
      ctx.fillRect(wx + 20, wy + 4, 3, 64);
      ctx.fillRect(wx + 4, wy + 34, 36, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeSignSprite(text: string, accentHex = '#ff5a1f'): { sprite: THREE.Sprite; tex: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#102033';
  ctx.beginPath();
  ctx.roundRect(10, 14, 492, 84, 20);
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  let fontPx = 36;
  ctx.font = `bold ${fontPx}px "Mochiy Pop One", sans-serif`;
  while (fontPx > 20 && ctx.measureText(text).width > 450) {
    fontPx -= 2;
    ctx.font = `bold ${fontPx}px "Mochiy Pop One", sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 58, 456);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(7.2, 1.58, 1);
  return { sprite, tex };
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(16, 28, 42, 0.55)');
  grad.addColorStop(0.55, 'rgba(16, 28, 42, 0.22)');
  grad.addColorStop(1, 'rgba(16, 28, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

interface MatSpec {
  color: number;
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  depthWrite?: boolean;
  side?: THREE.Side;
  map?: THREE.Texture;
}

function createStageMaterial(simpleRendering: boolean, spec: MatSpec): THREE.Material {
  const transparent = spec.transparent ?? false;
  if (simpleRendering) {
    return new THREE.MeshLambertMaterial({
      color: spec.color,
      ...(spec.map ? { map: spec.map } : {}),
      transparent,
      opacity: spec.opacity ?? 1,
      depthWrite: spec.depthWrite ?? true,
      side: spec.side ?? THREE.FrontSide,
    });
  }
  return new THREE.MeshStandardMaterial({
    color: spec.color,
    ...(spec.map ? { map: spec.map } : {}),
    roughness: spec.roughness ?? 0.7,
    metalness: spec.metalness ?? 0.04,
    transparent,
    opacity: spec.opacity ?? 1,
    depthWrite: spec.depthWrite ?? true,
    side: spec.side ?? THREE.FrontSide,
  });
}

class StageMaterialCache {
  private map = new Map<string, THREE.Material>();
  constructor(private simpleRendering: boolean) {}

  get(key: string, spec: MatSpec): THREE.Material {
    let mat = this.map.get(key);
    if (!mat) {
      mat = createStageMaterial(this.simpleRendering, spec);
      this.map.set(key, mat);
    }
    return mat;
  }
}

function buildObstacleGroup(
  obs: ArenaObstacle,
  shadowsEnabled: boolean,
  simpleRendering: boolean,
  mats: StageMaterialCache,
): THREE.Group {
  const group = new THREE.Group();
  const baseY = obs.baseY ?? 0;
  const localH = Math.max(0.2, obs.height - baseY);
  group.position.set(obs.x, baseY, obs.z);

  const woodMat = mats.get('wood', { color: 0xc58b4e, roughness: 0.72, metalness: 0.04 });
  const darkWoodMat = mats.get('darkWood', { color: 0x7c4f2b, roughness: 0.78, metalness: 0.05 });
  const metalMat = mats.get('metal', { color: 0x6c7a89, roughness: 0.28, metalness: 0.75 });
  const creamMat = mats.get('cream', { color: 0xf4efe6, roughness: 0.65, metalness: 0.02 });

  if (obs.kind === 'stairs') {
    const steps = 10;
    const isAlongX = obs.slopeDir === 'px' || obs.slopeDir === 'nx';
    const stepH = localH / steps;
    const stepLen = (isAlongX ? obs.width : obs.depth) / steps;
    const stairStepMat = mats.get('stairStep', { color: 0xd9c2a3, roughness: 0.76 });
    const stairNoseMat = mats.get('stairNose', { color: 0xf4a261, roughness: 0.48 });

    for (let s = 0; s < steps; s++) {
      const h = stepH * (s + 1);
      const fracPos = -0.5 + (s + 0.5) / steps;
      const dirSign = obs.slopeDir === 'nx' || obs.slopeDir === 'nz' ? -1 : 1;
      const offset = fracPos * (isAlongX ? obs.width : obs.depth) * dirSign;

      // Exact stepLen width/depth (zero overlap between adjacent steps so side triangles never Z-fight)
      const treadW = isAlongX ? stepLen : obs.width * 0.92;
      const treadD = isAlongX ? obs.depth * 0.92 : stepLen;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(treadW, h, treadD), stairStepMat);
      tread.position.set(isAlongX ? offset : 0, h * 0.5, isAlongX ? 0 : offset);
      group.add(tread);

      const nose = new THREE.Mesh(
        new THREE.BoxGeometry(isAlongX ? stepLen * 0.24 : treadW * 0.98, 0.036, isAlongX ? treadD * 0.98 : stepLen * 0.24),
        stairNoseMat,
      );
      nose.position.set(isAlongX ? offset : 0, h + 0.018, isAlongX ? 0 : offset);
      group.add(nose);
    }

    // Side stringer handrails
    const railSideMat = mats.get('railSide', { color: 0x2b3a4a, roughness: 0.4, metalness: 0.45 });
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(
          isAlongX ? obs.width : 0.16,
          0.16,
          isAlongX ? 0.16 : obs.depth,
        ),
        railSideMat,
      );
      const angle = Math.atan2(localH, isAlongX ? obs.width : obs.depth);
      const slopeSign = obs.slopeDir === 'nx' || obs.slopeDir === 'nz' ? -1 : 1;
      if (isAlongX) {
        rail.position.set(0, localH * 0.5 + 0.65, side * (obs.depth * 0.48));
        rail.rotation.z = angle * slopeSign;
      } else {
        rail.position.set(side * (obs.width * 0.48), localH * 0.5 + 0.65, 0);
        rail.rotation.x = -angle * slopeSign;
      }
      group.add(rail);
    }
  } else if (obs.kind === 'upper_floor') {
    const slabH = Math.max(0.12, localH - 0.08);
    // Upper floor slabs/decks own unique materials per deck so local ceiling fade stays isolated
    const slabMat = createStageMaterial(simpleRendering, { color: 0x3b4d63, roughness: 0.62, metalness: 0.06 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(obs.width, slabH, obs.depth), slabMat);
    slab.position.y = slabH * 0.5;
    group.add(slab);

    const deckMat = createStageMaterial(simpleRendering, { color: 0xe6dac6, roughness: 0.72, metalness: 0.03 });
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width, 0.08, obs.depth),
      deckMat,
    );
    trim.position.y = localH - 0.04;
    group.add(trim);
    group.userData.ceilingMaterials = [slabMat, deckMat];

    // Subtle structural pillars at extreme corners extending down to 1F ground (purely decorative)
    if (baseY >= 2.0 && obs.width >= 6 && obs.depth >= 6) {
      const pillarH = baseY;
      const pillarGeo = new THREE.CylinderGeometry(0.18, 0.2, pillarH, 10);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const col = new THREE.Mesh(pillarGeo, metalMat);
          col.position.set(sx * (obs.width * 0.46), -pillarH * 0.5, sz * (obs.depth * 0.46));
          group.add(col);
        }
      }
    }
  } else if (obs.kind === 'desk') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(obs.width, 0.14, obs.depth), woodMat);
    top.position.y = localH - 0.07;
    group.add(top);

    const legGeo = new THREE.CylinderGeometry(0.06, 0.06, Math.max(0.2, localH - 0.14), 8);
    const lx = obs.width * 0.42;
    const lz = obs.depth * 0.38;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, metalMat);
        leg.position.set(sx * lx, Math.max(0.1, (localH - 0.14) * 0.5), sz * lz);
        group.add(leg);
      }
    }

    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.72), creamMat);
    pad.position.set(-0.55, localH + 0.03, 0.1);
    pad.rotation.y = 0.15;
    group.add(pad);

    const bucket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.16, 0.3, 10),
      mats.get('deskBucket', { color: 0xffb703, roughness: 0.3, metalness: 0.2 }),
    );
    bucket.position.set(0.75, localH + 0.15, -0.15);
    group.add(bucket);
  } else if (obs.kind === 'easel') {
    const legGeo = new THREE.BoxGeometry(0.11, 1.85, 0.11);
    const legL = new THREE.Mesh(legGeo, darkWoodMat);
    legL.position.set(-0.42, 0.9, 0.12);
    legL.rotation.z = -0.14;
    legL.rotation.x = -0.1;
    group.add(legL);

    const legR = new THREE.Mesh(legGeo, darkWoodMat);
    legR.position.set(0.42, 0.9, 0.12);
    legR.rotation.z = 0.14;
    legR.rotation.x = -0.1;
    group.add(legR);

    const backLeg = new THREE.Mesh(legGeo, darkWoodMat);
    backLeg.position.set(0, 0.85, -0.34);
    backLeg.rotation.x = 0.34;
    group.add(backLeg);

    const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.18), woodMat);
    ledge.position.set(0, 0.78, 0.18);
    group.add(ledge);

    const canvasMesh = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.95, 0.08), creamMat);
    canvasMesh.position.set(0, 1.28, 0.14);
    canvasMesh.rotation.x = -0.12;
    group.add(canvasMesh);

    const artBlob = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.55, 0.105),
      mats.get('artBlob', { color: 0xfb8500, roughness: 0.4 }),
    );
    artBlob.position.set(0, 1.3, 0.145);
    artBlob.rotation.x = -0.12;
    group.add(artBlob);
  } else if (obs.kind === 'tobibako') {
    const tiers = 5;
    const tierH = (localH - 0.22) / tiers;
    const tobiA = mats.get('tobiA', { color: 0xd49a5a, roughness: 0.74 });
    const tobiB = mats.get('tobiB', { color: 0xc08245, roughness: 0.74 });
    for (let i = 0; i < tiers; i++) {
      const frac = 1 - i * 0.08;
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(obs.width * frac, tierH - 0.015, obs.depth * frac),
        i % 2 === 0 ? tobiA : tobiB,
      );
      tier.position.y = tierH * (i + 0.5);
      group.add(tier);
    }
    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width * 0.62, 0.22, obs.depth * 0.62),
      mats.get('tobiCushion', { color: 0xe63946, roughness: 0.55 }),
    );
    cushion.position.y = localH - 0.11;
    group.add(cushion);
  } else if (obs.kind === 'bench') {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width, 0.42, obs.depth),
      mats.get('benchBase', { color: 0x9fa8b2, roughness: 0.85 }),
    );
    base.position.y = 0.21;
    group.add(base);

    for (let i = -1; i <= 1; i++) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(obs.width + 0.08, 0.09, obs.depth * 0.25),
        woodMat,
      );
      slat.position.set(0, 0.48, i * obs.depth * 0.32);
      group.add(slat);
    }
    const shrub = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.36, simpleRendering ? 0 : 1),
      mats.get('shrub', { color: 0x4ea854, roughness: 0.85 }),
    );
    shrub.position.set(obs.width * 0.34, 0.7, 0);
    group.add(shrub);
  } else if (obs.kind === 'pillar') {
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width, 0.45, obs.depth),
      mats.get('pillarPlinth', { color: 0x8d99ae, roughness: 0.85 }),
    );
    plinth.position.y = 0.225;
    group.add(plinth);
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width * 0.84, Math.max(0.4, localH - 0.75), obs.depth * 0.84),
      creamMat,
    );
    shaft.position.y = 0.45 + Math.max(0.4, localH - 0.75) * 0.5;
    group.add(shaft);
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width * 1.04, 0.3, obs.depth * 1.04),
      mats.get('pillarCap', { color: 0xd97742, roughness: 0.6 }),
    );
    cap.position.y = localH - 0.15;
    group.add(cap);
  } else if (obs.kind === 'blackboard') {
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width * 0.9, localH, obs.depth),
      woodMat,
    );
    frame.position.y = localH * 0.5;
    group.add(frame);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width + 0.05, localH * 0.72, obs.depth * 0.92),
      mats.get('blackboard', { color: 0x1d4d3a, roughness: 0.82 }),
    );
    board.position.y = localH * 0.58;
    group.add(board);

    const chalkLedge = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width + 0.22, 0.09, obs.depth * 0.95),
      metalMat,
    );
    chalkLedge.position.y = localH * 0.22;
    group.add(chalkLedge);
  } else if (obs.kind === 'locker') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width, localH, obs.depth),
      mats.get('lockerBody', { color: 0x718096, roughness: 0.52, metalness: 0.35 }),
    );
    body.position.y = localH * 0.5;
    group.add(body);

    const doorA = mats.get('lockerDoorA', { color: 0xa0aec0, roughness: 0.45, metalness: 0.3 });
    const doorB = mats.get('lockerDoorB', { color: 0x90a0b5, roughness: 0.45, metalness: 0.3 });
    const count = Math.max(3, Math.round(obs.width / 0.95));
    const doorW = (obs.width - 0.25) / count;
    const doorGeo = new THREE.BoxGeometry(doorW * 0.88, localH * 0.84, obs.depth + 0.04);
    for (let i = 0; i < count; i++) {
      const door = new THREE.Mesh(doorGeo, i % 2 === 0 ? doorA : doorB);
      door.position.set(-obs.width * 0.5 + 0.125 + doorW * (i + 0.5), localH * 0.5, 0);
      group.add(door);
    }
  } else if (obs.kind === 'goal') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, localH - 0.5, 10), metalMat);
    pole.position.set(0, (localH - 0.5) * 0.5, 0);
    group.add(pole);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 1.35, 2.0),
      mats.get('goalBoard', { color: 0xffffff, roughness: 0.25 }),
    );
    board.position.set(obs.x < 0 ? 0.35 : -0.35, localH - 0.75, 0);
    group.add(board);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.045, 8, 18),
      mats.get('goalRim', { color: 0xff5a1f, roughness: 0.35 }),
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(obs.x < 0 ? 0.85 : -0.85, localH - 1.12, 0);
    group.add(rim);
  } else if (obs.kind === 'bleacher') {
    const steps = 3;
    const stepH = localH / steps;
    const stepD = obs.depth / steps;
    const bleacherBlue = mats.get('bleacherBlue', { color: 0x3f6ea6, roughness: 0.58 });
    for (let s = 0; s < steps; s++) {
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(obs.width, stepH * (s + 1), stepD),
        s % 2 === 0 ? woodMat : bleacherBlue,
      );
      bench.position.set(0, (stepH * (s + 1)) * 0.5, -obs.depth * 0.5 + stepD * (s + 0.5));
      group.add(bench);
    }
  } else if (obs.kind === 'cafetable') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, localH - 0.14, 10), metalMat);
    stem.position.y = (localH - 0.14) * 0.5;
    group.add(stem);

    const top = new THREE.Mesh(new THREE.CylinderGeometry(obs.width * 0.52, obs.width * 0.52, 0.14, 14), creamMat);
    top.position.y = localH - 0.07;
    group.add(top);

    const paraPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 8), metalMat);
    paraPole.position.y = localH + 1.15;
    group.add(paraPole);

    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(obs.width * 0.72, 0.65, 8),
      mats.get(obs.x < 0 ? 'canopyOrange' : 'canopyTeal', {
        color: obs.x < 0 ? 0xff7b39 : 0x2ec4b6,
        roughness: 0.6,
      }),
    );
    canopy.position.y = localH + 2.25;
    group.add(canopy);
  } else if (obs.kind === 'net') {
    const postGeo = new THREE.CylinderGeometry(0.08, 0.1, localH + 0.1, 8);
    const postN = new THREE.Mesh(postGeo, metalMat);
    postN.position.set(0, (localH + 0.1) * 0.5, -obs.depth * 0.48);
    group.add(postN);
    const postS = new THREE.Mesh(postGeo, metalMat);
    postS.position.set(0, (localH + 0.1) * 0.5, obs.depth * 0.48);
    group.add(postS);

    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, obs.depth), creamMat);
    tape.position.y = localH - 0.06;
    group.add(tape);

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, localH - 0.25, obs.depth * 0.96),
      mats.get('netMesh', { color: 0x1e293b, transparent: true, opacity: 0.62, roughness: 0.9 }),
    );
    mesh.position.y = localH * 0.5;
    group.add(mesh);
  } else if (obs.kind === 'platform') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width, Math.max(0.2, localH - 0.12), obs.depth),
      mats.get('platformBody', { color: 0xd9a066, roughness: 0.7 }),
    );
    body.position.y = Math.max(0.1, (localH - 0.12) * 0.5);
    group.add(body);

    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width + 0.12, 0.14, obs.depth + 0.12),
      mats.get('platformRim', { color: 0x264653, roughness: 0.5 }),
    );
    rim.position.y = localH - 0.06;
    group.add(rim);
  } else if (obs.kind === 'building_wall') {
    const baseH = localH * 0.34;
    const trimH = 0.18;
    const upperH = Math.max(0.2, localH - baseH - trimH);
    const isHorizontalWall = obs.width >= obs.depth;

    const base = new THREE.Mesh(new THREE.BoxGeometry(obs.width, baseH, obs.depth), woodMat);
    base.position.y = baseH * 0.5;
    group.add(base);

    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width * 0.995, upperH, obs.depth * 0.995),
      creamMat,
    );
    upper.position.y = baseH + upperH * 0.5;
    group.add(upper);

    const windowBand = new THREE.Mesh(
      new THREE.BoxGeometry(
        isHorizontalWall ? obs.width * 0.9 : obs.width + 0.04,
        localH * 0.22,
        isHorizontalWall ? obs.depth + 0.04 : obs.depth * 0.9,
      ),
      mats.get('wallWindow', { color: 0x8ecae6, roughness: 0.25, metalness: 0.1 }),
    );
    windowBand.position.y = baseH + upperH * 0.54;
    group.add(windowBand);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width, trimH, obs.depth),
      mats.get('wallTrim', { color: 0x3b4d63, roughness: 0.6 }),
    );
    trim.position.y = localH - trimH * 0.5;
    group.add(trim);
  } else {
    // Low brick-and-tile campus cover wall / 2F safety railing
    const isRail = baseY >= 2.0;
    const plinthH = Math.min(0.35, localH * 0.3);
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width, plinthH, obs.depth),
      mats.get(isRail ? 'railPlinth' : 'wallPlinth', {
        color: isRail ? 0x3b4d63 : 0x7a8594,
        roughness: 0.85,
      }),
    );
    plinth.position.y = plinthH * 0.5;
    group.add(plinth);

    const bodyH = Math.max(0.15, localH - plinthH - 0.16);
    const wallBody = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width * 0.94, bodyH, obs.depth * 0.92),
      mats.get(isRail ? 'railGlass' : 'brickWall', {
        color: isRail ? 0x8ecae6 : 0xd47a55,
        roughness: isRail ? 0.3 : 0.72,
        transparent: isRail,
        opacity: isRail ? 0.72 : 1.0,
        depthWrite: !isRail,
      }),
    );
    wallBody.position.y = plinthH + bodyH * 0.5;
    group.add(wallBody);

    const coping = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width * 1.02, 0.16, obs.depth * 1.02),
      creamMat,
    );
    coping.position.y = localH - 0.08;
    group.add(coping);
  }

  if (shadowsEnabled) {
    group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }
  return group;
}

export interface CharacterAnimParams {
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  submerging: boolean;
  onOwnInk: boolean;
  shooting: boolean;
  hitFlash: boolean;
  specialActive: boolean;
  inkFrac: number;
  team: TeamId;
  disableAnimation?: boolean;
}

export interface CharacterVisualRig {
  root: THREE.Group;
  humanoidGroup: THREE.Group;
  upperBodyGroup: THREE.Group;
  squidGroup: THREE.Group;
  inkLiquidMesh: THREE.Mesh;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftArmGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  blasterGroup: THREE.Group;
  muzzlePoint: THREE.Object3D;
  bodyMaterials: Array<THREE.MeshStandardMaterial | THREE.MeshLambertMaterial>;
  shadowDisc: THREE.Mesh;
  nameSprite: THREE.Sprite;
  updateAnimation: (dt: number, nowSec: number, params: CharacterAnimParams) => void;
  updateTeamColor: (team: TeamId) => void;
  updateNameLabel: (name: string, team: TeamId, isSelf: boolean) => void;
  setWeapon: (weapon: WeaponId) => void;
  dispose: () => void;
}

function buildWeaponGeometry(
  blasterGroup: THREE.Group,
  weapon: WeaponId,
  teamMat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial,
  metalMat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial,
  muzzlePoint: THREE.Object3D,
  simpleRendering = false,
): void {
  // Remove previous weapon meshes (keep muzzlePoint)
  for (let i = blasterGroup.children.length - 1; i >= 0; i--) {
    const child = blasterGroup.children[i];
    if (child !== muzzlePoint) {
      blasterGroup.remove(child);
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    }
  }

  if (weapon === 'marker_roller') {
    // Wide highlighter marker roller held horizontally in front with dual fork arms
    const shaftR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.65, 10), metalMat);
    shaftR.rotation.x = Math.PI / 2;
    shaftR.position.set(-0.08, -0.06, -0.32);
    blasterGroup.add(shaftR);

    const shaftL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.65, 10), metalMat);
    shaftL.rotation.x = Math.PI / 2;
    shaftL.position.set(-0.68, -0.06, -0.32);
    blasterGroup.add(shaftL);

    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.08), metalMat);
    crossbar.position.set(-0.38, -0.04, -0.05);
    blasterGroup.add(crossbar);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.38, 14), teamMat);
    head.rotation.z = Math.PI / 2;
    head.position.set(-0.38, -0.16, -0.68);
    blasterGroup.add(head);

    const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 14), metalMat);
    capL.rotation.z = Math.PI / 2;
    capL.position.set(-1.06, -0.16, -0.68);
    blasterGroup.add(capL);

    const capR = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 14), metalMat);
    capR.rotation.z = Math.PI / 2;
    capR.position.set(0.3, -0.16, -0.68);
    blasterGroup.add(capR);

    muzzlePoint.position.set(-0.38, -0.1, -0.82);
  } else if (weapon === 'paint_charger') {
    // Long Art-room paint tube rifle
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.88, 12), teamMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.02, -0.25);
    blasterGroup.add(tube);

    const crimp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.16), metalMat);
    crimp.position.set(0, 0.02, 0.22);
    blasterGroup.add(crimp);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.56, 10), metalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.82);
    blasterGroup.add(barrel);

    muzzlePoint.position.set(0, 0.02, -1.12);
  } else if (weapon === 'glue_slosher') {
    // Starch-glue bucket launcher
    const bucket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.21, 0.52, 14),
      createStageMaterial(simpleRendering, { color: 0xffc300, roughness: 0.35 }),
    );
    bucket.rotation.x = -Math.PI * 0.32;
    bucket.position.set(0, 0.06, -0.34);
    blasterGroup.add(bucket);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.27, 0.12, 14), teamMat);
    band.rotation.x = -Math.PI * 0.32;
    band.position.set(0, 0.12, -0.42);
    blasterGroup.add(band);

    muzzlePoint.position.set(0, 0.18, -0.62);
  } else if (weapon === 'stamp_dualies') {
    // Twin teacher-stamp dualies (right + left offset)
    for (const offsetX of [0, -0.76]) {
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.32), metalMat);
      grip.position.set(offsetX, 0, -0.14);
      blasterGroup.add(grip);

      const stampHead = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 12), teamMat);
      stampHead.rotation.x = Math.PI / 2;
      stampHead.position.set(offsetX, 0, -0.36);
      blasterGroup.add(stampHead);
    }
    muzzlePoint.position.set(-0.36, 0, -0.48);
  } else {
    // pen_shooter: Drafting mechanical pencil blaster
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.62, 6), metalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0, -0.18);
    blasterGroup.add(barrel);

    const gripBand = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.18, 8), teamMat);
    gripBand.rotation.x = Math.PI / 2;
    gripBand.position.set(0, 0, -0.36);
    blasterGroup.add(gripBand);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.24, 8), metalMat);
    tip.rotation.x = -Math.PI / 2;
    tip.position.set(0, 0, -0.6);
    blasterGroup.add(tip);

    const eraser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.1, 8),
      createStageMaterial(simpleRendering, { color: 0xff8fa3, roughness: 0.7 }),
    );
    eraser.rotation.x = Math.PI / 2;
    eraser.position.set(0, 0, 0.18);
    blasterGroup.add(eraser);

    muzzlePoint.position.set(0, 0, -0.74);
  }
}

export function createCharacterRig(
  team: TeamId,
  name: string,
  weapon: WeaponId,
  isSelf: boolean,
  shadowsEnabled: boolean,
  shadowTex: THREE.CanvasTexture,
  simpleRendering = false,
): CharacterVisualRig {
  const root = new THREE.Group();
  const teamCol = TEAM_COLORS[team].num;

  const teamMat = createStageMaterial(simpleRendering, {
    color: teamCol,
    roughness: 0.35,
    metalness: 0.08,
  }) as THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;
  const uniformMat = createStageMaterial(simpleRendering, {
    color: 0x24344d,
    roughness: 0.72,
    metalness: 0.04,
  }) as THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;
  const skinMat = createStageMaterial(simpleRendering, {
    color: 0xffd7ba,
    roughness: 0.65,
    metalness: 0.02,
  }) as THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;
  const metalMat = createStageMaterial(simpleRendering, {
    color: 0xd9e2ec,
    roughness: 0.25,
    metalness: 0.75,
  }) as THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;
  const glassMat = createStageMaterial(simpleRendering, {
    color: 0xffffff,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.45,
  });

  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.65, 20),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.042;
  root.add(shadowDisc);

  const humanoidGroup = new THREE.Group();
  root.add(humanoidGroup);

  const leftHip = new THREE.Group();
  leftHip.position.set(-0.16, 0.52, 0);
  humanoidGroup.add(leftHip);

  const rightHip = new THREE.Group();
  rightHip.position.set(0.16, 0.52, 0);
  humanoidGroup.add(rightHip);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.52, 0.24), uniformMat);
  leftLeg.position.set(0, -0.26, 0);
  leftHip.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.52, 0.24), uniformMat);
  rightLeg.position.set(0, -0.26, 0);
  rightHip.add(rightLeg);

  const shoeGeo = new THREE.BoxGeometry(0.22, 0.12, 0.34);
  const leftShoe = new THREE.Mesh(shoeGeo, teamMat);
  leftShoe.position.set(0, -0.22, -0.04);
  leftLeg.add(leftShoe);

  const rightShoe = new THREE.Mesh(shoeGeo, teamMat);
  rightShoe.position.set(0, -0.22, -0.04);
  rightLeg.add(rightShoe);

  const upperBodyGroup = new THREE.Group();
  upperBodyGroup.position.set(0, 0.54, 0);
  humanoidGroup.add(upperBodyGroup);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.34), uniformMat);
  torso.position.y = 0.3;
  upperBodyGroup.add(torso);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.46, 0.36), teamMat);
  sash.position.y = 0.24;
  upperBodyGroup.add(sash);

  const tankOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.56, 12), glassMat);
  tankOuter.position.set(0, 0.34, 0.28);
  upperBodyGroup.add(tankOuter);

  const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 12), metalMat);
  tankCap.position.set(0, 0.64, 0.28);
  upperBodyGroup.add(tankCap);

  const inkLiquidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.48, 10), teamMat);
  inkLiquidMesh.position.set(0, 0.32, 0.28);
  upperBodyGroup.add(inkLiquidMesh);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), skinMat);
  head.position.y = 0.88;
  upperBodyGroup.add(head);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    teamMat,
  );
  cap.position.y = 0.92;
  upperBodyGroup.add(cap);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.13, 0.14),
    createStageMaterial(simpleRendering, { color: 0x102033, roughness: 0.15, metalness: 0.8 }),
  );
  visor.position.set(0, 0.9, -0.22);
  upperBodyGroup.add(visor);

  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.set(-0.36, 0.52, 0);
  upperBodyGroup.add(leftArmGroup);

  const leftSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.18), teamMat);
  leftSleeve.position.set(0, -0.15, 0);
  leftArmGroup.add(leftSleeve);

  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skinMat);
  leftHand.position.set(0, -0.35, -0.02);
  leftArmGroup.add(leftHand);

  const rightSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.18), teamMat);
  rightSleeve.position.set(0.36, 0.42, -0.06);
  rightSleeve.rotation.x = Math.PI * 0.34;
  upperBodyGroup.add(rightSleeve);

  const blasterGroup = new THREE.Group();
  blasterGroup.position.set(0.38, 0.32, -0.18);
  upperBodyGroup.add(blasterGroup);

  const muzzlePoint = new THREE.Object3D();
  blasterGroup.add(muzzlePoint);
  buildWeaponGeometry(blasterGroup, weapon, teamMat, metalMat, muzzlePoint, simpleRendering);

  // Submerged Squid/Ripple form
  const squidGroup = new THREE.Group();
  squidGroup.visible = false;
  root.add(squidGroup);

  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.62, 6), teamMat);
  fin.rotation.x = -Math.PI * 0.35;
  fin.position.set(0, 0.18, 0);
  squidGroup.add(fin);

  const rippleRing = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.58, 20),
    new THREE.MeshBasicMaterial({ color: teamCol, side: THREE.DoubleSide, transparent: true, opacity: 0.82 }),
  );
  rippleRing.rotation.x = -Math.PI / 2;
  rippleRing.position.y = 0.048;
  squidGroup.add(rippleRing);

  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 64;
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  labelTex.generateMipmaps = false;
  labelTex.minFilter = THREE.LinearFilter;
  const nameSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false }),
  );
  nameSprite.position.set(0, 2.08, 0);
  nameSprite.scale.set(2.1, 0.52, 1);
  root.add(nameSprite);

  const drawLabel = (text: string, t: TeamId, selfFlag: boolean) => {
    const ctx = labelCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 64);
    if (selfFlag) {
      labelTex.needsUpdate = true;
      nameSprite.visible = false;
      return;
    }
    nameSprite.visible = true;
    ctx.fillStyle = 'rgba(16, 32, 51, 0.78)';
    ctx.beginPath();
    ctx.roundRect(16, 10, 224, 42, 12);
    ctx.fill();
    ctx.strokeStyle = TEAM_COLORS[t].hex;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.slice(0, 12), 128, 32);
    labelTex.needsUpdate = true;
  };
  drawLabel(name, team, isSelf);

  humanoidGroup.traverse((c) => {
    if (c instanceof THREE.Mesh) {
      c.castShadow = shadowsEnabled;
      c.receiveShadow = shadowsEnabled;
    }
  });

  let runPhase = 0;
  let runWeight = 0;
  let wasGrounded = true;
  let landingSquash = 0;
  let jumpStretch = 0;
  let currentScaleY = 1;
  let staticPoseApplied = false;

  return {
    root,
    humanoidGroup,
    upperBodyGroup,
    squidGroup,
    inkLiquidMesh,
    leftHip,
    rightHip,
    leftArmGroup,
    leftLeg,
    rightLeg,
    blasterGroup,
    muzzlePoint,
    bodyMaterials: [teamMat, uniformMat, skinMat],
    shadowDisc,
    nameSprite,
    updateAnimation(dt: number, nowSec: number, params: CharacterAnimParams) {
      const submergedVisible = params.submerging && params.onOwnInk && params.grounded;
      humanoidGroup.visible = !submergedVisible;
      squidGroup.visible = submergedVisible;

      // Ink level inside backpack tank
      inkLiquidMesh.scale.y = params.inkFrac;
      inkLiquidMesh.position.y = 0.08 + params.inkFrac * 0.24;

      if (params.disableAnimation) {
        if (!staticPoseApplied) {
          leftHip.rotation.x = 0;
          rightHip.rotation.x = 0;
          leftArmGroup.rotation.set(0, 0, 0.12);
          upperBodyGroup.rotation.set(0, 0, 0);
          upperBodyGroup.position.y = 0.54;
          humanoidGroup.position.y = 0;
          humanoidGroup.scale.set(1, 1, 1);
          blasterGroup.position.y = 0.32;
          blasterGroup.rotation.x = 0;
          fin.rotation.z = 0;
          rippleRing.scale.setScalar(1);
          shadowDisc.scale.setScalar(1.0);
          staticPoseApplied = true;
        }
        // Keep minimal state clarity (hit flash & static special aura without pulsing trig)
        for (const mat of [teamMat, uniformMat, skinMat]) {
          if (params.hitFlash) {
            mat.emissive.setHex(0xffffff);
            mat.emissiveIntensity = 0.65;
          } else if (params.specialActive) {
            mat.emissive.setHex(TEAM_COLORS[params.team].num);
            mat.emissiveIntensity = 0.35;
          } else if (mat.emissiveIntensity !== 0) {
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
        }
        return;
      }
      staticPoseApplied = false;

      const speed = Math.hypot(params.vx, params.vz);

      // Landing / takeoff state transitions
      if (!wasGrounded && params.grounded) {
        landingSquash = 1.0;
      } else if (wasGrounded && !params.grounded && params.vy > 1.4) {
        jumpStretch = 1.0;
      }
      wasGrounded = params.grounded;
      landingSquash = Math.max(0, landingSquash - dt * 5.8);
      jumpStretch = Math.max(0, jumpStretch - dt * 4.5);

      const moveFrac = Math.min(1, speed / 9.2);
      const targetRunWeight = params.grounded && speed > 0.35 ? moveFrac : 0;
      runWeight += (targetRunWeight - runWeight) * (1 - Math.exp(-16 * dt));

      if (params.grounded && speed > 0.35) {
        runPhase += dt * (5.6 + speed * 1.15);
      }

      const damp = 1 - Math.exp(-18 * dt);
      if (params.grounded) {
        const stride = Math.sin(runPhase) * 0.85 * runWeight;
        const idleBreath = Math.sin(nowSec * 3.2) * (1 - runWeight);
        leftHip.rotation.x += (stride - leftHip.rotation.x) * damp;
        rightHip.rotation.x += (-stride - rightHip.rotation.x) * damp;
        leftArmGroup.rotation.x += ((-stride * 0.85 + idleBreath * 0.04) - leftArmGroup.rotation.x) * damp;
        leftArmGroup.rotation.z += ((0.12 + runWeight * 0.14) - leftArmGroup.rotation.z) * damp;

        const targetLean = -0.21 * runWeight + (params.shooting ? -0.06 : 0);
        upperBodyGroup.rotation.x += (targetLean - upperBodyGroup.rotation.x) * damp;
        upperBodyGroup.rotation.y += ((Math.cos(runPhase) * 0.1 * runWeight) - upperBodyGroup.rotation.y) * damp;
        upperBodyGroup.position.y = 0.54 + idleBreath * 0.02;

        const bounce = Math.abs(Math.sin(runPhase)) * 0.12 * runWeight;
        humanoidGroup.position.y += (bounce - humanoidGroup.position.y) * damp;
      } else {
        // Distinct airborne jump / fall animation
        const ascending = params.vy >= 0;
        const targetLeftHip = ascending ? 0.78 : -0.34;
        const targetRightHip = ascending ? -0.52 : 0.38;
        const targetLeftArmX = ascending ? 0.95 : 0.35;
        const targetLeftArmZ = ascending ? 0.45 : 0.62;
        leftHip.rotation.x += (targetLeftHip - leftHip.rotation.x) * damp;
        rightHip.rotation.x += (targetRightHip - rightHip.rotation.x) * damp;
        leftArmGroup.rotation.x += (targetLeftArmX - leftArmGroup.rotation.x) * damp;
        leftArmGroup.rotation.z += (targetLeftArmZ - leftArmGroup.rotation.z) * damp;
        upperBodyGroup.rotation.x += ((ascending ? 0.1 : -0.14) - upperBodyGroup.rotation.x) * damp;
        upperBodyGroup.rotation.y += (0 - upperBodyGroup.rotation.y) * damp;
        humanoidGroup.position.y += (0 - humanoidGroup.position.y) * damp;
      }

      // Weapon bob & shooting recoil
      const recoil = params.shooting ? Math.sin(nowSec * 38) * 0.075 : 0;
      blasterGroup.position.y = 0.32 + Math.sin(runPhase * 2) * 0.032 * runWeight;
      blasterGroup.rotation.x = recoil - 0.05 * runWeight;

      // Volume-preserving squash & stretch
      const airBoost = !params.grounded ? THREE.MathUtils.clamp(params.vy * 0.015, -0.05, 0.12) : 0;
      const baseScaleY = params.submerging && !params.onOwnInk ? 0.72 : params.shooting ? 0.95 : 1.0;
      const targetScaleY = THREE.MathUtils.clamp(
        baseScaleY - landingSquash * 0.24 + jumpStretch * 0.14 + airBoost,
        0.7,
        1.22,
      );
      currentScaleY += (targetScaleY - currentScaleY) * (1 - Math.exp(-20 * dt));
      const xzCompensate = 1 / Math.sqrt(Math.max(0.68, currentScaleY));
      humanoidGroup.scale.set(xzCompensate, currentScaleY, xzCompensate);

      // Squid swim fin wobble
      if (submergedVisible) {
        fin.rotation.z = Math.sin(nowSec * 16) * 0.24 * Math.min(1, speed / 7 + 0.3);
        const ripplePulse = 1 + Math.sin(nowSec * 10) * 0.14;
        rippleRing.scale.setScalar(ripplePulse);
      }

      shadowDisc.scale.setScalar(params.grounded ? 1.0 : 0.76);

      // Hit flash / Special aura glow
      for (const mat of [teamMat, uniformMat, skinMat]) {
        if (params.hitFlash) {
          mat.emissive.setHex(0xffffff);
          mat.emissiveIntensity = 0.65;
        } else if (params.specialActive) {
          mat.emissive.setHex(TEAM_COLORS[params.team].num);
          mat.emissiveIntensity = 0.35 + Math.sin(nowSec * 14) * 0.15;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }
    },
    updateTeamColor(newTeam: TeamId) {
      const c = TEAM_COLORS[newTeam].num;
      teamMat.color.setHex(c);
      (rippleRing.material as THREE.MeshBasicMaterial).color.setHex(c);
    },
    updateNameLabel(newName: string, newTeam: TeamId, selfFlag: boolean) {
      drawLabel(newName, newTeam, selfFlag);
    },
    setWeapon(newWeapon: WeaponId) {
      buildWeaponGeometry(blasterGroup, newWeapon, teamMat, metalMat, muzzlePoint, simpleRendering);
    },
    dispose() {
      labelTex.dispose();
      const geos = new Set<THREE.BufferGeometry>();
      const matSet = new Set<THREE.Material>();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          geos.add(obj.geometry);
          if (Array.isArray(obj.material)) obj.material.forEach((m) => matSet.add(m));
          else matSet.add(obj.material);
        }
      });
      geos.forEach((g) => g.dispose());
      matSet.forEach((m) => m.dispose());
    },
  };
}

export interface FloatingWeaponShowcase {
  root: THREE.Group;
  setWeapon: (weapon: WeaponId, team: TeamId) => void;
  update: (nowSec: number) => void;
  dispose: () => void;
}

export function createFloatingWeaponShowcase(
  initialWeapon: WeaponId,
  initialTeam: TeamId,
  simpleRendering = false,
): FloatingWeaponShowcase {
  const root = new THREE.Group();
  const holder = new THREE.Group();
  holder.scale.setScalar(2.05);
  root.add(holder);

  const teamMat = createStageMaterial(simpleRendering, {
    color: TEAM_COLORS[initialTeam].num,
    roughness: 0.28,
    metalness: 0.1,
  }) as THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;
  const metalMat = createStageMaterial(simpleRendering, {
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.78,
  }) as THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;
  const dummyMuzzle = new THREE.Object3D();
  holder.add(dummyMuzzle);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.0, 1.18, 36),
    new THREE.MeshBasicMaterial({
      color: TEAM_COLORS[initialTeam].num,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.68;
  root.add(ring);

  const applyWeapon = (weapon: WeaponId, team: TeamId) => {
    const col = TEAM_COLORS[team].num;
    teamMat.color.setHex(col);
    (ring.material as THREE.MeshBasicMaterial).color.setHex(col);
    buildWeaponGeometry(holder, weapon, teamMat, metalMat, dummyMuzzle, simpleRendering);
  };
  applyWeapon(initialWeapon, initialTeam);

  return {
    root,
    setWeapon: applyWeapon,
    update(nowSec: number) {
      holder.rotation.y = nowSec * 0.9;
      holder.rotation.z = Math.sin(nowSec * 1.4) * 0.08;
      holder.position.y = Math.sin(nowSec * 2.2) * 0.12;
    },
    dispose() {
      const geos = new Set<THREE.BufferGeometry>();
      const matSet = new Set<THREE.Material>();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          geos.add(obj.geometry);
          if (Array.isArray(obj.material)) obj.material.forEach((m) => matSet.add(m));
          else matSet.add(obj.material);
        }
      });
      geos.forEach((g) => g.dispose());
      matSet.forEach((m) => m.dispose());
    },
  };
}

export interface UpperCeilingEntry {
  obs: ArenaObstacle;
  group: THREE.Group;
  deckMaterials: THREE.Material[];
  inkMat?: THREE.Material;
  currentOpacity: number;
}

export interface BuiltCampusScene {
  stageGroup: THREE.Group;
  turfCanvas: HTMLCanvasElement;
  turfTexture: THREE.CanvasTexture;
  turfOverlayMesh: THREE.Mesh;
  upperTurfCanvas?: HTMLCanvasElement;
  upperTurfTexture?: THREE.CanvasTexture;
  upperCeilings: UpperCeilingEntry[];
  dispose: () => void;
}

export { makeContactShadowTexture };

export function buildStageEnvironment(
  scene: THREE.Scene,
  stage: StageSpec,
  maxAnisotropy: number,
  shadowsEnabled: boolean,
  simpleRendering = false,
): BuiltCampusScene {
  const stageGroup = new THREE.Group();
  scene.add(stageGroup);

  const effAniso = simpleRendering ? 1 : Math.min(4, maxAnisotropy);
  const effShadows = shadowsEnabled && !simpleRendering;
  const mats = new StageMaterialCache(simpleRendering);
  const disposables: Array<{ dispose: () => void }> = [];
  const halfW = stage.width * 0.5;
  const halfD = stage.depth * 0.5;

  // Extended campus grounds placed cleanly below y=0 arena floor
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 340),
    mats.get('outerGround', { color: 0x7cb868, roughness: 0.92, metalness: 0.0 }),
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.1;
  outerGround.receiveShadow = effShadows;
  stageGroup.add(outerGround);

  // Paved campus promenade (top at y = -0.04, strictly below y=0 floor)
  const promenade = new THREE.Mesh(
    new THREE.BoxGeometry(stage.width + 12, 0.08, stage.depth + 12),
    mats.get('promenade', { color: 0xbcc4ce, roughness: 0.85, metalness: 0.02 }),
  );
  promenade.position.y = -0.08;
  promenade.receiveShadow = effShadows;
  stageGroup.add(promenade);

  // Playable Arena Floor per Stage Theme
  if (stage.theme === 'courtyard') {
    const woodTex = makeWoodParquetTexture(effAniso, 6, 8);
    const tileTex = makeCourtyardTileTexture(effAniso, 6, 8);
    disposables.push(woodTex, tileTex);

    const artFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(halfW, stage.depth),
      createStageMaterial(simpleRendering, { color: 0xffffff, map: woodTex, roughness: 0.72, metalness: 0.04 }),
    );
    artFloor.rotation.x = -Math.PI / 2;
    artFloor.position.set(-halfW / 2, 0, 0);
    artFloor.receiveShadow = effShadows;
    stageGroup.add(artFloor);

    const courtyardFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(halfW, stage.depth),
      createStageMaterial(simpleRendering, { color: 0xffffff, map: tileTex, roughness: 0.82, metalness: 0.02 }),
    );
    courtyardFloor.rotation.x = -Math.PI / 2;
    courtyardFloor.position.set(halfW / 2, 0, 0);
    courtyardFloor.receiveShadow = effShadows;
    stageGroup.add(courtyardFloor);
  } else if (stage.theme === 'indoor') {
    const isWaitingClassroom = stage.subtitle === 'チャット交流＆武器練習ルーム';
    const woodTex = makeWoodParquetTexture(effAniso, 10, 8);
    disposables.push(woodTex);
    if (isWaitingClassroom) {
      const tileTex = makeCourtyardTileTexture(effAniso, 5, 6);
      disposables.push(tileTex);

      const classFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(20, stage.depth),
        createStageMaterial(simpleRendering, { color: 0xffffff, map: woodTex, roughness: 0.65, metalness: 0.04 }),
      );
      classFloor.rotation.x = -Math.PI / 2;
      classFloor.position.set(-8, 0, 0);
      classFloor.receiveShadow = effShadows;
      stageGroup.add(classFloor);

      const pracFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(16, stage.depth),
        createStageMaterial(simpleRendering, { color: 0xffffff, map: tileTex, roughness: 0.78, metalness: 0.02 }),
      );
      pracFloor.rotation.x = -Math.PI / 2;
      pracFloor.position.set(10, 0, 0);
      pracFloor.receiveShadow = effShadows;
      stageGroup.add(pracFloor);

      const threshold = new THREE.Mesh(
        new THREE.PlaneGeometry(0.45, 7.6),
        mats.get('threshold', { color: 0xffb703, roughness: 0.4 }),
      );
      threshold.rotation.x = -Math.PI / 2;
      threshold.position.set(2.0, 0.014, 0);
      stageGroup.add(threshold);

      const classSign = makeSignSprite('教室 (チャット空間·武器OFF)', '#00b4d8');
      disposables.push(classSign.tex);
      classSign.sprite.scale.set(4.8, 1.05, 1);
      classSign.sprite.position.set(-8, 6.2, -7.2);
      stageGroup.add(classSign.sprite);

      const pracSign = makeSignSprite('試し撃ちスペース (武器ON)', '#ff5a1f');
      disposables.push(pracSign.tex);
      pracSign.sprite.scale.set(4.8, 1.05, 1);
      pracSign.sprite.position.set(10, 5.2, 0);
      stageGroup.add(pracSign.sprite);
    } else {
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(stage.width, stage.depth),
        createStageMaterial(simpleRendering, { color: 0xffffff, map: woodTex, roughness: 0.68, metalness: 0.05 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = effShadows;
      stageGroup.add(floor);

      const corridorStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(stage.width, 6.2),
        mats.get('corridorStrip', { color: 0x3a6e7c, roughness: 0.85 }),
      );
      corridorStrip.rotation.x = -Math.PI / 2;
      corridorStrip.position.y = 0.008;
      stageGroup.add(corridorStrip);
    }
  } else if (stage.theme === 'gym') {
    const gymTex = makeGymCourtTexture(effAniso);
    disposables.push(gymTex);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(stage.width, stage.depth),
      createStageMaterial(simpleRendering, { color: 0xffffff, map: gymTex, roughness: 0.55, metalness: 0.05 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = effShadows;
    stageGroup.add(floor);
  } else if (stage.theme === 'grounds') {
    const groundsTex = makeGroundsTexture(effAniso);
    disposables.push(groundsTex);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(stage.width, stage.depth),
      createStageMaterial(simpleRendering, { color: 0xffffff, map: groundsTex, roughness: 0.9, metalness: 0.0 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = effShadows;
    stageGroup.add(floor);
  } else {
    const megaTex = makeMegaCampusFloorTexture(effAniso);
    disposables.push(megaTex);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(stage.width, stage.depth),
      createStageMaterial(simpleRendering, { color: 0xffffff, map: megaTex, roughness: 0.78, metalness: 0.02 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = effShadows;
    stageGroup.add(floor);
  }

  // Central campus emblem ring (raised slightly so no z-fighting)
  const emblemRing = new THREE.Mesh(
    new THREE.RingGeometry(3.4, 3.85, 36),
    mats.get('emblemRing', { color: 0xe9c46a, roughness: 0.6, side: THREE.DoubleSide }),
  );
  emblemRing.rotation.x = -Math.PI / 2;
  emblemRing.position.y = 0.012;
  stageGroup.add(emblemRing);

  // Dynamic Wet-Ink Turf Canvas Overlay (mipmap generation disabled so dynamic uploads never stall GPU)
  const turfCanvas = document.createElement('canvas');
  turfCanvas.width = simpleRendering
    ? stage.id === 'mega_campus'
      ? 640
      : 512
    : stage.id === 'mega_campus'
      ? 1024
      : 768;
  turfCanvas.height = simpleRendering
    ? stage.id === 'mega_campus'
      ? 480
      : 384
    : stage.id === 'mega_campus'
      ? 768
      : 576;
  const turfTexture = new THREE.CanvasTexture(turfCanvas);
  turfTexture.colorSpace = THREE.SRGBColorSpace;
  turfTexture.generateMipmaps = false;
  turfTexture.minFilter = THREE.LinearFilter;
  turfTexture.anisotropy = effAniso;
  disposables.push(turfTexture);

  const turfOverlayMat: THREE.Material = simpleRendering
    ? new THREE.MeshBasicMaterial({
        map: turfTexture,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    : new THREE.MeshStandardMaterial({
        map: turfTexture,
        transparent: true,
        roughness: 0.28,
        metalness: 0.02,
        envMapIntensity: 0.4,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
  const turfOverlayMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(stage.width, stage.depth),
    turfOverlayMat,
  );
  turfOverlayMesh.rotation.x = -Math.PI / 2;
  turfOverlayMesh.position.y = 0.03;
  turfOverlayMesh.renderOrder = 1;
  turfOverlayMesh.receiveShadow = effShadows;
  stageGroup.add(turfOverlayMesh);

  // Perimeter Boundary Curbs / Safety Walls
  const curbMat = mats.get('curb', { color: 0x455a64, roughness: 0.78 });
  const railMat = mats.get('curbRail', { color: 0xf4a261, roughness: 0.45, metalness: 0.25 });
  const borderConfigs: Array<[number, number, number, number]> = [
    [0, -halfD - 0.35, stage.width + 1.4, 0.7],
    [0, halfD + 0.35, stage.width + 1.4, 0.7],
    [-halfW - 0.35, 0, 0.7, stage.depth + 1.4],
    [halfW + 0.35, 0, 0.7, stage.depth + 1.4],
  ];
  for (const [bx, bz, bw, bd] of borderConfigs) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.0, bd), curbMat);
    curb.position.set(bx, 0.5, bz);
    curb.receiveShadow = effShadows;
    stageGroup.add(curb);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.99, 0.16, bd * 0.99), railMat);
    rail.position.set(bx, 1.08, bz);
    stageGroup.add(rail);
  }

  // Playable Stage Cover Obstacles & Multi-Floor Decks
  const upperCeilings: UpperCeilingEntry[] = [];
  const upperCeilingByObsId = new Map<string, UpperCeilingEntry>();
  for (const obs of stage.obstacles) {
    const obsGroup = buildObstacleGroup(obs, effShadows, simpleRendering, mats);
    stageGroup.add(obsGroup);
    if (obs.kind === 'upper_floor') {
      const deckMaterials = (obsGroup.userData.ceilingMaterials as THREE.Material[]) ?? [];
      const entry: UpperCeilingEntry = {
        obs,
        group: obsGroup,
        deckMaterials,
        currentOpacity: 1.0,
      };
      upperCeilings.push(entry);
      upperCeilingByObsId.set(obs.id, entry);
    }
  }

  // Optional 2F Upper-Floor Ink Canvas Overlay (individual material per deck so local ceiling fade stays isolated)
  let upperTurfCanvas: HTMLCanvasElement | undefined;
  let upperTurfTexture: THREE.CanvasTexture | undefined;
  if (stage.upperFloorY !== undefined) {
    upperTurfCanvas = document.createElement('canvas');
    upperTurfCanvas.width = turfCanvas.width;
    upperTurfCanvas.height = turfCanvas.height;
    upperTurfTexture = new THREE.CanvasTexture(upperTurfCanvas);
    upperTurfTexture.colorSpace = THREE.SRGBColorSpace;
    upperTurfTexture.generateMipmaps = false;
    upperTurfTexture.minFilter = THREE.LinearFilter;
    upperTurfTexture.anisotropy = effAniso;
    disposables.push(upperTurfTexture);

    for (const obs of stage.obstacles) {
      if (obs.kind !== 'upper_floor') continue;
      const upperInkMat: THREE.Material = simpleRendering
        ? new THREE.MeshBasicMaterial({
            map: upperTurfTexture,
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
          })
        : new THREE.MeshStandardMaterial({
            map: upperTurfTexture,
            transparent: true,
            roughness: 0.28,
            metalness: 0.02,
            envMapIntensity: 0.4,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
          });
      const geo = new THREE.PlaneGeometry(obs.width, obs.depth);
      const posAttr = geo.attributes.position;
      const uvAttr = geo.attributes.uv;
      for (let i = 0; i < posAttr.count; i++) {
        const lx = posAttr.getX(i);
        const ly = posAttr.getY(i);
        const worldX = obs.x + lx;
        const worldZ = obs.z - ly;
        const u = (worldX + halfW) / stage.width;
        const v = 1 - (worldZ + halfD) / stage.depth;
        uvAttr.setXY(i, u, v);
      }
      uvAttr.needsUpdate = true;
      const upperMesh = new THREE.Mesh(geo, upperInkMat);
      upperMesh.rotation.x = -Math.PI / 2;
      upperMesh.position.set(obs.x, obs.height + 0.025, obs.z);
      upperMesh.renderOrder = 2;
      upperMesh.receiveShadow = effShadows;
      stageGroup.add(upperMesh);

      const entry = upperCeilingByObsId.get(obs.id);
      if (entry) {
        entry.inkMat = upperInkMat;
      }
    }
  }

  // Surrounding Shiba-Kashiwa Campus Landmarks faithfully arranged outside arena footprint (PDF Pages 1-2)
  const creamFacade = makeFacadeWindowTexture(effAniso, '#f2ece1');
  const warmFacade = makeFacadeWindowTexture(effAniso, '#eadbc8');
  const creamFacadeMat = createStageMaterial(simpleRendering, { color: 0xffffff, map: creamFacade, roughness: 0.72 });
  const warmFacadeMat = createStageMaterial(simpleRendering, { color: 0xffffff, map: warmFacade, roughness: 0.72 });
  disposables.push(creamFacade, warmFacade);

  const addBuilding = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rotY: number,
    roofColor: number,
    bodyMat: THREE.Material,
    hasPitchedRoof = false,
    label?: string,
  ) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    body.position.y = h / 2;
    g.add(body);

    const roofMat = mats.get(`roof-${roofColor}`, { color: roofColor, roughness: 0.62 });
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.6, d + 0.5), roofMat);
    trim.position.y = h + 0.3;
    g.add(trim);

    if (hasPitchedRoof) {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 4.2, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = h + 2.6;
      g.add(roof);
    }

    if (label) {
      const { sprite, tex: signTex } = makeSignSprite(label, '#ffb703');
      disposables.push(signTex);
      sprite.position.y = h + (hasPitchedRoof ? 6.2 : 2.8);
      g.add(sprite);
    }

    stageGroup.add(g);
  };

  const padX = halfW + 10;
  const padZ = halfD + 10;

  // PDF Page 1-2 Outer Campus Landmarks
  addBuilding(-padX - 4, 0, 12, 13, stage.depth * 0.85, 0, 0x5c6b73, creamFacadeMat, false, '中央棟');
  addBuilding(-padX + 2, padZ + 2, 14, 10, 14, 0.18, 0x6b705c, warmFacadeMat, true, '図書館');
  addBuilding(-padX - 6, -padZ + 4, 9, 7, 11, 0, 0x6b705c, warmFacadeMat, true, 'クラブ棟');
  addBuilding(-12, padZ + 4, 22, 11, 12, 0, 0x7a6c5d, creamFacadeMat, false, 'ホール棟');
  addBuilding(padX + 4, 4, 12, 19, stage.depth * 0.82, 0, 0x455a64, creamFacadeMat, false, '高校棟');
  addBuilding(padX + 19, -4, 14, 7.5, 18, -0.15, 0x3b82f6, creamFacadeMat, true, 'プール');
  addBuilding(padX - 6, padZ + 8, 16, 9, 12, 0, 0x6b705c, warmFacadeMat, true, '小体育館');
  addBuilding(padX - 8, padZ + 24, 12, 5.5, 9, 0, 0x7c4f2b, warmFacadeMat, true, '弓道場');
  addBuilding(-8, -padZ - 3, 22, 6.5, 10, -0.06, 0xc97b53, warmFacadeMat, false, 'カフェテリア');
  addBuilding(14, -padZ - 4, 10, 8.5, 10, Math.PI / 4, 0x52796f, creamFacadeMat, true, '交流館');
  addBuilding(padX + 2, -padZ - 4, 20, 11, 18, -0.35, 0x6c757d, warmFacadeMat, true, '大体育館');

  // Southern 2nd / 3rd Ground athletic fields (PDF Page 1)
  const southGround = new THREE.Mesh(
    new THREE.PlaneGeometry(stage.width + 24, 34),
    mats.get('southGround', { color: 0xd6b88e, roughness: 0.92 }),
  );
  southGround.rotation.x = -Math.PI / 2;
  southGround.position.set(0, -0.07, padZ + 34);
  stageGroup.add(southGround);
  const g3Sign = makeSignSprite('第2・第3グラウンド', '#4ea854');
  disposables.push(g3Sign.tex);
  g3Sign.sprite.position.set(0, 5.5, padZ + 34);
  stageGroup.add(g3Sign.sprite);

  if (stage.id === 'mega_campus') {
    const zoneSigns: Array<[number, number, number, string, string]> = [
      [-34, 8.2, 6, '中央棟・美術室 (1F/2F)', '#ff5a1f'],
      [-14, 8.2, 31, '中学棟コモンズ (1F/2F)', '#00b4d8'],
      [35, 8.2, 12, '高校棟 教室 (1F/2F)', '#ffb703'],
      [35, 8.2, -26, '大体育館 (2F観客席)', '#2ec4b6'],
      [-10, 7.2, -29, 'カフェ＆第1グラウンド', '#4ea854'],
      [4, 7.2, 0, '中庭＆交流館ブリッジ', '#ff5a1f'],
    ];
    for (const [sx, sy, sz, label, col] of zoneSigns) {
      const { sprite, tex } = makeSignSprite(label, col);
      disposables.push(tex);
      sprite.scale.set(6.0, 1.5, 1);
      sprite.position.set(sx, sy, sz);
      stageGroup.add(sprite);
    }
  }

  // High School Clock Tower landmark overlooking East wing (seated cleanly atop 高校棟 roof trim y=19.6)
  const tower = new THREE.Group();
  tower.position.set(padX + 2, 19.6, 0);
  const towerBox = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 5.2, 3.6),
    mats.get('cream', { color: 0xf4efe6, roughness: 0.6 }),
  );
  towerBox.position.y = 2.6;
  tower.add(towerBox);
  const clockFace = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.15, 0.2, 16),
    mats.get('clockFace', { color: 0xffffff, roughness: 0.3 }),
  );
  clockFace.rotation.z = Math.PI / 2;
  clockFace.position.set(-1.85, 3.1, 0);
  tower.add(clockFace);
  const clockRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.12, 8, 18),
    mats.get('clockRim', { color: 0x2b3a4a, roughness: 0.35, metalness: 0.6 }),
  );
  clockRim.rotation.y = Math.PI / 2;
  clockRim.position.set(-1.92, 3.1, 0);
  tower.add(clockRim);
  stageGroup.add(tower);

  // Instanced Campus Trees around outer perimeter
  const treePositions: Array<[number, number]> = [];
  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2;
    const radiusX = halfW + 18 + (i % 3) * 8;
    const radiusZ = halfD + 16 + (i % 4) * 7;
    const tx = Math.cos(angle) * radiusX;
    const tz = Math.sin(angle) * radiusZ;
    treePositions.push([tx, tz]);
  }
  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) > 0) {
      treePositions.push([i * (halfW * 0.24), -halfD - 3.5]);
      treePositions.push([i * (halfW * 0.24), halfD + 3.5]);
    }
  }

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.4, 2.6, 6);
  const trunkMat = mats.get('treeTrunk', { color: 0x6b4c35, roughness: 0.9 });
  const crownGeo = new THREE.DodecahedronGeometry(1.85, simpleRendering ? 0 : 1);
  const crownMat = mats.get('treeCrown', { color: 0xffffff, roughness: 0.85 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  treePositions.forEach(([tx, tz], idx) => {
    const scale = 0.85 + ((idx * 17) % 30) / 100;
    dummy.position.set(tx, 1.3 * scale, tz);
    dummy.scale.set(scale, scale, scale);
    dummy.rotation.y = idx * 0.7;
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 3.3 * scale, tz);
    dummy.scale.set(scale * 1.05, scale * 0.92, scale * 1.05);
    dummy.updateMatrix();
    crowns.setMatrixAt(idx, dummy.matrix);

    tint.setHSL(0.28 + ((idx % 5) - 2) * 0.015, 0.52, 0.42 + (idx % 3) * 0.05);
    crowns.setColorAt(idx, tint);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  stageGroup.add(trunks);
  stageGroup.add(crowns);

  return {
    stageGroup,
    turfCanvas,
    turfTexture,
    turfOverlayMesh,
    upperTurfCanvas,
    upperTurfTexture,
    upperCeilings,
    dispose() {
      scene.remove(stageGroup);
      disposables.forEach((d) => d.dispose());
      const geos = new Set<THREE.BufferGeometry>();
      const matSet = new Set<THREE.Material>();
      stageGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          geos.add(obj.geometry);
          if (Array.isArray(obj.material)) obj.material.forEach((m) => matSet.add(m));
          else matSet.add(obj.material);
        } else if (obj instanceof THREE.Sprite) {
          matSet.add(obj.material);
        }
      });
      geos.forEach((g) => g.dispose());
      matSet.forEach((m) => m.dispose());
    },
  };
}
