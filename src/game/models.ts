import * as THREE from 'three';
import {
  DragonArmorTier,
  DragonRig,
  DragonSaddleTier,
  DragonTypeInfo,
  GuideNpcRig,
  PlayerRig,
} from './types';

function createWingMembraneGeo(span: number, chord: number, side: -1 | 1): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(span, 0);
  shape.lineTo(span * 0.96, -chord * 0.85);
  shape.lineTo(span * 0.65, -chord * 0.68);
  shape.lineTo(span * 0.48, -chord);
  shape.lineTo(span * 0.22, -chord * 0.72);
  shape.lineTo(0, -chord * 0.94);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 1);
  geo.rotateX(Math.PI / 2);
  if (side === -1) {
    geo.scale(-1, 1, 1);
  }
  return geo;
}

export function buildDragonMesh(
  info: DragonTypeInfo,
  scale = 1.0,
  scaleTex?: THREE.Texture,
  wingTex?: THREE.Texture
): { mesh: THREE.Group; rig: DragonRig } {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.85, 0);
  root.add(bodyGroup);

  const scaleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(info.color),
    map: scaleTex || null,
    roughness: 0.52,
    metalness: 0.16,
    envMapIntensity: 0.75,
  });

  const bellyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(info.bellyColor),
    map: scaleTex || null,
    roughness: 0.68,
    metalness: 0.08,
  });

  const spineMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(info.spineColor),
    roughness: 0.36,
    metalness: 0.28,
  });

  const wingMembraneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(info.accent),
    map: wingTex || null,
    roughness: 0.74,
    metalness: 0.04,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(info.eyes),
    emissive: new THREE.Color(info.eyes),
    emissiveIntensity: 1.4,
    roughness: 0.12,
  });

  const armorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#bdc3c7'),
    roughness: 0.22,
    metalness: 0.85,
    envMapIntensity: 1.3,
  });

  const armorMeshes: THREE.Mesh[] = [];

  // 1. Classic Minecraft Ender Dragon Boxy Torso (length 2.1, width 1.0, height 0.78)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.76, 2.05), scaleMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Underbelly ribbed plates
  for (let i = 0; i < 4; i++) {
    const z = -0.68 + i * 0.45;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.3), bellyMat);
    rib.position.set(0, -0.38, z);
    bodyGroup.add(rib);
  }

  // Iconic Grey Blocky Dorsal Spine Ridges along back
  for (let i = 0; i < 4; i++) {
    const z = -0.65 + i * 0.44;
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.24), spineMat);
    spine.position.set(0, 0.48, z);
    spine.castShadow = true;
    bodyGroup.add(spine);
  }

  // Torso Armor Breastplate (toggled visible when armor equipped)
  const chestArmor = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.56, 1.55), armorMat);
  chestArmor.position.set(0, 0.12, 0.1);
  chestArmor.visible = false;
  bodyGroup.add(chestArmor);
  armorMeshes.push(chestArmor);

  // 2. Equipable 3D Saddles (Leather & Royal)
  const saddleLeatherGroup = new THREE.Group();
  saddleLeatherGroup.position.set(0, 0.4, 0.18);
  saddleLeatherGroup.visible = false;
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x7e4822, roughness: 0.75 });
  const stirrupMat = new THREE.MeshStandardMaterial({ color: 0x95a5a6, roughness: 0.3, metalness: 0.8 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.72), leatherMat);
  saddleLeatherGroup.add(seat);
  const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.14), leatherMat);
  pommel.position.set(0, 0.12, 0.26);
  saddleLeatherGroup.add(pommel);
  const cantle = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.14), leatherMat);
  cantle.position.set(0, 0.13, -0.26);
  saddleLeatherGroup.add(cantle);
  [-0.5, 0.5].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.12), leatherMat);
    strap.position.set(sx, -0.22, 0);
    saddleLeatherGroup.add(strap);
    const stirrup = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.16), stirrupMat);
    stirrup.position.set(sx, -0.46, 0.02);
    saddleLeatherGroup.add(stirrup);
  });
  bodyGroup.add(saddleLeatherGroup);

  const saddleRoyalGroup = new THREE.Group();
  saddleRoyalGroup.position.set(0, 0.4, 0.18);
  saddleRoyalGroup.visible = false;
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0x922b21, roughness: 0.6 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf1c40f, roughness: 0.22, metalness: 0.9 });
  const gemMat = new THREE.MeshPhysicalMaterial({ color: 0x3ee8ff, emissive: 0x16a085, emissiveIntensity: 0.4, roughness: 0.1, clearcoat: 1 });
  const rSeat = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.78), crimsonMat);
  saddleRoyalGroup.add(rSeat);
  const rTrim = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 0.82), goldMat);
  rTrim.position.y = -0.02;
  saddleRoyalGroup.add(rTrim);
  const rCrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.16), gemMat);
  rCrest.position.set(0, 0.16, 0.3);
  saddleRoyalGroup.add(rCrest);
  [-0.52, 0.52].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.14), goldMat);
    strap.position.set(sx, -0.24, 0);
    saddleRoyalGroup.add(strap);
  });
  bodyGroup.add(saddleRoyalGroup);

  // 3. Long 5-Segment Blocky Ender Dragon Neck
  const neckSegments: THREE.Group[] = [];
  let neckParent: THREE.Object3D = bodyGroup;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group();
    if (i === 0) {
      seg.position.set(0, 0.14, 1.0);
      seg.rotation.x = -0.22;
    } else {
      seg.position.set(0, 0.02, 0.34);
      seg.rotation.x = 0.04;
    }

    const neckBlock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.36), scaleMat);
    neckBlock.position.z = 0.17;
    neckBlock.castShadow = true;
    seg.add(neckBlock);

    const neckSpine = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.2), spineMat);
    neckSpine.position.set(0, 0.26, 0.17);
    seg.add(neckSpine);

    if (i === 1 || i === 3) {
      const neckPlate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.26), armorMat);
      neckPlate.position.z = 0.17;
      neckPlate.visible = false;
      seg.add(neckPlate);
      armorMeshes.push(neckPlate);
    }

    neckParent.add(seg);
    neckSegments.push(seg);
    neckParent = seg;
  }

  // 4. Iconic Blocky Ender Dragon Head (Snout, Nostrils, Swept Horns, Glowing Eyes, Hinged Jaw)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.04, 0.34);
  headGroup.rotation.x = 0.12;
  neckParent.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.56, 0.72), scaleMat);
  cranium.position.set(0, 0.06, 0.32);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Helm Armor over cranium
  const helmArmor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.32, 0.78), armorMat);
  helmArmor.position.set(0, 0.22, 0.32);
  helmArmor.visible = false;
  headGroup.add(helmArmor);
  armorMeshes.push(helmArmor);

  // Elongated Blocky Snout
  const upperSnout = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.26, 0.62), scaleMat);
  upperSnout.position.set(0, 0.02, 0.96);
  upperSnout.castShadow = true;
  headGroup.add(upperSnout);

  // Iconic Ender Dragon Nostril Blocks on Snout Tip
  [-0.14, 0.14].forEach((nx) => {
    const nostril = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.14), scaleMat);
    nostril.position.set(nx, 0.16, 1.15);
    headGroup.add(nostril);
  });

  // Glowing Rectangular Ender Eyes + Swept-Back Blocky Horns
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.16), eyeMat);
    eye.position.set(side * 0.32, 0.12, 0.54);
    headGroup.add(eye);

    const horn = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.56), spineMat);
    horn.position.set(side * 0.22, 0.38, 0.06);
    horn.rotation.x = 0.22;
    horn.castShadow = true;
    headGroup.add(horn);
  });

  // Hinged Blocky Lower Jaw
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.14, 0.55);
  headGroup.add(jawGroup);

  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.66), bellyMat);
  lowerJaw.position.set(0, -0.02, 0.36);
  jawGroup.add(lowerJaw);

  const breathLight = new THREE.PointLight(new THREE.Color(info.glowColor), 0, 14, 1.4);
  breathLight.position.set(0, 0, 1.35);
  breathLight.visible = false;
  headGroup.add(breathLight);

  // 5. Iconic Ender Dragon Jointed Boxy Wings
  const buildWing = (side: -1 | 1) => {
    const innerGroup = new THREE.Group();
    innerGroup.position.set(side * 0.48, 0.28, 0.42);

    const innerSpan = 1.45;
    const innerBeam = new THREE.Mesh(new THREE.BoxGeometry(innerSpan, 0.18, 0.22), scaleMat);
    innerBeam.position.set(side * (innerSpan / 2), 0, 0);
    innerBeam.castShadow = true;
    innerGroup.add(innerBeam);

    // Shoulder guard armor
    const shoulderArmor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.3), armorMat);
    shoulderArmor.position.set(side * 0.28, 0.04, 0);
    shoulderArmor.visible = false;
    innerGroup.add(shoulderArmor);
    armorMeshes.push(shoulderArmor);

    const innerMembrane = new THREE.Mesh(createWingMembraneGeo(innerSpan, 1.25, side), wingMembraneMat);
    innerMembrane.castShadow = true;
    innerGroup.add(innerMembrane);

    const outerGroup = new THREE.Group();
    outerGroup.position.set(side * innerSpan, 0, 0);
    innerGroup.add(outerGroup);

    const outerSpan = 1.85;
    const outerBeam = new THREE.Mesh(new THREE.BoxGeometry(outerSpan, 0.12, 0.16), scaleMat);
    outerBeam.position.set(side * (outerSpan / 2), 0, 0);
    outerBeam.castShadow = true;
    outerGroup.add(outerBeam);

    // Radiating wing-finger spars
    [0.35, 0.72].forEach((ang, idx) => {
      const len = 1.25 - idx * 0.22;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), scaleMat);
      spar.rotation.y = side * ang;
      spar.position.set(side * (Math.sin(ang) * len * 0.42), -0.02, -Math.cos(ang) * len * 0.5);
      outerGroup.add(spar);
    });

    const outerMembrane = new THREE.Mesh(createWingMembraneGeo(outerSpan, 1.22, side), wingMembraneMat);
    outerMembrane.castShadow = true;
    outerGroup.add(outerMembrane);

    bodyGroup.add(innerGroup);
    return { innerGroup, outerGroup };
  };

  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);

  // 6. Long 6-Segment Blocky Ender Dragon Tail
  const tailSegments: THREE.Group[] = [];
  let tailParent: THREE.Object3D = bodyGroup;
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, 0.02, i === 0 ? -1.02 : -0.44);
    const w = 0.42 - i * 0.045;
    const h = 0.4 - i * 0.042;
    const tailBlock = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.46), scaleMat);
    tailBlock.position.z = -0.22;
    tailBlock.castShadow = true;
    seg.add(tailBlock);

    const tailSpine = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.22), spineMat);
    tailSpine.position.set(0, h * 0.5 + 0.07, -0.22);
    seg.add(tailSpine);

    tailParent.add(seg);
    tailSegments.push(seg);
    tailParent = seg;
  }

  // 7. 4 Blocky Jointed Ender Dragon Limbs
  const legs: THREE.Group[] = [];
  const legSpecs = [
    { x: -0.42, y: -0.18, z: 0.62, isFront: true },
    { x: 0.42, y: -0.18, z: 0.62, isFront: true },
    { x: -0.44, y: -0.18, z: -0.68, isFront: false },
    { x: 0.44, y: -0.18, z: -0.68, isFront: false },
  ];

  legSpecs.forEach((spec) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(spec.x, spec.y, spec.z);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.46, 0.32), scaleMat);
    thigh.position.set(0, -0.2, 0);
    thigh.castShadow = true;
    legGroup.add(thigh);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.24), scaleMat);
    shin.position.set(0, -0.54, -0.06);
    shin.castShadow = true;
    legGroup.add(shin);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.38), spineMat);
    foot.position.set(0, -0.78, 0.04);
    legGroup.add(foot);

    bodyGroup.add(legGroup);
    legs.push(legGroup);
  });

  root.scale.setScalar(scale);

  return {
    mesh: root,
    rig: {
      root,
      bodyGroup,
      neckSegments,
      headGroup,
      jawGroup,
      wingLInner: leftWing.innerGroup,
      wingLOuter: leftWing.outerGroup,
      wingRInner: rightWing.innerGroup,
      wingROuter: rightWing.outerGroup,
      tailSegments,
      legs,
      breathLight,
      saddleLeatherGroup,
      saddleRoyalGroup,
      armorMeshes,
      armorMat,
    },
  };
}

