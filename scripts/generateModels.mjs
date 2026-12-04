import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import fs from 'node:fs';
import path from 'node:path';

// Minimal FileReader polyfill for Node binary GLTFExporter
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    async readAsArrayBuffer(blob) {
      const ab = await blob.arrayBuffer();
      this.result = ab;
      if (this.onloadend) this.onloadend({ target: this });
      if (this.onload) this.onload({ target: this });
    }
    async readAsDataURL(blob) {
      const ab = await blob.arrayBuffer();
      const b64 = Buffer.from(ab).toString('base64');
      this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
      if (this.onloadend) this.onloadend({ target: this });
      if (this.onload) this.onload({ target: this });
    }
  };
}

const exporter = new GLTFExporter();
function exportGLB(group, outPath) {
  return new Promise((resolve, reject) => {
    exporter.parse(
      group,
      (res) => {
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, Buffer.from(res));
        resolve(fs.statSync(outPath).size);
      },
      (err) => reject(err),
      { binary: true }
    );
  });
}

const mat = (color, metalness = 0.35, roughness = 0.35, emissive = 0x000000, emissiveIntensity = 0) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, emissive, emissiveIntensity });

const addBasePedestal = (g, accentColor) => {
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.1, 24), mat(0x101827, 0.5, 0.4));
  base.position.y = 0.05;
  g.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 10, 28), mat(accentColor, 0.7, 0.25));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.1;
  g.add(ring);
};

