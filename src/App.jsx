import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";

const VIEW_POINTS = {
  full: { position: new THREE.Vector3(12, 8, 14), target: new THREE.Vector3(0, 1.2, 0) },
  door: { position: new THREE.Vector3(12, 8, 14), target: new THREE.Vector3(0, 1.2, 0) },
  home: { position: new THREE.Vector3(5.6, 4.3, 6.4), target: new THREE.Vector3(2, 1.2, 0.4) },
  garden: { position: new THREE.Vector3(0.2, 4.7, 11.5), target: new THREE.Vector3(0.4, 1, 0.2) }
};

const FEATURE_VIEW_POINTS = {
  closet: { position: new THREE.Vector3(1.4, 2.8, 4.9), target: new THREE.Vector3(-1.15, 0.9, -1.55) },
  kitchen: { position: new THREE.Vector3(5.2, 2.8, 2.6), target: new THREE.Vector3(2.62, 0.85, -1.35) },
  bathroom: { position: new THREE.Vector3(4.25, 2.45, 3.7), target: new THREE.Vector3(1.0, 0.75, -1.22) },
  cleaning: { position: new THREE.Vector3(3.35, 2.25, 4.6), target: new THREE.Vector3(-0.35, 0.45, 0.55) },
  diy: { position: new THREE.Vector3(4.5, 2.7, 5.0), target: new THREE.Vector3(0.6, 0.9, 1.05) }
};

const AREA_COPY = {
  door: {
    title: "Magic Door",
    text: "The House Mode System changes the whole house and the whole world."
  },
  home: {
    title: "Smart DIY Home",
    text: "Smart closet, kitchen, bathroom, cleaning, and DIY furniture work together inside the house."
  },
  garden: {
    title: "Rainbow Garden",
    text: "The rainbow garden surrounds the house with sunflowers, pink paths, and soft magical light."
  }
};

const FURNITURE = {
  sofa: { label: "Sofa Sticker", icon: "🛋" },
  bed: { label: "Bed Sticker", icon: "🛏" },
  table: { label: "Table Sticker", icon: "🪑" },
  lamp: { label: "Lamp Sticker", icon: "💡" }
};

const SMART_FEATURES = [
  { key: "closet", label: "Smart Closet" },
  { key: "kitchen", label: "Smart Kitchen" },
  { key: "bathroom", label: "Smart Bathroom" },
  { key: "cleaning", label: "Auto Cleaning" },
  { key: "diy", label: "DIY Furniture Generator" }
];

const FEATURE_MESSAGES = {
  closet: "Closet Organized!",
  kitchen: "Food Ready!",
  bathroom: "Bath Ready!",
  cleaning: "Room Cleaned!",
  diy: "Choose a sticker to create furniture."
};

const CREATED_MESSAGES = {
  sofa: "Sofa Created!",
  bed: "Bed Created!",
  table: "Table Created!",
  lamp: "Lamp Created!"
};

const FURNITURE_SPOTS = {
  bed: { position: [-0.82, 0.24, -1.25], rotation: 0 },
  sofa: { position: [0.1, 0.24, 1.18], rotation: 0 },
  table: { position: [2.55, 0.2, -1.05], rotation: 0.05 },
  lamp: { position: [-1.18, 0.12, 0.45], rotation: 0 }
};

const MODE_LOOKS = {
  party: {
    background: new THREE.Color(0x101232),
    fog: new THREE.Color(0x211744),
    ambient: 1.55,
    sun: 2.55,
    pink: 4.1,
    city: 1,
    nature: 0,
    houseScale: 1.13
  },
  alone: {
    background: new THREE.Color(0xf3f0ff),
    fog: new THREE.Color(0xe8f5ff),
    ambient: 1.45,
    sun: 1.25,
    pink: 1.35,
    city: 0,
    nature: 1,
    houseScale: 0.88
  }
};

function makeLabel(title, text) {
  const wrap = document.createElement("div");
  wrap.className = "scene-label";
  wrap.innerHTML = `<strong>${title}</strong><span>${text}</span>`;
  return new CSS2DObject(wrap);
}

function makeEmojiBadge(emoji, text = "") {
  const wrap = document.createElement("div");
  wrap.className = "emoji-badge";
  wrap.innerHTML = `<strong>${emoji}</strong>${text ? `<span>${text}</span>` : ""}`;
  const badge = new CSS2DObject(wrap);
  badge.userData.baseOpacity = 1;
  return badge;
}

function roundedBox(width, height, depth, color, opacity = 1) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      roughness: 0.55,
      metalness: 0.03
    })
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addCornerCaps(group, width, depth, y, color, radius = 0.12) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.5 });
  for (const x of [-width / 2, width / 2]) {
    for (const z of [-depth / 2, depth / 2]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 10), material);
      cap.position.set(x, y, z);
      cap.scale.y = 0.6;
      cap.castShadow = true;
      group.add(cap);
    }
  }
}

function createWindow(width = 0.62, height = 0.48, color = 0xbcecff) {
  const group = new THREE.Group();
  const glass = roundedBox(width, height, 0.035, color, 0.42);
  glass.material.metalness = 0;
  glass.material.roughness = 0.08;
  group.add(glass);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const pieces = [
    [width + 0.08, 0.045, 0.05, 0, height / 2 + 0.02, 0],
    [width + 0.08, 0.045, 0.05, 0, -height / 2 - 0.02, 0],
    [0.045, height + 0.08, 0.05, -width / 2 - 0.02, 0, 0],
    [0.045, height + 0.08, 0.05, width / 2 + 0.02, 0, 0],
    [0.035, height, 0.055, 0, 0, 0],
    [width, 0.035, 0.055, 0, 0, 0]
  ];
  pieces.forEach(([w, h, d, x, y, z]) => {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
    piece.position.set(x, y, z);
    group.add(piece);
  });
  return group;
}

function createArchWindow(width = 0.7, height = 0.88, color = 0xbcecff) {
  const group = new THREE.Group();
  const glass = roundedBox(width, height * 0.72, 0.035, color, 0.38);
  glass.position.y = -height * 0.08;
  glass.material.roughness = 0.08;
  group.add(glass);
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(width * 0.5, 0.035, 12, 40, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
  );
  arch.rotation.z = Math.PI;
  arch.position.y = height * 0.28;
  group.add(arch);
  const sill = roundedBox(width + 0.18, 0.07, 0.06, 0xffffff, 0.92);
  sill.position.y = -height * 0.48;
  group.add(sill);
  const divider = roundedBox(0.035, height * 0.68, 0.055, 0xffffff, 0.92);
  divider.position.y = -height * 0.12;
  group.add(divider);
  return group;
}

function createColumn(height = 1.6, color = 0xffffff) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.36 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, height, 18), mat);
  shaft.position.y = height / 2;
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 10), mat);
  top.scale.y = 0.32;
  top.position.y = height + 0.04;
  const base = roundedBox(0.24, 0.06, 0.24, color, 0.95);
  base.position.y = 0.03;
  group.add(shaft, top, base);
  return group;
}