export function applyDragonGearVisuals(
  rig: DragonRig,
  saddleTier: DragonSaddleTier,
  armorTier: DragonArmorTier
) {
  rig.saddleLeatherGroup.visible = saddleTier === 'leather';
  rig.saddleRoyalGroup.visible = saddleTier === 'royal';

  const hasArmor = armorTier !== 'none';
  rig.armorMeshes.forEach((m) => {
    m.visible = hasArmor;
  });

  if (armorTier === 'iron') {
    rig.armorMat.color.set('#cfd6dc');
    rig.armorMat.emissive.set('#000000');
    rig.armorMat.emissiveIntensity = 0;
    rig.armorMat.metalness = 0.82;
    rig.armorMat.roughness = 0.28;
  } else if (armorTier === 'diamond') {
    rig.armorMat.color.set('#44e6ff');
    rig.armorMat.emissive.set('#0d5d6b');
    rig.armorMat.emissiveIntensity = 0.35;
    rig.armorMat.metalness = 0.65;
    rig.armorMat.roughness = 0.14;
  } else if (armorTier === 'ender') {
    rig.armorMat.color.set('#2c1d42');
    rig.armorMat.emissive.set('#8e44ad');
    rig.armorMat.emissiveIntensity = 0.55;
    rig.armorMat.metalness = 0.78;
    rig.armorMat.roughness = 0.2;
  }
}