const builders = {
  // 1. Top Hat (Businessman)
  top_hat: () => {
    const g = new THREE.Group();
    const blackPolished = mat(0x141824, 0.45, 0.22);
    const goldBand = mat(0xf5c451, 0.85, 0.2);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.07, 28), blackPolished);
    brim.position.y = 0.05;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 28), goldBand);
    band.position.y = 0.14;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.29, 0.52, 28), blackPolished);
    crown.position.y = 0.42;
    const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 16), goldBand);
    medallion.rotation.x = Math.PI / 2;
    medallion.position.set(0, 0.15, 0.3);
    g.add(brim, band, crown, medallion);
    return g;
  },

  // 2. Wrench (Engineer)
  wrench: () => {
    const g = new THREE.Group();
    addBasePedestal(g, 0xf5c451);
    const gold = mat(0xf5c451, 0.88, 0.22);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 0.08), gold);
    shaft.position.y = 0.48;
    const head = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.065, 12, 22, Math.PI * 1.45), gold);
    head.position.y = 0.85;
    head.rotation.z = Math.PI * 0.78;
    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16), gold);
    pommel.rotation.x = Math.PI / 2;
    pommel.position.y = 0.18;
    g.add(shaft, head, pommel);
    return g;
  },

  // 3. Robot (Hacker)
  robot: () => {
    const g = new THREE.Group();
    addBasePedestal(g, 0x8b5cf6);
    const bodyMat = mat(0x2a2f4a, 0.65, 0.3);
    const purpleMat = mat(0x8b5cf6, 0.55, 0.3);
    const eyeMat = mat(0x38bdf8, 0.2, 0.2, 0x38bdf8, 1.4);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.32), bodyMat);
    torso.position.y = 0.36;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.28), purpleMat);
    head.position.y = 0.72;
    const eyes = new THREE.Group();
    eyes.name = 'robot_eyes';
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), eyeMat);
    eyeL.position.set(-0.09, 0.73, 0.14);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.09;
    eyes.add(eyeL, eyeR);
    const antStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8), mat(0xfff7e6, 0.8, 0.2));
    antStem.position.y = 0.92;
    const antOrb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), eyeMat);
    antOrb.position.y = 1.0;
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.3, 10), purpleMat);
    armL.position.set(-0.27, 0.36, 0);
    const armR = armL.clone();
    armR.position.x = 0.27;
    g.add(torso, head, eyes, antStem, antOrb, armL, armR);
    return g;
  },

  // 4. Golden Bull (Investor)
  bull: () => {
    const g = new THREE.Group();
    addBasePedestal(g, 0x16a34a);
    const gold = mat(0xf5c451, 0.9, 0.2);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.52), gold);
    body.position.set(0, 0.38, -0.04);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), gold);
    chest.position.set(0, 0.42, 0.15);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.22), gold);
    head.position.set(0, 0.5, 0.32);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 10), gold);
    hornL.rotation.z = Math.PI * 0.42;
    hornL.rotation.x = Math.PI * 0.15;
    hornL.position.set(-0.14, 0.62, 0.34);
    const hornR = hornL.clone();
    hornR.rotation.z = -Math.PI * 0.42;
    hornR.position.x = 0.14;
    for (const [lx, lz] of [[-0.1, 0.16], [0.1, 0.16], [-0.1, -0.22], [0.1, -0.22]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.2, 10), gold);
      leg.position.set(lx, 0.2, lz);
      g.add(leg);
    }
    g.add(body, chest, head, hornL, hornR);
    return g;
  },

  // 5. Antique Compass (Explorer)
  compass: () => {
    const g = new THREE.Group();
    addBasePedestal(g, 0xf97316);
    const brass = mat(0xd97706, 0.85, 0.28);
    const dial = mat(0xfff7e6, 0.1, 0.6);
    const caseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 28), brass);
    caseMesh.rotation.x = Math.PI * 0.38;
    caseMesh.position.y = 0.52;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 24), dial);
    face.rotation.x = Math.PI * 0.38;
    face.position.set(0, 0.54, 0.05);
    const needle = new THREE.Group();
    needle.name = 'compass_needle';
    needle.position.set(0, 0.55, 0.07);
    needle.rotation.x = Math.PI * 0.38;
    const nRed = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 8), mat(0xef4444, 0.4, 0.3));
    nRed.position.z = -0.1;
    nRed.rotation.x = -Math.PI / 2;
    const nGold = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 8), mat(0x101827, 0.5, 0.3));
    nGold.position.z = 0.1;
    nGold.rotation.x = Math.PI / 2;
    needle.add(nRed, nGold);
    const fob = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 8, 16), brass);
    fob.position.set(0, 0.86, -0.1);
    g.add(caseMesh, face, needle, fob);
    return g;
  },

  // 6. Miniature Skyscraper (Architect)
  skyscraper: () => {
    const g = new THREE.Group();
    addBasePedestal(g, 0x38bdf8);
    const towerMat = mat(0x1e3a8a, 0.55, 0.3);
    const goldTrim = mat(0xf5c451, 0.85, 0.22);
    const glowMat = mat(0xfde047, 0.1, 0.2, 0xf5c451, 0.7);

    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.46), towerMat);
    tier1.position.y = 0.28;
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), glowMat);
    tier2.position.y = 0.6;
    const tier3 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.22), goldTrim);
    tier3.position.y = 0.86;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 12), goldTrim);
    spire.position.y = 1.1;
    g.add(tier1, tier2, tier3, spire);
    return g;
  },

  // 7. Vintage Sports Car (Racer)
  sports_car: () => {
    const g = new THREE.Group();
    const red = mat(0xef4444, 0.55, 0.22);
    const white = mat(0xfff7e6, 0.2, 0.3);
    const glass = mat(0x38bdf8, 0.8, 0.1);
    const tire = mat(0x111827, 0.2, 0.7);
    const rim = mat(0xf5c451, 0.85, 0.2);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.78), red);
    chassis.position.y = 0.18;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.17, 0.79), white);
    stripe.position.y = 0.18;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.36), glass);
    cabin.position.set(0, 0.32, -0.04);

    g.add(chassis, stripe, cabin);
    const wheelPos = [[-0.23, 0.11, 0.22], [0.23, 0.11, 0.22], [-0.23, 0.11, -0.22], [0.23, 0.11, -0.22]];
    wheelPos.forEach(([x, y, z], i) => {
      const wg = new THREE.Group();
      wg.name = `car_wheel_${i}`;
      wg.position.set(x, y, z);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16), tire);
      w.rotation.z = Math.PI / 2;
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.09, 12), rim);
      r.rotation.z = Math.PI / 2;
      wg.add(w, r);
      g.add(wg);
    });
    return g;
  },

  // 8. Royal Crown (Royal)
  crown: () => {
    const g = new THREE.Group();
    addBasePedestal(g, 0xa855f7);
    const gold = mat(0xf5c451, 0.9, 0.18);
    const velvet = mat(0x7e22ce, 0.15, 0.75);
    const ruby = mat(0xef4444, 0.4, 0.15, 0xef4444, 0.5);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.27, 0.22, 24), gold);
    band.position.y = 0.25;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), velvet);
    dome.position.y = 0.36;
    g.add(band, dome);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 8), gold);
      spike.position.set(Math.cos(a) * 0.28, 0.44, Math.sin(a) * 0.28);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), ruby);
      gem.position.set(Math.cos(a) * 0.31, 0.25, Math.sin(a) * 0.31);
      g.add(spike, gem);
    }
    return g;
  },

  // 9. Sailing Ship (Captain)
  ship: () => {
    const g = new THREE.Group();
    addBasePedestal(g, 0x0ea5e9);
    const wood = mat(0x92400e, 0.25, 0.6);
    const gold = mat(0xf5c451, 0.8, 0.25);
    const sailMat = mat(0xfff7e6, 0.1, 0.5);

    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.68), wood);
    hull.position.y = 0.22;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.24, 4), wood);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.23, 0.42);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.68, 10), gold);
    mast.position.set(0, 0.58, 0);
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.04), sailMat);
    sail.name = 'ship_sail';
    sail.position.set(0, 0.62, 0.03);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.02), mat(0x3b82f6, 0.3, 0.4));
    flag.position.set(0.07, 0.9, 0);
    g.add(hull, bow, mast, sail, flag);
    return g;
  },

  // 10. Magic Wand (Magician)
  wand: () => {
    const g = new THREE.Group();
    addBasePedestal(g, 0xc084fc);
    const ebony = mat(0x1e1b4b, 0.5, 0.25);
    const gold = mat(0xf5c451, 0.85, 0.2);
    const starMat = mat(0xfde047, 0.4, 0.15, 0xf5c451, 1.3);

    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.72, 14), ebony);
    stick.rotation.z = -0.35;
    stick.position.set(0, 0.5, 0);
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), starMat);
    tip.name = 'wand_tip';
    tip.position.set(0.13, 0.84, 0);
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 14), gold);
    ferrule.rotation.z = -0.35;
    ferrule.position.set(-0.11, 0.22, 0);
    g.add(stick, tip, ferrule);
    return g;
  },

  // 11. Chef's Hat (Chef)
  chef_hat: () => {
    const g = new THREE.Group();
    addBasePedestal(g, 0xfb7185);
    const white = mat(0xffffff, 0.1, 0.45);
    const red = mat(0xef4444, 0.2, 0.5);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.24, 24), white);
    rim.position.y = 0.26;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.04, 10, 24), red);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.16;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), white);
    puff.scale.set(1, 0.82, 1);
    puff.position.y = 0.56;
    g.add(rim, scarf, puff);
    return g;
  },

  // 12. Miniature Rocket (Astronaut)
  rocket: () => {
    const g = new THREE.Group();
    addBasePedestal(g, 0x22d3ee);
    const silver = mat(0xe2e8f0, 0.85, 0.22);
    const cobalt = mat(0x2563eb, 0.6, 0.28);
    const flameMat = mat(0xf97316, 0.1, 0.2, 0xf97316, 1.5);
    const windowMat = mat(0x38bdf8, 0.3, 0.1, 0x38bdf8, 0.9);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.52, 20), silver);
    body.position.y = 0.48;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 20), cobalt);
    cone.position.y = 0.88;
    const porthole = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 14), windowMat);
    porthole.position.set(0, 0.55, 0.17);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 12), flameMat);
    flame.name = 'rocket_flame';
    flame.rotation.x = Math.PI;
    flame.position.y = 0.18;
    g.add(body, cone, porthole, flame);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.16), cobalt);
      fin.position.set(Math.sin(a) * 0.21, 0.3, Math.cos(a) * 0.21);
      fin.rotation.y = a;
      g.add(fin);
    }
    return g;
  },
};