function createScallopTrim(length, y, z, xStart, color = 0xffeff8) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.42 });
  const count = 16;
  for (let i = 0; i < count; i += 1) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 8), mat);
    bead.scale.y = 0.45;
    bead.position.set(xStart + (i / (count - 1)) * length, y, z);
    group.add(bead);
  }
  return group;
}

function createDreamHouseDressing() {
  const group = new THREE.Group();
  const basePorch = roundedBox(2.15, 0.12, 0.85, 0xfff7fd, 0.78);
  basePorch.position.set(1.55, 0.42, 2.05);
  group.add(basePorch);
  for (const x of [0.72, 1.28, 2.38]) {
    const column = createColumn(1.55);
    column.position.set(x, 0.42, 1.9);
    group.add(column);
  }
  const portico = roundedBox(2.35, 0.12, 0.38, 0xff9fd0, 0.9);
  portico.position.set(1.55, 2.1, 1.95);
  group.add(portico);
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(1.25, 0.58, 4),
    new THREE.MeshStandardMaterial({ color: 0xff78bd, roughness: 0.42, transparent: true, opacity: 0.92 })
  );
  crown.position.set(1.55, 2.48, 1.95);
  crown.rotation.y = Math.PI / 4;
  group.add(crown);
  const leftTower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.52, 2.35, 28),
    new THREE.MeshStandardMaterial({ color: 0xffeff8, transparent: true, opacity: 0.72, roughness: 0.35 })
  );
  leftTower.position.set(-1.62, 1.34, 1.18);
  group.add(leftTower);
  const rightTower = leftTower.clone();
  rightTower.position.set(3.72, 1.34, 0.95);
  group.add(rightTower);
  for (const [x, z] of [[-1.62, 1.18], [3.72, 0.95]]) {
    const towerRoof = new THREE.Mesh(
      new THREE.ConeGeometry(0.58, 0.72, 28),
      new THREE.MeshStandardMaterial({ color: 0xff84c4, roughness: 0.45 })
    );
    towerRoof.position.set(x, 2.9, z);
    group.add(towerRoof);
    const window = createArchWindow(0.38, 0.62, 0xdff5ff);
    window.position.set(x, 1.55, z + 0.47);
    group.add(window);
  }
  const frontArch = createArchWindow(0.86, 1.05, 0xc9eeff);
  frontArch.position.set(1.58, 1.48, 2.245);
  group.add(frontArch);
  group.add(createScallopTrim(5.65, 2.34, 2.29, -1.72, 0xffeef8));
  group.add(createScallopTrim(5.65, 0.34, 2.25, -1.72, 0xffffff));
  return group;
}

function createInteriorVignettes() {
  const group = new THREE.Group();
  const closet = roundedBox(0.68, 0.92, 0.2, 0xff9fcd, 0.86);
  closet.position.set(-1.35, 0.72, -1.78);
  group.add(closet);
  const closetMirror = roundedBox(0.22, 0.65, 0.035, 0xdaf6ff, 0.45);
  closetMirror.position.set(-1.35, 0.78, -1.66);
  group.add(closetMirror);
  const kitchenCounter = roundedBox(1.05, 0.38, 0.28, 0xfff3c1, 0.88);
  kitchenCounter.position.set(2.7, 0.42, -1.74);
  group.add(kitchenCounter);
  const bathTub = roundedBox(0.88, 0.28, 0.48, 0xffffff, 0.8);
  bathTub.position.set(1.05, 0.38, -1.52);
  group.add(bathTub);
  const coffeeTable = roundedBox(0.68, 0.12, 0.42, 0xade7f4, 0.82);
  coffeeTable.position.set(0.72, 0.36, 0.72);
  group.add(coffeeTable);
  const cleaningBot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 0.08, 28),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.08 })
  );
  cleaningBot.position.set(-0.55, 0.28, 0.55);
  cleaningBot.userData.cleaningBot = true;
  group.add(cleaningBot);
  return group;
}