export function buildPlayerModel(): PlayerRig {
  const root = new THREE.Group();
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.92, 0);
  root.add(torsoGroup);

  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x00a8a8, roughness: 0.82, metalness: 0.04 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x363b8e, roughness: 0.84, metalness: 0.04 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99b72, roughness: 0.78, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x3b2616, roughness: 0.88, metalness: 0.02 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x3d3d44, roughness: 0.72, metalness: 0.1 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const eyeIrisMat = new THREE.MeshStandardMaterial({ color: 0x4b3c8c, roughness: 0.2 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.28), shirtMat);
  torso.castShadow = true;
  torsoGroup.add(torso);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.56, 0);
  torsoGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.44), hairMat);
  hairTop.position.y = 0.17;
  headGroup.add(hairTop);

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.12), hairMat);
  hairBack.position.set(0, 0.06, -0.17);
  headGroup.add(hairBack);

  [-0.1, 0.1].forEach((ex, idx) => {
    const white = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.02), eyeWhiteMat);
    white.position.set(ex, 0.01, 0.21);
    headGroup.add(white);
    const iris = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.025), eyeIrisMat);
    iris.position.set(ex + (idx === 0 ? 0.02 : -0.02), 0.01, 0.212);
    headGroup.add(iris);
  });

  const buildArm = (x: number) => {
    const arm = new THREE.Group();
    arm.position.set(x, 0.3, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.2), shirtMat);
    sleeve.position.y = -0.1;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.46, 0.19), skinMat);
    forearm.position.y = -0.44;
    forearm.castShadow = true;
    arm.add(forearm);
    torsoGroup.add(arm);
    return arm;
  };

  const armL = buildArm(-0.37);
  const armR = buildArm(0.37);

  const heldItemMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.24, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x5b9b34, roughness: 0.7 })
  );
  heldItemMesh.position.set(0, -0.62, 0.2);
  heldItemMesh.rotation.set(0.25, 0.45, 0);
  armR.add(heldItemMesh);

  const buildLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, -0.34, 0);
    const trouser = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.24), pantsMat);
    trouser.position.y = -0.22;
    trouser.castShadow = true;
    leg.add(trouser);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.18, 0.26), bootMat);
    boot.position.set(0, -0.5, 0.01);
    boot.castShadow = true;
    leg.add(boot);
    torsoGroup.add(leg);
    return leg;
  };

  const legL = buildLeg(-0.14);
  const legR = buildLeg(0.14);

  return { root, torsoGroup, headGroup, armL, armR, legL, legR, heldItemMesh };
}