const npcBuilders = {
  police_officer: () => {
    const g = new THREE.Group();
    const navy = mat(0x1d4ed8, 0.35, 0.45);
    const skin = mat(0xfdba74, 0.1, 0.55);
    const gold = mat(0xf5c451, 0.85, 0.25);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.48, 16), navy);
    torso.position.y = 0.32;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), skin);
    head.position.y = 0.7;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.12, 16), navy);
    cap.position.y = 0.85;
    const badge = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), gold);
    badge.position.set(0, 0.86, 0.19);
    const chestBadge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.03), gold);
    chestBadge.position.set(0.08, 0.42, 0.2);
    g.add(torso, head, cap, badge, chestBadge);
    return g;
  },

  police_cruiser: () => {
    const g = new THREE.Group();
    const enamel = mat(0xf5f3e9, 0.18, 0.29);
    const blue = mat(0x174386, 0.24, 0.28, 0x174386, 0.12);
    const glass = mat(0x294557, 0.22, 0.23);
    const rubber = mat(0x19202a, 0.05, 0.8);
    const red = mat(0xbc2535);
    const green = mat(0x206949);

    const box = (size, position, material, name = '') => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.name = name;
      mesh.position.set(...position);
      g.add(mesh);
    };
    // Nose faces +Z. The bed's center is at Z -0.36 and its floor is Y 0.26.
    box([0.73, 0.13, 1.32], [0, 0.195, 0], blue);
    box([0.66, 0.15, 0.29], [0, 0.32, 0.50], enamel);
    box([0.67, 0.23, 0.36], [0, 0.435, 0.15], glass);
    box([0.70, 0.055, 0.39], [0, 0.566, 0.15], enamel);
    box([0.74, 0.07, 0.05], [0, 0.22, 0.668], blue);
    box([0.68, 0.12, 0.04], [0, 0.325, -0.65], enamel);
    for (const side of [-1, 1]) {
      box([0.055, 0.13, 0.64], [side * 0.35, 0.325, -0.34], enamel);
      box([0.018, 0.036, 0.97], [side * 0.38, 0.30, -0.12], red);
      box([0.02, 0.042, 0.16], [side * 0.382, 0.30, 0.24], green);
      box([0.14, 0.07, 0.03], [side * 0.22, 0.34, 0.653], enamel);
      box([0.13, 0.06, 0.03], [side * 0.23, 0.32, -0.674], red);
      for (const z of [-0.44, 0.44]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 16), rubber);
        wheel.position.set(side * 0.365, 0.15, z);
        wheel.rotation.z = Math.PI / 2;
        g.add(wheel);
      }
    }
    box([0.15, 0.065, 0.11], [-0.095, 0.625, 0.17],
      mat(0xff414e, 0.15, 0.25, 0xff414e, 1.35), 'light_red');
    box([0.15, 0.065, 0.11], [0.095, 0.625, 0.17],
      mat(0x458eff, 0.15, 0.25, 0x458eff, 1.35), 'light_blue');
    return g;
  },
};