function createFeatureFeedback() {
  const root = new THREE.Group();

  const closet = new THREE.Group();
  closet.userData.featureKey = "closet";
  closet.position.set(-1.25, 0.38, -1.43);
  const rod = roundedBox(0.76, 0.035, 0.035, 0xffffff, 0.95);
  rod.position.set(0, 0.76, 0);
  closet.add(rod);
  [0xff8ac5, 0xc7adff, 0x8fdcf4, 0xffe58a].forEach((color, index) => {
    const hanger = roundedBox(0.12, 0.48, 0.035, color, 0.9);
    hanger.position.set(-0.3 + index * 0.2, 0.45, 0);
    hanger.userData.cloth = true;
    hanger.userData.homeX = hanger.position.x;
    hanger.userData.phase = index * 0.7;
    closet.add(hanger);
  });
  ["👗", "👕", "👠", "👜"].forEach((emoji, index) => {
    const badge = makeEmojiBadge(emoji);
    badge.position.set(-0.55 + index * 0.36, 0.98, 0.03);
    badge.userData.organizedItem = true;
    badge.userData.homeX = badge.position.x;
    badge.userData.homeY = badge.position.y;
    badge.userData.phase = index * 0.65;
    closet.add(badge);
  });
  const closetText = makeEmojiBadge("✨", "Closet Organized!");
  closetText.position.set(0, 1.35, 0.02);
  closet.add(closetText);
  root.add(closet);

  const kitchen = new THREE.Group();
  kitchen.userData.featureKey = "kitchen";
  kitchen.position.set(2.58, 0.68, -1.36);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.035, 32), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }));
  kitchen.add(plate);
  const pizza = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.035, 32), new THREE.MeshStandardMaterial({ color: 0xffc45c, roughness: 0.65 }));
  pizza.position.set(-0.15, 0.06, 0.02);
  pizza.userData.food = true;
  pizza.userData.phase = 0;
  kitchen.add(pizza);
  const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.16, 24), new THREE.MeshStandardMaterial({ color: 0xff9ccc, roughness: 0.55 }));
  cake.position.set(0.2, 0.11, -0.04);
  cake.userData.food = true;
  cake.userData.phase = 0.7;
  kitchen.add(cake);
  const drink = roundedBox(0.12, 0.34, 0.12, 0x8fdcf4, 0.7);
  drink.position.set(0.02, 0.2, 0.22);
  drink.userData.food = true;
  drink.userData.phase = 1.2;
  kitchen.add(drink);
  [
    ["🍕", -0.42, 0.42, 0.04],
    ["🍔", -0.12, 0.5, 0.08],
    ["🍰", 0.18, 0.46, 0.02],
    ["🥤", 0.46, 0.54, 0.1]
  ].forEach(([emoji, x, y, z], index) => {
    const food = makeEmojiBadge(emoji);
    food.position.set(x, y, z);
    food.userData.food = true;
    food.userData.phase = index * 0.55;
    kitchen.add(food);
  });
  const kitchenText = makeEmojiBadge("✨", "Food Ready!");
  kitchenText.position.set(0.1, 0.96, 0.02);
  kitchen.add(kitchenText);
  root.add(kitchen);

  const bathroom = new THREE.Group();
  bathroom.userData.featureKey = "bathroom";
  bathroom.position.set(1.05, 0.52, -1.16);
  const bathBomb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 12), new THREE.MeshStandardMaterial({ color: 0xc7adff, roughness: 0.45 }));
  bathBomb.position.set(-0.24, 0.12, 0.06);
  bathroom.add(bathBomb);
  for (let i = 0; i < 9; i += 1) {
    const bubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.055 + (i % 3) * 0.012, 14, 10),
      new THREE.MeshPhysicalMaterial({ color: 0xdff7ff, transparent: true, opacity: 0.55, roughness: 0.05, transmission: 0.3 })
    );
    bubble.position.set(-0.35 + (i % 5) * 0.16, 0.05 + Math.floor(i / 5) * 0.08, -0.14 + (i % 2) * 0.25);
    bubble.userData.bubble = true;
    bubble.userData.baseY = bubble.position.y;
    bubble.userData.phase = i * 0.55;
    bathroom.add(bubble);
  }
  const bottle = roundedBox(0.1, 0.34, 0.1, 0xff9ccc, 0.85);
  bottle.position.set(0.34, 0.14, -0.22);
  bathroom.add(bottle);
  [
    ["🛁", -0.38, 0.44, 0.02],
    ["🫧", -0.08, 0.58, 0.04],
    ["🌸", 0.2, 0.46, 0.02],
    ["💧", 0.42, 0.56, 0.04]
  ].forEach(([emoji, x, y, z], index) => {
    const bathItem = makeEmojiBadge(emoji);
    bathItem.position.set(x, y, z);
    bathItem.userData.bubble = true;
    bathItem.userData.baseY = y;
    bathItem.userData.phase = index * 0.6;
    bathroom.add(bathItem);
  });
  const bathText = makeEmojiBadge("✨", "Bath Ready!");
  bathText.position.set(0.08, 0.96, 0.02);
  bathroom.add(bathText);
  root.add(bathroom);

  const cleaning = new THREE.Group();
  cleaning.userData.featureKey = "cleaning";
  cleaning.position.set(-0.32, 0.26, 0.6);
  const robotBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.25, 0.09, 32),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.08 })
  );
  robotBase.position.set(0, 0.05, 0);
  robotBase.userData.cleaningFeedbackBot = true;
  cleaning.add(robotBase);
  const robotIcon = makeEmojiBadge("🤖");
  robotIcon.position.set(0, 0.34, 0);
  robotIcon.userData.cleaningFeedbackBot = true;
  cleaning.add(robotIcon);
  for (let i = 0; i < 8; i += 1) {
    const dust = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xb18d86, transparent: true, opacity: 0.7 })
    );
    dust.position.set(-0.62 + i * 0.16, 0.04, 0.26 + Math.sin(i) * 0.24);
    dust.userData.dust = true;
    dust.userData.phase = i * 0.4;
    cleaning.add(dust);
  }
  for (let i = 0; i < 12; i += 1) {
    const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
    sparkle.position.set(Math.cos(i) * 0.55, 0.08 + (i % 3) * 0.08, Math.sin(i * 1.7) * 0.38);
    sparkle.userData.sparkle = true;
    sparkle.userData.phase = i * 0.45;
  cleaning.add(sparkle);
  }
  const cleanText = makeEmojiBadge("✨", "Room Cleaned!");
  cleanText.position.set(0.05, 0.78, 0.02);
  cleaning.add(cleanText);
  root.add(cleaning);

  const diy = new THREE.Group();
  diy.userData.featureKey = "diy";
  diy.position.set(0.62, 0.7, 1.05);
  [
    [0xff9ccc, "🛋"],
    [0xc7adff, "🛏"],
    [0x98d9ef, "🪑"],
    [0xffe58a, "💡"]
  ].forEach(([color, emoji], index) => {
    const card = roundedBox(0.24, 0.32, 0.025, color, 0.9);
    card.position.set(-0.36 + index * 0.24, 0.15 + (index % 2) * 0.12, 0);
    card.userData.stickerCard = true;
    card.userData.baseY = card.position.y;
    card.userData.phase = index * 0.8;
    diy.add(card);
    const badge = makeEmojiBadge(emoji);
    badge.position.set(card.position.x, card.position.y + 0.32, 0.04);
    badge.userData.stickerCard = true;
    badge.userData.baseY = badge.position.y;
    badge.userData.phase = index * 0.8;
    diy.add(badge);
  });
  const diyText = makeEmojiBadge("✨", "Pick a sticker!");
  diyText.position.set(0, 0.78, 0.04);
  diy.add(diyText);
  root.add(diy);

  return root;
}

function createSmallFlower(x, z, color, scale = 1) {
  const group = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015 * scale, 0.02 * scale, 0.35 * scale, 8),
    new THREE.MeshStandardMaterial({ color: 0x7fbf78 })
  );
  stem.position.y = 0.17 * scale;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.09 * scale, 12, 8),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55 })
  );
  head.scale.set(1.35, 0.65, 1.35);
  head.position.y = 0.38 * scale;
  group.add(stem, head);
  group.position.set(x, 0, z);
  return group;
}

function createWorldPortalAura() {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff8ecd, transparent: true, opacity: 0.22, depthWrite: false });
  const vertical = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.035, 12, 120), ringMat.clone());
  vertical.rotation.y = Math.PI / 2.9;
  vertical.position.set(-0.25, 2.0, 0);
  vertical.userData.baseOpacity = 0.22;
  const groundRing = new THREE.Mesh(new THREE.TorusGeometry(5.15, 0.045, 12, 120), ringMat.clone());
  groundRing.rotation.x = Math.PI / 2;
  groundRing.position.y = 0.07;
  groundRing.userData.baseOpacity = 0.16;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.58, 5.2, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffc8e8, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })
  );
  beam.position.set(-5.85, 2.6, -0.35);
  beam.userData.baseOpacity = 0.1;
  group.add(vertical, groundRing, beam);
  return group;
}

function createStairs() {
  const group = new THREE.Group();
  for (let i = 0; i < 4; i += 1) {
    const step = roundedBox(1.05 + i * 0.2, 0.1, 0.28, 0xfbe8f3);
    step.position.set(3.2, 0.08 + i * 0.09, 2.0 + i * 0.23);
    group.add(step);
  }
  return group;
}

function setGroupOpacity(group, opacity) {
  group.traverse((node) => {
    if (node.element) {
      node.element.style.opacity = String(opacity * (node.userData.baseOpacity ?? 1));
    }
    if (node.material) {
      node.material.transparent = true;
      node.material.opacity = opacity * (node.userData.baseOpacity ?? 1);
    }
  });
}

