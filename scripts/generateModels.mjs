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
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.96), mat(0x0f172a, 0.5, 0.3));
    body.position.y = 0.16;
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.44), mat(0xffffff, 0.2, 0.35));
    door.position.y = 0.16;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.46), mat(0x38bdf8, 0.6, 0.15));
    cabin.position.set(0, 0.34, -0.02);
    const lightRed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.12), mat(0xef4444, 0.2, 0.2, 0xef4444, 1.8));
    lightRed.name = 'light_red';
    lightRed.position.set(-0.09, 0.46, 0);
    const lightBlue = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.12), mat(0x3b82f6, 0.2, 0.2, 0x3b82f6, 1.8));
    lightBlue.name = 'light_blue';
    lightBlue.position.set(0.09, 0.46, 0);
    g.add(body, door, cabin, lightRed, lightBlue);
    return g;
  },
};

const buildingBuilders = {
  house: () => {
    const g = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.4), mat(0x16a34a, 0.25, 0.45));
    wall.position.y = 0.14;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.24, 4), mat(0x15803d, 0.3, 0.4));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.4;
    g.add(wall, roof);
    return g;
  },
  hotel: () => {
    const g = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.48), mat(0xdc2626, 0.35, 0.35));
    tower.position.y = 0.28;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.52), mat(0xf5c451, 0.85, 0.22));
    trim.position.y = 0.56;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.24, 4), mat(0xf5c451, 0.85, 0.22));
    spire.rotation.y = Math.PI / 4;
    spire.position.y = 0.7;
    g.add(tower, trim, spire);
    return g;
  },
};

(async () => {
  for (const [name, fn] of Object.entries(builders)) {
    const sz = await exportGLB(fn(), path.join('public', 'models', 'tokens', `${name}.glb`));
    console.log(`Exported tokens/${name}.glb (${sz} bytes)`);
  }
  for (const [name, fn] of Object.entries(npcBuilders)) {
    const sz = await exportGLB(fn(), path.join('public', 'models', 'npcs', `${name}.glb`));
    console.log(`Exported npcs/${name}.glb (${sz} bytes)`);
  }
  for (const [name, fn] of Object.entries(buildingBuilders)) {
    const sz = await exportGLB(fn(), path.join('public', 'models', 'buildings', `${name}.glb`));
    console.log(`Exported buildings/${name}.glb (${sz} bytes)`);
  }
})();