function createGableRoof(width, height, depth, material) {
  const halfW = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(0, height);
  shape.lineTo(halfW, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, material);
}

const buildingBuilders = {
  // Classic Monopoly Green House with sculpted overhanging gable roof, cream plinth & warm-lit Moroccan windows
  house: () => {
    const g = new THREE.Group();
    const greenWall = mat(0x26b16a, 0.04, 0.34, 0x159854, 0.14);
    const roofGreen = mat(0x159854, 0.04, 0.30, 0x137946, 0.12);
    const cream = mat(0x9fd487, 0.03, 0.4);
    const cedar = mat(0x5c2d0c, 0.05, 0.55);
    const warmWin = mat(0xfef08a, 0.05, 0.2, 0xfbbf24, 0.72);
    const gold = mat(0xfbbf24, 0.22, 0.26, 0xf59e0b, 0.26);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.075, 0.52), cream);
    plinth.position.y = 0.0375;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.40), greenWall);
    body.position.y = 0.20;
    const roof = createGableRoof(0.58, 0.22, 0.48, roofGreen);
    roof.position.y = 0.335;
    const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.51), cream);
    ridgeCap.position.y = 0.552;
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.075), cream);
    chimney.position.set(0.14, 0.50, -0.09);
    const chimneyTop = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.025, 0.095), gold);
    chimneyTop.position.set(0.14, 0.565, -0.09);

    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.18, 0.025), cream);
    doorFrame.position.set(0, 0.15, 0.202);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.15, 0.03), cedar);
    door.position.set(0, 0.135, 0.208);

    for (const wx of [-0.145, 0.145]) {
      const winF = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.095, 0.025), warmWin);
      winF.position.set(wx, 0.215, 0.203);
      const winB = winF.clone();
      winB.position.z = -0.203;
      g.add(winF, winB);
    }
    for (const sx of [-0.243, 0.243]) {
      const winS = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.09, 0.14), warmWin);
      winS.position.set(sx, 0.21, 0);
      g.add(winS);
    }
    g.add(plinth, body, roof, ridgeCap, chimney, chimneyTop, doorFrame, door);
    return g;
  },
  // Medina Green House (gable qarmoud ridge + horseshoe arch doorway + terrace lantern)
  house_medina: () => {
    const g = new THREE.Group();
    const greenWall = mat(0x22c55e, 0.04, 0.34, 0x16a34a, 0.14);
    const roofGreen = mat(0x16a34a, 0.04, 0.30, 0x15803d, 0.12);
    const cream = mat(0xfff7e6, 0.03, 0.40, 0xfef3c7, 0.08);
    const cedar = mat(0x5c2d0c, 0.05, 0.55);
    const warmWin = mat(0xfef08a, 0.05, 0.2, 0xfbbf24, 0.72);
    const gold = mat(0xfbbf24, 0.22, 0.26, 0xf59e0b, 0.26);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.075, 0.52), cream);
    plinth.position.y = 0.0375;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.29, 0.40), greenWall);
    body.position.y = 0.205;
    const roof = createGableRoof(0.58, 0.22, 0.48, roofGreen);
    roof.position.y = 0.345;
    const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.51), gold);
    ridgeCap.position.y = 0.57;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), gold);
    finial.position.set(0, 0.61, 0.18);

    const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 14), cream);
    arch.rotation.x = Math.PI / 2;
    arch.position.set(0, 0.19, 0.202);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.155, 0.035), cedar);
    door.position.set(0, 0.135, 0.206);

    for (const wx of [-0.145, 0.145]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.095, 0.025), warmWin);
      win.position.set(wx, 0.22, 0.203);
      const winB = win.clone();
      winB.position.z = -0.203;
      g.add(win, winB);
    }
    g.add(plinth, body, roof, ridgeCap, finial, arch, door);
    return g;
  },
  // Riad Green House (stepped cornice + hipped qarmoud gable roof + glowing windows)
  house_riad: () => {
    const g = new THREE.Group();
    const greenWall = mat(0x22c55e, 0.04, 0.34, 0x16a34a, 0.14);
    const roofGreen = mat(0x16a34a, 0.04, 0.30, 0x15803d, 0.12);
    const cream = mat(0xfff7e6, 0.03, 0.40, 0xfef3c7, 0.08);
    const cedar = mat(0x5c2d0c, 0.05, 0.55);
    const warmWin = mat(0xfef08a, 0.05, 0.2, 0xfbbf24, 0.72);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.075, 0.52), cream);
    plinth.position.y = 0.0375;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.27, 0.40), greenWall);
    body.position.y = 0.195;
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.045, 0.44), cream);
    cornice.position.y = 0.34;
    const roof = createGableRoof(0.54, 0.20, 0.44, roofGreen);
    roof.position.y = 0.36;
    const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.47), cream);
    ridgeCap.position.y = 0.565;

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.15, 0.03), cedar);
    door.position.set(0, 0.135, 0.206);
    for (const wx of [-0.14, 0.14]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.09, 0.025), warmWin);
      win.position.set(wx, 0.21, 0.203);
      const winB = win.clone();
      winB.position.z = -0.203;
      g.add(win, winB);
    }
    g.add(plinth, body, cornice, roof, ridgeCap, door);
    return g;
  },
  // Villa Green House (crisp modern gable + wide panoramic warm windows + cedar pergola)
  house_villa: () => {
    const g = new THREE.Group();
    const greenWall = mat(0x22c55e, 0.04, 0.34, 0x16a34a, 0.14);
    const roofGreen = mat(0x16a34a, 0.04, 0.30, 0x15803d, 0.12);
    const cream = mat(0xfff7e6, 0.03, 0.40, 0xfef3c7, 0.08);
    const warmWin = mat(0xfef08a, 0.05, 0.18, 0xfbbf24, 0.74);
    const gold = mat(0xfbbf24, 0.22, 0.26, 0xf59e0b, 0.26);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.075, 0.52), cream);
    plinth.position.y = 0.0375;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.28, 0.41), greenWall);
    body.position.y = 0.20;
    const roof = createGableRoof(0.58, 0.22, 0.48, roofGreen);
    roof.position.y = 0.335;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.51), gold);
    ridge.position.y = 0.56;
    const winF = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.11, 0.03), warmWin);
    winF.position.set(0, 0.21, 0.208);
    const winB = winF.clone();
    winB.position.z = -0.208;
    g.add(plinth, body, roof, ridge, winF, winB);
    return g;
  },
  // Grand Collectible Crimson-Red Monopoly Hotel with stepped wings, twin gables, golden Moroccan crown & portico
  hotel: () => {
    const g = new THREE.Group();
    const redBody = mat(0xef4444, 0.04, 0.32, 0xdc2626, 0.16);
    const roofRed = mat(0xdc2626, 0.04, 0.28, 0xb91c1c, 0.14);
    const cream = mat(0xfff7e6, 0.03, 0.40, 0xfef3c7, 0.08);
    const gold = mat(0xfbbf24, 0.22, 0.26, 0xf59e0b, 0.28);
    const warmWin = mat(0xfef08a, 0.05, 0.18, 0xfbbf24, 0.76);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.085, 0.66), cream);
    plinth.position.y = 0.0425;

    // Wide lower 2-story colonnade wing
    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.34, 0.50), redBody);
    mainWing.position.y = 0.245;
    const wingCornice = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 0.54), gold);
    wingCornice.position.y = 0.43;

    // Grand projecting front portico entrance
    const portico = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.12), cream);
    portico.position.set(0, 0.195, 0.27);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.15), gold);
    awning.position.set(0, 0.325, 0.28);

    // Tall central luxury tower
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.42), redBody);
    tower.position.y = 0.61;
    const towerCrown = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.055, 0.48), gold);
    towerCrown.position.y = 0.79;
    const towerRoof = createGableRoof(0.54, 0.24, 0.48, roofRed);
    towerRoof.position.y = 0.81;
    const ridgeCrest = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.045, 0.50), gold);
    ridgeCrest.position.y = 1.055;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), gold);
    finial.position.y = 1.11;

    // Warm-lit windows on front, back, and tower
    for (const wx of [-0.28, -0.17, 0.17, 0.28]) {
      const wf = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.03), warmWin);
      wf.position.set(wx, 0.28, 0.252);
      const wb = wf.clone();
      wb.position.z = -0.252;
      g.add(wf, wb);
    }
    for (const tx of [-0.13, 0, 0.13]) {
      const tf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.03), warmWin);
      tf.position.set(tx, 0.61, 0.212);
      const tb = tf.clone();
      tb.position.z = -0.212;
      g.add(tf, tb);
    }
    g.add(plinth, mainWing, wingCornice, portico, awning, tower, towerCrown, towerRoof, ridgeCrest, finial);
    return g;
  },
  // Grand Moroccan Resort Red Hotel (wide wings + central octagonal cupola dome + gold trim)
  hotel_resort: () => {
    const g = new THREE.Group();
    const redBody = mat(0xef4444, 0.04, 0.32, 0xdc2626, 0.16);
    const roofRed = mat(0xdc2626, 0.04, 0.28, 0xb91c1c, 0.14);
    const cream = mat(0xfff7e6, 0.03, 0.40, 0xfef3c7, 0.08);
    const gold = mat(0xfbbf24, 0.22, 0.26, 0xf59e0b, 0.28);
    const warmWin = mat(0xfef08a, 0.05, 0.18, 0xfbbf24, 0.76);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.085, 0.66), cream);
    plinth.position.y = 0.0425;
    const baseWing = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.32, 0.50), redBody);
    baseWing.position.y = 0.235;
    const wingBand = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.05, 0.54), gold);
    wingBand.position.y = 0.41;

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.42), redBody);
    upper.position.y = 0.57;
    const upperCrown = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.055, 0.48), gold);
    upperCrown.position.y = 0.735;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), roofRed);
    dome.position.y = 0.75;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.17, 10), gold);
    finial.position.y = 1.02;

    const portico = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.12), cream);
    portico.position.set(0, 0.185, 0.27);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.045, 0.15), gold);
    awning.position.set(0, 0.305, 0.28);

    for (const wx of [-0.28, -0.17, 0.17, 0.28]) {
      const wf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.03), warmWin);
      wf.position.set(wx, 0.26, 0.252);
      const wb = wf.clone();
      wb.position.z = -0.252;
      g.add(wf, wb);
    }
    for (const tx of [-0.13, 0, 0.13]) {
      const tf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.03), warmWin);
      tf.position.set(tx, 0.57, 0.212);
      const tb = tf.clone();
      tb.position.z = -0.212;
      g.add(tf, tb);
    }
    g.add(plinth, baseWing, wingBand, upper, upperCrown, dome, finial, portico, awning);
    return g;
  },
};

(async () => {
  const selected = new Set(process.argv.slice(2));
  for (const [name, fn] of Object.entries(builders)) {
    if (selected.size && !selected.has(name)) continue;
    const sz = await exportGLB(fn(), path.join('public', 'models', 'tokens', `${name}.glb`));
    console.log(`Exported tokens/${name}.glb (${sz} bytes)`);
  }
  for (const [name, fn] of Object.entries(npcBuilders)) {
    if (selected.size && !selected.has(name)) continue;
    const sz = await exportGLB(fn(), path.join('public', 'models', 'npcs', `${name}.glb`));
    console.log(`Exported npcs/${name}.glb (${sz} bytes)`);
  }
  for (const [name, fn] of Object.entries(buildingBuilders)) {
    if (selected.size && !selected.has(name)) continue;
    const sz = await exportGLB(fn(), path.join('public', 'models', 'buildings', `${name}.glb`));
    console.log(`Exported buildings/${name}.glb (${sz} bytes)`);
  }
})();