function createNatureBackdrop() {
  const group = new THREE.Group();
  group.position.set(0, 0, -7.3);
  const lake = new THREE.Mesh(
    new THREE.CircleGeometry(3.2, 48),
    new THREE.MeshPhysicalMaterial({ color: 0x8bdcff, transparent: true, opacity: 0.55, roughness: 0.08, transmission: 0.25 })
  );
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(-2.8, 0.08, 0.2);
  lake.userData.baseOpacity = 0.55;
  group.add(lake);
  for (let i = 0; i < 5; i += 1) {
    const mountain = new THREE.Mesh(
      new THREE.ConeGeometry(1.1 + i * 0.12, 2.1 + i * 0.25, 4),
      new THREE.MeshStandardMaterial({ color: i % 2 ? 0xb6a6ff : 0xc7e6ff, transparent: true, opacity: 0.85, roughness: 0.7 })
    );
    mountain.position.set(-4 + i * 1.65, 1.05, -0.65);
    mountain.rotation.y = Math.PI / 4;
    mountain.userData.baseOpacity = 0.85;
    group.add(mountain);
  }
  for (let i = 0; i < 12; i += 1) {
    const trunk = roundedBox(0.09, 0.5, 0.09, 0x9b6f56);
    trunk.position.set(-5.4 + i * 0.9, 0.25, 1.0 + Math.sin(i) * 0.45);
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.8, 12), new THREE.MeshStandardMaterial({ color: 0x91cfa4, transparent: true, opacity: 0.85 }));
    top.position.set(trunk.position.x, 0.85, trunk.position.z);
    trunk.userData.baseOpacity = 1;
    top.userData.baseOpacity = 0.85;
    group.add(trunk, top);
  }
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff8d8, transparent: true, opacity: 0.9 })
  );
  moon.position.set(4.6, 3.8, -0.3);
  moon.userData.baseOpacity = 0.9;
  group.add(moon);
  for (let i = 0; i < 26; i += 1) {
    const flower = createSmallFlower(-6 + (i % 13) * 0.9, 1.8 + Math.floor(i / 13) * 0.55 + Math.sin(i) * 0.12, i % 2 ? 0xff9ccc : 0xffe58a, 0.85);
    flower.userData.baseOpacity = 1;
    group.add(flower);
  }
  return group;
}

function createCityBackdrop() {
  const group = new THREE.Group();
  group.position.set(0, 0, -7.4);
  const nightBase = roundedBox(15.5, 4.4, 0.08, 0x121331, 0.88);
  nightBase.position.set(0, 2.2, -0.68);
  nightBase.userData.baseOpacity = 0.88;
  group.add(nightBase);
  for (let i = 0; i < 20; i += 1) {
    const height = 1.7 + (i % 6) * 0.58;
    const width = 0.46 + (i % 4) * 0.12;
    const building = roundedBox(width, height, 0.48, i % 2 ? 0x1b1d4f : 0x30215f, 0.96);
    building.position.set(-7.2 + i * 0.78, height / 2, -0.3 + Math.sin(i) * 0.2);
    building.userData.baseOpacity = 0.96;
    group.add(building);
    for (let row = 0; row < 7; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        if (0.38 + row * 0.35 > height - 0.1) continue;
        const light = roundedBox(0.07, 0.08, 0.025, (row + col + i) % 3 ? 0xffec8a : 0xff55ce, 1);
        light.position.set(building.position.x - 0.11 + col * 0.22, 0.38 + row * 0.35, -0.03);
        light.userData.baseOpacity = 0.95;
        light.userData.cityWindow = true;
        light.userData.phase = i * 0.2 + row * 0.45 + col;
        group.add(light);
      }
    }
  }
  const highway = roundedBox(12.2, 0.055, 1.08, 0x181a2f, 0.9);
  highway.position.set(0, 0.07, 1.22);
  highway.userData.baseOpacity = 0.9;
  group.add(highway);
  for (let i = 0; i < 13; i += 1) {
    const lane = roundedBox(0.42, 0.025, 0.035, 0xffe58a, 0.85);
    lane.position.set(-5.7 + i * 0.95, 0.13, 1.22);
    lane.userData.baseOpacity = 0.85;
    group.add(lane);
  }
  for (let i = 0; i < 9; i += 1) {
    const carLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 8),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff3ec8 : 0x75f4ff, transparent: true, opacity: 1 })
    );
    carLight.position.set(-5.6 + i * 1.35, 0.23, 0.78 + (i % 3) * 0.22);
    carLight.userData.baseOpacity = 1;
    carLight.userData.cityMover = true;
    carLight.userData.speed = 0.7 + (i % 4) * 0.15;
    carLight.userData.offset = i * 1.4;
    group.add(carLight);
  }
  for (let i = 0; i < 9; i += 1) {
    const sign = roundedBox(0.45, 0.18, 0.04, i % 2 ? 0xff4fc3 : 0x75f4ff, 0.96);
    sign.position.set(-5.6 + i * 1.4, 1.15 + (i % 2) * 0.45, 0.08);
    sign.userData.baseOpacity = 0.9;
    group.add(sign);
  }
  const cityText = makeEmojiBadge("🌃", "Downtown Night City");
  cityText.position.set(0, 4.25, 0.12);
  group.add(cityText);
  return group;
}

function createStarField() {
  const group = new THREE.Group();
  const starGeometry = new THREE.SphereGeometry(0.035, 8, 8);
  const starMaterial = new THREE.MeshBasicMaterial({ color: 0xfff3a8 });
  for (let i = 0; i < 95; i += 1) {
    const star = new THREE.Mesh(starGeometry, starMaterial.clone());
    star.position.set(
      THREE.MathUtils.randFloatSpread(17),
      THREE.MathUtils.randFloat(2.8, 7.5),
      THREE.MathUtils.randFloatSpread(15)
    );
    star.userData.twinkle = Math.random() * Math.PI * 2;
    group.add(star);
  }
  return group;
}

function createSunflower(x, z, scale = 1) {
  const flower = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025 * scale, 0.035 * scale, 0.75 * scale, 8),
    new THREE.MeshStandardMaterial({ color: 0x78b66b })
  );
  stem.position.y = 0.38 * scale;
  flower.add(stem);

  const center = new THREE.Mesh(
    new THREE.SphereGeometry(0.12 * scale, 16, 10),
    new THREE.MeshStandardMaterial({ color: 0x7a4b25, roughness: 0.8 })
  );
  center.position.y = 0.82 * scale;
  flower.add(center);

  const petalMat = new THREE.MeshStandardMaterial({ color: 0xffd95c, roughness: 0.6 });
  for (let i = 0; i < 12; i += 1) {
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.085 * scale, 10, 8), petalMat);
    const angle = (i / 12) * Math.PI * 2;
    petal.scale.set(0.75, 0.25, 1.5);
    petal.position.set(Math.cos(angle) * 0.18 * scale, 0.82 * scale + Math.sin(angle) * 0.18 * scale, 0);
    petal.rotation.z = angle;
    flower.add(petal);
  }
  flower.position.set(x, 0, z);
  flower.rotation.y = THREE.MathUtils.randFloat(-0.4, 0.4);
  return flower;
}