export function buildGuideNpcModel(): GuideNpcRig {
  const root = new THREE.Group();
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.9, 0);
  root.add(torsoGroup);

  const tunicMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.78, metalness: 0.04 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.22 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.84, metalness: 0.04 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.76, metalness: 0.02 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.65, metalness: 0.08 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.7, metalness: 0.12 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.8 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const eyeIrisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2 });

  // Primary Yellow Tunic Torso + Cape + Amber Satchel
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.66, 0.28), tunicMat);
  torso.castShadow = true;
  torsoGroup.add(torso);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.32), trimMat);
  collar.position.y = 0.28;
  torsoGroup.add(collar);

  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.06), trimMat);
  cape.position.set(0, -0.02, -0.17);
  cape.rotation.x = 0.12;
  cape.castShadow = true;
  torsoGroup.add(cape);

  const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.22), pantsMat);
  satchel.position.set(-0.3, -0.14, 0.02);
  torsoGroup.add(satchel);

  // Head + Explorer Sun Hat + Floating Beacon
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.55, 0);
  torsoGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const hatBrim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.62), hatMat);
  hatBrim.position.y = 0.2;
  hatBrim.castShadow = true;
  headGroup.add(hatBrim);

  const hatCrown = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.42), hatMat);
  hatCrown.position.y = 0.31;
  hatCrown.castShadow = true;
  headGroup.add(hatCrown);

  const hatBand = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.44), trimMat);
  hatBand.position.y = 0.24;
  headGroup.add(hatBand);

  const beaconMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat);
  beaconMesh.position.set(0, 0.58, 0);
  headGroup.add(beaconMesh);

  [-0.095, 0.095].forEach((ex, idx) => {
    const white = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.02), eyeWhiteMat);
    white.position.set(ex, 0.01, 0.2);
    headGroup.add(white);
    const iris = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.025), eyeIrisMat);
    iris.position.set(ex + (idx === 0 ? 0.015 : -0.015), 0.01, 0.203);
    headGroup.add(iris);
  });

  const buildArm = (x: number) => {
    const arm = new THREE.Group();
    arm.position.set(x, 0.28, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.24, 0.19), tunicMat);
    sleeve.position.y = -0.11;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.4, 0.17), skinMat);
    forearm.position.y = -0.41;
    forearm.castShadow = true;
    arm.add(forearm);
    torsoGroup.add(arm);
    return arm;
  };

  const armL = buildArm(-0.36);
  const armR = buildArm(0.36);

  // Glowing Guide Lantern Staff in right hand
  const staffPole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.06), brassMat);
  staffPole.position.set(0, -0.34, 0.2);
  staffPole.rotation.x = 0.25;
  armR.add(staffPole);

  const lanternFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.18), brassMat);
  lanternFrame.position.set(0, 0.25, 0.34);
  armR.add(lanternFrame);

  const lanternCore = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.13), glowMat);
  lanternCore.position.set(0, 0.25, 0.34);
  armR.add(lanternCore);

  const lanternLight = new THREE.PointLight(0xfde047, 0.75, 8, 1.5);
  lanternLight.position.set(0, 0.25, 0.34);
  armR.add(lanternLight);

  const buildLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, -0.33, 0);
    const trouser = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.42, 0.22), pantsMat);
    trouser.position.y = -0.21;
    trouser.castShadow = true;
    leg.add(trouser);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.25), bootMat);
    boot.position.set(0, -0.49, 0.01);
    boot.castShadow = true;
    leg.add(boot);
    torsoGroup.add(leg);
    return leg;
  };

  const legL = buildLeg(-0.13);
  const legR = buildLeg(0.13);

  return { root, torsoGroup, headGroup, armL, armR, legL, legR, beaconMesh, lanternLight };
}