function createRainbowBarrier() {
  const group = new THREE.Group();
  const colors = [0xff8bc8, 0xffe58a, 0x8fe6ff, 0xb69cff, 0xffffff];
  colors.forEach((color, index) => {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(5.2 + index * 0.18, 0.035, 12, 96, Math.PI),
      new THREE.MeshPhysicalMaterial({
        color,
        transparent: true,
        opacity: 0.34,
        roughness: 0.12,
        metalness: 0,
        transmission: 0.35,
        clearcoat: 1
      })
    );
    arc.rotation.set(0, 0, Math.PI);
    arc.position.set(0, 0.4 + index * 0.05, -2.1);
    group.add(arc);
  });

  const mist = new THREE.Mesh(
    new THREE.SphereGeometry(5.85, 48, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffc5e2,
      transparent: true,
      opacity: 0.09,
      side: THREE.BackSide,
      depthWrite: false
    })
  );
  mist.scale.set(1.08, 0.52, 0.85);
  mist.position.y = 1.4;
  group.add(mist);
  return group;
}

function createFurniture(kind, index) {
  const group = new THREE.Group();
  const spot = FURNITURE_SPOTS[kind] || { position: [0, 0.2, 0], rotation: 0 };
  group.position.set(...spot.position);
  group.rotation.y = spot.rotation + index * 0.015;
  group.userData.birth = performance.now();
  const emojiByKind = { sofa: "🛋", bed: "🛏", table: "🪑", lamp: "💡" };

  if (kind === "sofa") {
    group.add(roundedBox(1.05, 0.34, 0.44, 0xff91c8));
    const back = roundedBox(1.05, 0.5, 0.14, 0xff72bb);
    back.position.set(0, 0.2, -0.26);
    group.add(back);
    const cushion = roundedBox(0.42, 0.12, 0.24, 0xfff1fa);
    cushion.position.set(-0.25, 0.28, -0.02);
    group.add(cushion);
    const badge = makeEmojiBadge(emojiByKind.sofa, "Sofa");
    badge.position.set(0, 0.9, 0);
    group.add(badge);
  }
  if (kind === "bed") {
    group.add(roundedBox(1.1, 0.22, 0.72, 0xf8f3ec));
    const blanket = roundedBox(0.92, 0.12, 0.48, 0xc7adff);
    blanket.position.set(0, 0.16, 0.07);
    group.add(blanket);
    const pillow = roundedBox(0.42, 0.14, 0.2, 0xffffff);
    pillow.position.set(-0.3, 0.22, -0.18);
    group.add(pillow);
    const badge = makeEmojiBadge(emojiByKind.bed, "Bed");
    badge.position.set(0, 0.78, 0);
    group.add(badge);
  }
  if (kind === "table") {
    const top = roundedBox(0.78, 0.1, 0.52, 0x98d9ef);
    top.position.y = 0.45;
    group.add(top);
    for (const dx of [-0.35, 0.35]) {
      for (const dz of [-0.2, 0.2]) {
        const leg = roundedBox(0.08, 0.46, 0.08, 0xf7c9df);
        leg.position.set(dx, 0.22, dz);
        group.add(leg);
      }
    }
    const chair = roundedBox(0.22, 0.22, 0.22, 0xffd6e8);
    chair.position.set(0, 0.22, 0.48);
    group.add(chair);
    const chairBack = roundedBox(0.22, 0.42, 0.06, 0xff91c8);
    chairBack.position.set(0, 0.45, 0.58);
    group.add(chairBack);
    const badge = makeEmojiBadge(emojiByKind.table, "Table");
    badge.position.set(0, 0.95, 0);
    group.add(badge);
  }
  if (kind === "lamp") {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.8, 16),
      new THREE.MeshStandardMaterial({ color: 0xf9d76b })
    );
    pole.position.y = 0.4;
    group.add(pole);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.3, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xffa8d1, transparent: true, opacity: 0.86 })
    );
    shade.position.y = 0.9;
    group.add(shade);
    const light = new THREE.PointLight(0xffb7dc, 1.2, 2.5);
    light.position.y = 0.78;
    group.add(light);
    const badge = makeEmojiBadge(emojiByKind.lamp, "Lamp");
    badge.position.set(0, 1.32, 0);
    group.add(badge);
  }
  return group;
}

function MagicalHouseScene({ tourStarted, activeArea, activeFeature, doorMode, furniture, bathReady, flashKey, onSelectArea }) {
  const mountRef = useRef(null);
  const worldRef = useRef(null);
  const refs = useRef({});

  useEffect(() => {
    const mount = mountRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfff7fb);
    scene.fog = new THREE.Fog(0xfff7fb, 14, 28);

    const camera = new THREE.PerspectiveCamera(45, mount.clientWidth / mount.clientHeight, 0.1, 100);
    camera.position.copy(VIEW_POINTS.full.position);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const labelRenderer = new CSS2DRenderer();
    labelRenderer.setSize(mount.clientWidth, mount.clientHeight);
    labelRenderer.domElement.className = "label-layer";
    mount.appendChild(labelRenderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 5;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.target.copy(VIEW_POINTS.full.target);

    const ambient = new THREE.HemisphereLight(0xffffff, 0xf4c4de, 2.1);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(6, 10, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);
    const pinkGlow = new THREE.PointLight(0xff8dcb, 2.6, 10);
    pinkGlow.position.set(-5.6, 2.2, 0);
    scene.add(pinkGlow);
    const modeGlow = new THREE.PointLight(0xfff0a3, 0.8, 18);
    modeGlow.position.set(0, 5, 4);
    scene.add(modeGlow);

    const world = new THREE.Group();
    scene.add(world);

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(10.5, 96),
      new THREE.MeshStandardMaterial({ color: 0xfdf0d8, roughness: 0.74 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    world.add(ground);

    const path = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.18, 12, 80),
      new THREE.MeshStandardMaterial({ color: 0xff9acb, roughness: 0.5 })
    );
    path.rotation.x = Math.PI / 2;
    path.scale.set(1, 0.72, 1);
    path.position.y = 0.015;
    world.add(path);

    const natureBackdrop = createNatureBackdrop();
    const cityBackdrop = createCityBackdrop();
    setGroupOpacity(natureBackdrop, 0);
    setGroupOpacity(cityBackdrop, 1);
    world.add(natureBackdrop, cityBackdrop);

    const house = new THREE.Group();
    world.add(house);
    const floor = roundedBox(5.7, 0.18, 4.4, 0xffd6e8);
    floor.position.set(1.1, 0.08, 0);
    house.add(floor);
    const ovalBase = new THREE.Mesh(
      new THREE.CylinderGeometry(3.42, 3.65, 0.12, 64),
      new THREE.MeshStandardMaterial({ color: 0xffe8f4, roughness: 0.52 })
    );
    ovalBase.scale.z = 0.74;
    ovalBase.position.set(1.1, 0.04, 0.18);
    ovalBase.castShadow = true;
    ovalBase.receiveShadow = true;
    house.add(ovalBase);
    addCornerCaps(house, 5.7, 4.4, 0.2, 0xffd6e8, 0.18);
    const backWall = roundedBox(5.7, 2.5, 0.16, 0xffedf6, 0.82);
    backWall.position.set(1.1, 1.3, -2.12);
    house.add(backWall);
    const leftWall = roundedBox(0.16, 2.5, 4.4, 0xffc4dd, 0.66);
    leftWall.position.set(-1.75, 1.3, 0);
    house.add(leftWall);
    const rightGlass = roundedBox(0.12, 2.1, 2.4, 0x9be6ff, 0.25);
    rightGlass.position.set(3.9, 1.35, -0.35);
    house.add(rightGlass);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(3.9, 1.35, 4),
      new THREE.MeshStandardMaterial({ color: 0xff7ebc, roughness: 0.42, transparent: true, opacity: 0.82 })
    );
    roof.position.set(1.1, 3.0, -0.08);
    roof.scale.set(1.06, 0.9, 0.82);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    house.add(roof);
    const eaveFront = roundedBox(6.25, 0.12, 0.22, 0xffb6d8, 0.92);
    eaveFront.position.set(1.1, 2.48, 2.17);
    house.add(eaveFront);
    const eaveBack = roundedBox(6.25, 0.12, 0.22, 0xffb6d8, 0.92);
    eaveBack.position.set(1.1, 2.48, -2.2);
    house.add(eaveBack);
    const loft = roundedBox(1.7, 1.05, 1.25, 0xfff5fb, 0.9);
    loft.position.set(-0.5, 2.34, 0.05);
    house.add(loft);
    const loftRoof = new THREE.Mesh(
      new THREE.ConeGeometry(1.35, 0.7, 4),
      new THREE.MeshStandardMaterial({ color: 0xff8cc9, roughness: 0.48 })
    );
    loftRoof.position.set(-0.5, 3.18, 0.05);
    loftRoof.rotation.y = Math.PI / 4;
    loftRoof.castShadow = true;
    house.add(loftRoof);
    const frontWindow = createWindow(0.7, 0.5);
    frontWindow.position.set(-0.55, 2.45, 0.45);
    frontWindow.rotation.y = 0;
    house.add(frontWindow);
    const kitchenWindow = createWindow(0.66, 0.52, 0xc5f0ff);
    kitchenWindow.position.set(2.72, 1.45, -2.02);
    kitchenWindow.rotation.y = 0;
    house.add(kitchenWindow);
    const bedroomWindow = createWindow(0.6, 0.5, 0xd6c9ff);
    bedroomWindow.position.set(-0.85, 1.45, -2.02);
    house.add(bedroomWindow);
    const sideWindow = createWindow(0.52, 0.78, 0xb8edff);
    sideWindow.position.set(3.84, 1.55, 0.92);
    sideWindow.rotation.y = Math.PI / 2;
    house.add(sideWindow);
    const balconyDeck = roundedBox(1.45, 0.12, 0.78, 0xfff9ff, 0.72);
    balconyDeck.position.set(3.15, 1.0, 1.38);
    house.add(balconyDeck);
    const railMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 });
    for (let i = 0; i < 5; i += 1) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 10), railMat);
      rail.position.set(2.55 + i * 0.28, 1.32, 1.77);
      house.add(rail);
    }
    const railTop = roundedBox(1.35, 0.06, 0.06, 0xffffff, 0.9);
    railTop.position.set(3.1, 1.64, 1.77);
    house.add(railTop);
    house.add(createStairs());
    house.add(createDreamHouseDressing());
    const interiorVignettes = createInteriorVignettes();
    house.add(interiorVignettes);
    const featureFeedback = createFeatureFeedback();
    setGroupOpacity(featureFeedback, 0);
    house.add(featureFeedback);

    const zones = [
      ["Bedroom", 0xceb5ff, -0.75, -1.22],
      ["Bathroom", 0x9fe9ff, 1.05, -1.22],
      ["Kitchen", 0xffe394, 2.78, -1.16],
      ["Balcony", 0xffffff, 3.15, 1.05],
      ["Living Room", 0xffaed3, 0.85, 1.15]
    ];
    zones.forEach(([name, color, x, z]) => {
      const rug = roundedBox(1.25, 0.035, 0.86, color, 0.72);
      rug.position.set(x, 0.2, z);
      house.add(rug);
      const label = makeLabel(name, "");
      label.position.set(x, 0.42, z);
      house.add(label);
    });

    const smartFeatureGroup = new THREE.Group();
    house.add(smartFeatureGroup);
    const smartItems = [
      ["closet", "Smart Closet", -1.2, -1.72, 0xff9acb],
      ["kitchen", "Smart Kitchen", 2.7, -1.72, 0xfff2a3],
      ["bathroom", "Smart Bathroom", 1.05, -1.28, 0x8fe6ff],
      ["cleaning", "Auto Cleaning", -0.35, 0.55, 0xffffff],
      ["diy", "DIY Furniture Generator", 0.62, 1.05, 0xc7adff]
    ];
    smartItems.forEach(([key, name, x, z, color], index) => {
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 18, 12),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55 })
      );
      orb.position.set(x, 1.35, z);
      orb.userData.smartPulse = true;
      orb.userData.featureKey = key;
      orb.userData.baseY = orb.position.y;
      orb.userData.phase = index * 0.9;
      smartFeatureGroup.add(orb);
      const label = makeLabel(name, "");
      label.position.set(x, 1.74, z);
      smartFeatureGroup.add(label);
    });

    const bathWater = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.035, 0.48),
      new THREE.MeshPhysicalMaterial({ color: 0x75dfff, transparent: true, opacity: 0, transmission: 0.45 })
    );
    bathWater.position.set(1.05, 0.33, -1.23);
    house.add(bathWater);

    const worldPortalAura = createWorldPortalAura();
    world.add(worldPortalAura);

    const garden = new THREE.Group();
    world.add(garden);
    for (let i = 0; i < 62; i += 1) {
      const radius = THREE.MathUtils.randFloat(5.5, 8.8);
      const angle = THREE.MathUtils.randFloat(0, Math.PI * 2);
      garden.add(createSunflower(Math.cos(angle) * radius, Math.sin(angle) * radius, THREE.MathUtils.randFloat(0.75, 1.25)));
    }
    const flowerColors = [0xff9ccc, 0xc7adff, 0x98d9ef, 0xffe58a, 0xffffff];
    for (let i = 0; i < 95; i += 1) {
      const radius = THREE.MathUtils.randFloat(3.0, 6.9);
      const angle = THREE.MathUtils.randFloat(0, Math.PI * 2);
      if (Math.abs(Math.cos(angle) * radius) < 2.7 && Math.abs(Math.sin(angle) * radius) < 2.1) continue;
      garden.add(createSmallFlower(Math.cos(angle) * radius, Math.sin(angle) * radius, flowerColors[i % flowerColors.length], THREE.MathUtils.randFloat(0.75, 1.35)));
    }
    const gardenMist = new THREE.Mesh(
      new THREE.TorusGeometry(6.6, 0.22, 12, 128),
      new THREE.MeshBasicMaterial({ color: 0xffc6e8, transparent: true, opacity: 0.11, depthWrite: false })
    );
    gardenMist.rotation.x = Math.PI / 2;
    gardenMist.scale.y = 0.72;
    gardenMist.position.y = 0.18;
    garden.add(gardenMist);
    garden.add(createRainbowBarrier());
    const gardenLabel = makeLabel("Rainbow Garden", "The rainbow makes the house feel peaceful and safe.");
    gardenLabel.position.set(0, 4.2, 3.6);
    garden.add(gardenLabel);

    const homeLabel = makeLabel("Smart DIY Home", "I can use smart systems and stickers to design my room freely.");
    homeLabel.position.set(2.1, 3.15, 0.9);
    world.add(homeLabel);

    const furnitureGroup = new THREE.Group();
    house.add(furnitureGroup);
    const stars = createStarField();
    world.add(stars);

    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(2, 32, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })
    );
    flash.position.set(-5.85, 1.35, -0.4);
    world.add(flash);

    refs.current = {
      scene,
      camera,
      renderer,
      labelRenderer,
      controls,
      ambient,
      sun,
      pinkGlow,
      modeGlow,
      targetPosition: VIEW_POINTS.full.position.clone(),
      targetLookAt: VIEW_POINTS.full.target.clone(),
      modeLook: {
        ...MODE_LOOKS.party,
        background: MODE_LOOKS.party.background.clone(),
        fog: MODE_LOOKS.party.fog.clone()
      },
      modeTarget: MODE_LOOKS.party,
      house,
      world,
      bathWater,
      natureBackdrop,
      cityBackdrop,
      garden,
      worldPortalAura,
      smartFeatureGroup,
      interiorVignettes,
      featureFeedback,
      furnitureGroup,
      stars,
      flash,
      raycastObjects: [bathWater],
      mouse: new THREE.Vector2(),
      raycaster: new THREE.Raycaster(),
      activeArea,
      activeFeature,
      flashBirth: 0
    };
    worldRef.current = world;

    const onPointerDown = (event) => {
      const rect = renderer.domElement.getBoundingClientRect();
      refs.current.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      refs.current.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      refs.current.raycaster.setFromCamera(refs.current.mouse, camera);
      const hits = refs.current.raycaster.intersectObjects(refs.current.raycastObjects, true);
      if (hits[0]?.object.userData.area) onSelectArea(hits[0].object.userData.area);
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);

    const onResize = () => {
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      labelRenderer.setSize(width, height);
    };
    window.addEventListener("resize", onResize);

    let frameId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      const elapsed = clock.getElapsedTime();
      camera.position.lerp(refs.current.targetPosition, 0.045);
      controls.target.lerp(refs.current.targetLookAt, 0.05);
      controls.update();
      const look = refs.current.modeLook;
      const targetLook = refs.current.modeTarget;
      look.background.lerp(targetLook.background, 0.035);
      look.fog.lerp(targetLook.fog, 0.035);
      look.ambient = THREE.MathUtils.lerp(look.ambient, targetLook.ambient, 0.035);
      look.sun = THREE.MathUtils.lerp(look.sun, targetLook.sun, 0.035);
      look.pink = THREE.MathUtils.lerp(look.pink, targetLook.pink, 0.035);
      look.city = THREE.MathUtils.lerp(look.city, targetLook.city, 0.04);
      look.nature = THREE.MathUtils.lerp(look.nature, targetLook.nature, 0.04);
      look.houseScale = THREE.MathUtils.lerp(look.houseScale, targetLook.houseScale, 0.045);
      scene.background.copy(look.background);
      scene.fog.color.copy(look.fog);
      ambient.intensity = look.ambient;
      sun.intensity = look.sun;
      pinkGlow.intensity = look.pink;
      modeGlow.intensity = 0.7 + look.city * 1.2 + look.nature * 0.45;
      house.scale.setScalar(look.houseScale);
      setGroupOpacity(cityBackdrop, look.city);
      setGroupOpacity(natureBackdrop, look.nature);
      setGroupOpacity(garden, refs.current.activeArea === "garden" ? 1 : look.nature);
      setGroupOpacity(worldPortalAura, 0.72 + Math.sin(elapsed * 1.25) * 0.12);
      worldPortalAura.rotation.y = Math.sin(elapsed * 0.18) * 0.08;
      featureFeedback.children.forEach((group) => {
        const active = refs.current.activeFeature === group.userData.featureKey && refs.current.activeArea === "home";
        const current = group.userData.opacity ?? 0;
        group.userData.opacity = THREE.MathUtils.lerp(current, active ? 1 : 0, 0.08);
        setGroupOpacity(group, group.userData.opacity);
        group.children.forEach((item) => {
          if (item.userData.cloth) item.position.x = item.userData.homeX + (active ? Math.sin(elapsed * 2 + item.userData.phase) * 0.035 : Math.sin(elapsed + item.userData.phase) * 0.18);
          if (item.userData.organizedItem) {
            item.position.x = item.userData.homeX + (active ? 0 : Math.sin(elapsed * 1.6 + item.userData.phase) * 0.24);
            item.position.y = item.userData.homeY + (active ? Math.sin(elapsed * 2.2 + item.userData.phase) * 0.035 : Math.cos(elapsed * 1.4 + item.userData.phase) * 0.16);
          }
          if (item.userData.food) {
            item.userData.baseY ??= item.position.y;
            item.position.y = item.userData.baseY + Math.sin(elapsed * 2.3 + item.userData.phase) * 0.045;
          }
          if (item.userData.bubble) item.position.y = item.userData.baseY + Math.sin(elapsed * 2.1 + item.userData.phase) * 0.08;
          if (item.userData.cleaningFeedbackBot) {
            item.position.x = Math.sin(elapsed * 1.35) * 0.42;
            item.position.z = Math.cos(elapsed * 1.35) * 0.18;
          }
          if (item.userData.dust) {
            item.material.opacity = active ? Math.max(0.05, 0.62 - ((elapsed + item.userData.phase) % 2.4) * 0.28) : group.userData.opacity * 0.65;
            item.scale.setScalar(active ? Math.max(0.15, item.material.opacity) : 1);
          }
          if (item.userData.sparkle) item.material.opacity = group.userData.opacity * (0.45 + Math.sin(elapsed * 3 + item.userData.phase) * 0.35);
          if (item.userData.stickerCard) item.position.y = item.userData.baseY + Math.sin(elapsed * 2.4 + item.userData.phase) * 0.08;
        });
      });
      cityBackdrop.traverse((item) => {
        if (item.userData.cityMover) {
          item.position.x = ((elapsed * item.userData.speed + item.userData.offset) % 12.2) - 6.1;
          item.material.opacity = look.city * (0.65 + Math.sin(elapsed * 5 + item.userData.offset) * 0.25);
        }
        if (item.userData.cityWindow) {
          item.material.opacity = look.city * (0.55 + Math.sin(elapsed * 2.8 + item.userData.phase) * 0.35);
        }
      });
      smartFeatureGroup.children.forEach((item) => {
        if (!item.userData.smartPulse) return;
        const selected = refs.current.activeFeature === item.userData.featureKey;
        item.position.y = item.userData.baseY + Math.sin(elapsed * 2.2 + item.userData.phase) * 0.08;
        item.material.emissiveIntensity = (selected ? 1.15 : 0.45) + Math.sin(elapsed * 2.2 + item.userData.phase) * 0.22;
        item.scale.setScalar(selected ? 1.45 : 1);
      });
      interiorVignettes.children.forEach((item) => {
        if (!item.userData.cleaningBot) return;
        item.position.x = -0.55 + Math.sin(elapsed * 0.9) * 0.5;
        item.position.z = 0.55 + Math.cos(elapsed * 0.9) * 0.25;
      });
      stars.children.forEach((star) => {
        star.material.opacity = 0.65 + Math.sin(elapsed * 3 + star.userData.twinkle) * 0.25;
        star.material.transparent = true;
      });
      furnitureGroup.children.forEach((item) => {
        const age = Math.min((performance.now() - item.userData.birth) / 550, 1);
        const bounce = 1 + Math.sin(age * Math.PI) * 0.12;
        item.scale.setScalar(THREE.MathUtils.lerp(0.04, 1, age) * bounce);
      });
      const flashAge = (performance.now() - refs.current.flashBirth) / 850;
      flash.material.opacity = flashAge >= 0 && flashAge < 1 ? (1 - flashAge) * 0.22 : 0;
      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      mount.removeChild(renderer.domElement);
      mount.removeChild(labelRenderer.domElement);
      renderer.dispose();
    };
  }, [onSelectArea]);

  useEffect(() => {
    const view = tourStarted
      ? (activeArea === "home" && activeFeature ? FEATURE_VIEW_POINTS[activeFeature] : VIEW_POINTS[activeArea]) || VIEW_POINTS.full
      : VIEW_POINTS.full;
    if (refs.current.targetPosition) {
      refs.current.targetPosition.copy(view.position);
      refs.current.targetLookAt.copy(view.target);
    }
  }, [activeArea, activeFeature, tourStarted]);

  useEffect(() => {
    refs.current.activeFeature = activeFeature;
  }, [activeFeature]);

  useEffect(() => {
    refs.current.activeArea = activeArea;
  }, [activeArea]);

  useEffect(() => {
    if (!refs.current.modeTarget) return;
    refs.current.modeTarget = MODE_LOOKS[doorMode] || MODE_LOOKS.party;
    refs.current.flashBirth = performance.now();
  }, [doorMode, flashKey]);

  useEffect(() => {
    if (!refs.current.bathWater) return;
    refs.current.bathWater.material.opacity = bathReady ? 0.58 : 0;
    refs.current.bathWater.scale.y = bathReady ? 1 : 0.1;
  }, [bathReady]);

  useEffect(() => {
    if (!refs.current.furnitureGroup) return;
    refs.current.furnitureGroup.clear();
    furniture.forEach((kind, index) => refs.current.furnitureGroup.add(createFurniture(kind, index)));
  }, [furniture]);

  return <div className="scene-shell" ref={mountRef} />;
}