export interface SkySystem {
  dome: THREE.Mesh;
  sunDisc: THREE.Mesh;
  moonDisc: THREE.Mesh;
  clouds: THREE.Group;
  cloudMaterial: THREE.MeshStandardMaterial;
  distantMountains: THREE.Mesh;
  uniforms: {
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uStarIntensity: { value: number };
  };
  dispose: () => void;
}

export function buildSkyAndAtmosphere(scene: THREE.Scene): SkySystem {
  const uniforms = {
    uZenith: { value: new THREE.Color('#2c6fb8') },
    uHorizon: { value: new THREE.Color('#b6d9f2') },
    uSunDir: { value: new THREE.Vector3(0.45, 0.65, 0.45).normalize() },
    uSunColor: { value: new THREE.Color('#fff5d6') },
    uStarIntensity: { value: 0.0 },
  };

  const skyGeo = new THREE.SphereGeometry(140, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldDir;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uStarIntensity;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 sky = mix(uHorizon, uZenith, pow(h, 0.52));

        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        float horizonBoost = 1.0 - smoothstep(0.0, 0.45, h);
        sky += uSunColor * pow(sunAmt, 10.0) * (0.38 + 0.25 * horizonBoost);
        sky += uSunColor * pow(sunAmt, 160.0) * 0.85;

        if (uStarIntensity > 0.01 && dir.y > 0.03) {
          vec3 grid = floor(dir * 190.0);
          float star = hash(grid);
          if (star > 0.993) {
            float twinkle = (star - 0.993) / 0.007;
            sky += vec3(0.85, 0.92, 1.0) * twinkle * uStarIntensity * smoothstep(0.03, 0.32, dir.y);
          }
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const dome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(dome);

  // Classic Minecraft Square Sun & Moon Discs
  const sunGeo = new THREE.BoxGeometry(8, 8, 1);
  const sunMat = new THREE.MeshBasicMaterial({
    color: 0xfff6d1,
    fog: false,
    transparent: true,
    opacity: 1,
    depthWrite: false,
  });
  const sunDisc = new THREE.Mesh(sunGeo, sunMat);
  sunDisc.position.copy(uniforms.uSunDir.value).multiplyScalar(115);
  sunDisc.lookAt(0, 0, 0);
  scene.add(sunDisc);

  const moonGeo = new THREE.BoxGeometry(6.5, 6.5, 1);
  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xd4e6ff,
    fog: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const moonDisc = new THREE.Mesh(moonGeo, moonMat);
  moonDisc.position.copy(uniforms.uSunDir.value).multiplyScalar(-115);
  moonDisc.lookAt(0, 0, 0);
  moonDisc.visible = false;
  scene.add(moonDisc);

  // Minecraft Blocky Cloud Layer (single InstancedMesh draw call)
  const clouds = new THREE.Group();
  const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
  const cloudMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.88,
  });

  const puffSpecs: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
    const dist = 24 + Math.random() * 58;
    const cx = Math.cos(angle) * dist;
    const cy = 29 + Math.random() * 10;
    const cz = Math.sin(angle) * dist;
    const puffs = 2 + Math.floor(Math.random() * 3);
    for (let p = 0; p < puffs; p++) {
      puffSpecs.push({
        x: cx + (p - puffs / 2) * 3.2,
        y: cy,
        z: cz + (Math.random() - 0.5) * 2.5,
        sx: 5 + Math.random() * 4,
        sy: 1.2,
        sz: 4 + Math.random() * 3,
      });
    }
  }
  const cloudInstanced = new THREE.InstancedMesh(cloudGeo, cloudMaterial, puffSpecs.length);
  const cloudDummy = new THREE.Object3D();
  puffSpecs.forEach((spec, idx) => {
    cloudDummy.position.set(spec.x, spec.y, spec.z);
    cloudDummy.scale.set(spec.sx, spec.sy, spec.sz);
    cloudDummy.updateMatrix();
    cloudInstanced.setMatrixAt(idx, cloudDummy.matrix);
  });
  cloudInstanced.instanceMatrix.needsUpdate = true;
  cloudInstanced.computeBoundingSphere();
  clouds.add(cloudInstanced);
  scene.add(clouds);

  const ringGeo = new THREE.CylinderGeometry(72, 86, 20, 48, 4, true);
  const posAttr = ringGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    if (vy > 0) {
      const a = Math.atan2(vz, vx);
      const ridge =
        Math.sin(a * 7) * 5.5 +
        Math.cos(a * 13 + 1.1) * 3.8 +
        Math.sin(a * 23) * 1.8;
      posAttr.setY(i, vy + ridge);
    }
  }
  ringGeo.computeVertexNormals();
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d5e,
    roughness: 0.95,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const distantMountains = new THREE.Mesh(ringGeo, ringMat);
  distantMountains.position.y = 4;
  scene.add(distantMountains);

  return {
    dome,
    sunDisc,
    moonDisc,
    clouds,
    cloudMaterial,
    distantMountains,
    uniforms,
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
      sunGeo.dispose();
      sunMat.dispose();
      moonGeo.dispose();
      moonMat.dispose();
      cloudGeo.dispose();
      cloudMaterial.dispose();
      ringGeo.dispose();
      ringMat.dispose();
    },
  };
}