export default function App() {
  const [started, setStarted] = useState(false);
  const [activeArea, setActiveArea] = useState("door");
  const [activeFeature, setActiveFeature] = useState("closet");
  const [doorMode, setDoorMode] = useState("party");
  const [furniture, setFurniture] = useState([]);
  const [bathReady, setBathReady] = useState(false);
  const [createdFurniture, setCreatedFurniture] = useState("");
  const [flashKey, setFlashKey] = useState(0);

  const activeCopy = useMemo(() => AREA_COPY[activeArea], [activeArea]);

  const moveTo = useCallback((area) => {
    setStarted(true);
    setActiveArea(area);
    if (area !== "home") setActiveFeature("closet");
  }, []);

  const showSmartFeature = (feature) => {
    setStarted(true);
    setActiveArea("home");
    setActiveFeature(feature);
    setCreatedFurniture("");
    if (feature === "bathroom") setBathReady(true);
  };

  const setMode = (mode) => {
    setDoorMode(mode);
    setFlashKey((key) => key + 1);
    moveTo("door");
  };

  return (
    <main className="app">
      <MagicalHouseScene
        tourStarted={started}
        activeArea={activeArea}
        activeFeature={activeFeature}
        doorMode={doorMode}
        furniture={furniture}
        bathReady={bathReady}
        flashKey={flashKey}
        onSelectArea={moveTo}
      />

      {!started && (
        <section className="hero">
          <p className="eyebrow">English Presentation Room Tour</p>
          <h1>My Ideal Magical House</h1>
          <p>Welcome to my pink magical room tour.</p>
          <button className="primary-button" onClick={() => moveTo("door")}>Start Room Tour</button>
        </section>
      )}

      <nav className="tour-controls" aria-label="Room tour controls">
        <button onClick={() => moveTo("door")}>Magic Door</button>
        <button onClick={() => moveTo("home")}>Smart DIY Home</button>
        <button onClick={() => moveTo("garden")}>Rainbow Garden</button>
      </nav>

      {activeCopy && (
        <aside className="info-card">
          <span>{activeArea === "door" ? "Core System" : "Current Stop"}</span>
          <h2>{activeCopy.title}</h2>
          <p>{activeCopy.text}</p>
        </aside>
      )}

      <section className="action-panel" aria-label="Interactive room controls">
        {activeArea === "door" && (
          <div>
            <h3>Magic Door <span>House Mode System</span></h3>
            <div className="button-row">
              <button onClick={() => setMode("party")}>Party Mode</button>
              <button onClick={() => setMode("alone")}>Personal Mode</button>
            </div>
            <p className="mini-note">Party Mode changes the whole world into Downtown and makes the house bigger. Personal Mode changes the world into Lake and Forest and makes the house smaller.</p>
          </div>
        )}

        {activeArea === "home" && (
          <div className="smart-home-module">
            <h3>Smart DIY Home</h3>
            <div className="module-list">
              {SMART_FEATURES.map((feature) => (
                <span
                  key={feature.key}
                  className={activeFeature === feature.key ? "active" : ""}
                  onClick={() => showSmartFeature(feature.key)}
                >
                  {feature.label}
                </span>
              ))}
            </div>
            <p className="feedback-banner">{FEATURE_MESSAGES[activeFeature]}</p>
            <button className="wide-button" onClick={() => { setBathReady(true); showSmartFeature("bathroom"); }}>
              Prepare Bath Water
            </button>
            {bathReady && <p className="mini-note">The bathroom can prepare warm water at my favorite temperature.</p>}
            <h4>DIY Furniture Generator</h4>
            {createdFurniture && <p className="feedback-banner">{CREATED_MESSAGES[createdFurniture]}</p>}
            <div className="sticker-grid">
              {Object.entries(FURNITURE).map(([kind, item]) => (
                <button key={kind} className="sticker" onClick={() => { setFurniture((items) => [...items, kind]); showSmartFeature("diy"); setCreatedFurniture(kind); }}>
                  <strong>{item.icon}</strong>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeArea === "garden" && (
          <div>
            <h3>Rainbow Garden</h3>
            <p className="mini-note">A gentle outdoor environment with a sunflower garden, rainbow light shield, pink pathway, and glowing particles around the house.</p>
          </div>
        )}
      </section>
    </main>
  );
}
