import * as THREE from 'three';

export interface ArticulatedCharacter {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  capeOrScarf: THREE.Mesh;
  weaponGroup?: THREE.Group;
  handAuraMat?: THREE.MeshStandardMaterial;
  contactShadow?: THREE.Mesh;
}

export interface CharacterModelOptions {
  tunicColor: number;
  cloakColor: number;
  hairColor: number;
  skinColor?: number;
  variant: 'hero' | 'elder' | 'gardener' | 'explorer';
  contactShadowMap: THREE.Texture;
}

function addContactShadow(
  parent: THREE.Group,
  shadowMap: THREE.Texture,
  radius: number,
  opacity = 0.48
): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 20);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(geo, mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.02;
  parent.add(disc);
  return disc;
}

/**
 * Builds an articulated, 10+ part stylized fantasy character grounded at y = 0.
 */
export function createCharacterModel(opts: CharacterModelOptions): ArticulatedCharacter {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const contactShadow = addContactShadow(root, opts.contactShadowMap, 0.68);

  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.skinColor ?? 0xf4cfb4,
    roughness: 0.65,
    metalness: 0.0,
  });
  const tunicMat = new THREE.MeshStandardMaterial({
    color: opts.tunicColor,
    roughness: 0.78,
    metalness: 0.04,
  });
  const cloakMat = new THREE.MeshStandardMaterial({
    color: opts.cloakColor,
    roughness: 0.72,
    metalness: 0.05,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x5c3d28,
    roughness: 0.85,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a84e,
    roughness: 0.32,
    metalness: 0.65,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: opts.hairColor,
    roughness: 0.75,
    metalness: 0.05,
  });

  // Legs (pivoted at hip y = 0.56)
  const makeLeg = (xOffset: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.56, 0);
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 4, 8), bootMat);
    legMesh.position.y = -0.22;
    legMesh.castShadow = true;
    const bootTip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.26), bootMat);
    bootTip.position.set(0, -0.45, 0.05);
    bootTip.castShadow = true;
    legPivot.add(legMesh, bootTip);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso tunic + belt + buckle
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.62, 12), tunicMat);
  torso.position.y = 0.86;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.295, 0.1, 12), bootMat);
  belt.position.y = 0.68;
  bodyPivot.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.06), brassMat);
  buckle.position.set(0, 0.68, 0.28);
  bodyPivot.add(buckle);

  // Flowing Cloak / Scarf back piece
  const capeGeo = new THREE.ConeGeometry(0.32, 0.64, 10, 1, true, 0, Math.PI * 1.15);
  const capeMat = new THREE.MeshStandardMaterial({
    color: opts.cloakColor,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const capeOrScarf = new THREE.Mesh(capeGeo, capeMat);
  capeOrScarf.position.set(0, 0.85, -0.14);
  capeOrScarf.rotation.y = Math.PI * 0.42;
  capeOrScarf.rotation.x = 0.14;
  capeOrScarf.castShadow = true;
  bodyPivot.add(capeOrScarf);

  // Backpack or Role Accessory
  if (opts.variant === 'hero' || opts.variant === 'explorer') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.2), bootMat);
    pack.position.set(0, 0.92, -0.25);
    pack.castShadow = true;
    bodyPivot.add(pack);
    const bedroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.36, 10),
      cloakMat
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 1.12, -0.24);
    bodyPivot.add(bedroll);
  }

  // Arms (pivoted at shoulder y = 1.08)
  const makeArm = (xOffset: number): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 1.08, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.24, 4, 8), tunicMat);
    sleeve.position.y = -0.17;
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), skinMat);
    hand.position.y = -0.35;
    armPivot.add(sleeve, hand);
    return armPivot;
  };
  const leftArm = makeArm(-0.32);
  const rightArm = makeArm(0.32);
  bodyPivot.add(leftArm, rightArm);

  // Role hand props
  let weaponGroup: THREE.Group | undefined;
  let handAuraMat: THREE.MeshStandardMaterial | undefined;

  if (opts.variant === 'hero') {
    weaponGroup = new THREE.Group();
    weaponGroup.position.set(0.02, -0.36, 0.08);
    weaponGroup.rotation.x = 0.25;

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.22, 8), bootMat);
    grip.position.set(0, -0.02, 0.04);
    grip.rotation.x = Math.PI / 2;

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.055), brassMat);
    guard.position.set(0, -0.02, 0.16);

    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xe8f4fa,
      roughness: 0.2,
      metalness: 0.78,
    });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.028, 0.72), bladeMat);
    blade.position.set(0, -0.02, 0.54);
    blade.castShadow = true;

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 4), bladeMat);
    tip.rotation.x = Math.PI / 2;
    tip.rotation.z = Math.PI / 4;
    tip.position.set(0, -0.02, 0.96);

    handAuraMat = new THREE.MeshStandardMaterial({
      color: 0x7df5d4,
      emissive: 0x7df5d4,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    const runeGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), handAuraMat);
    runeGem.position.set(0, -0.02, 0.22);

    const palmOrb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), handAuraMat);
    palmOrb.position.set(0, -0.36, 0.05);
    leftArm.add(palmOrb);

    weaponGroup.add(grip, guard, blade, tip, runeGem);
    rightArm.add(weaponGroup);
  } else if (opts.variant === 'elder') {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.55, 8), bootMat);
    staff.position.set(0.03, -0.1, 0.14);
    staff.castShadow = true;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshStandardMaterial({
        color: 0x62e6c5,
        emissive: 0x35b89a,
        emissiveIntensity: 0.7,
        roughness: 0.2,
      })
    );
    gem.position.set(0.03, 0.7, 0.14);
    rightArm.add(staff, gem);
  } else if (opts.variant === 'gardener') {
    const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.22, 10), brassMat);
    canBody.position.set(0.02, -0.44, 0.1);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.2, 8), brassMat);
    spout.rotation.x = Math.PI / 3;
    spout.position.set(0.02, -0.38, 0.24);
    rightArm.add(canBody, spout);
  }

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.38;
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // Expressive Eyes
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.25 });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), eyeMat);
  leftEye.position.set(-0.085, 0.02, 0.225);
  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), eyeMat);
  rightEye.position.set(0.085, 0.02, 0.225);
  headGroup.add(leftEye, rightEye);

  // Hair cap + stylized tuft
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.265, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.rotation.x = -0.22;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  if (opts.variant === 'elder') {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 8), hairMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.2, 0.15);
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.04, 14), cloakMat);
    hatBrim.position.y = 0.18;
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.38, 12), cloakMat);
    hatCone.position.y = 0.37;
    headGroup.add(beard, hatBrim, hatCone);
  } else if (opts.variant === 'gardener') {
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xe3c37a, roughness: 0.85 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.04, 16), hatMat);
    brim.position.y = 0.17;
    brim.castShadow = true;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.18, 14), hatMat);
    crown.position.y = 0.26;
    const ribbon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.265, 0.265, 0.05, 14),
      new THREE.MeshStandardMaterial({ color: 0xd96b6b, roughness: 0.7 })
    );
    ribbon.position.y = 0.2;
    headGroup.add(brim, crown, ribbon);
  } else if (opts.variant === 'hero') {
    const hoodRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 8, 16), cloakMat);
    hoodRing.rotation.x = Math.PI / 2;
    hoodRing.position.y = -0.17;
    const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), hairMat);
    hairBun.position.set(0, 0.14, -0.21);
    const fringe = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 8), hairMat);
    fringe.rotation.x = Math.PI * 0.65;
    fringe.position.set(0.06, 0.15, 0.21);
    headGroup.add(hoodRing, hairBun, fringe);
  } else if (opts.variant === 'explorer') {
    const goggleBand = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 6, 16), bootMat);
    goggleBand.rotation.x = Math.PI / 2;
    goggleBand.position.y = 0.12;
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x7fd8f5,
      roughness: 0.15,
      metalness: 0.4,
    });
    const lensL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 10), lensMat);
    lensL.rotation.x = Math.PI / 2;
    lensL.position.set(-0.08, 0.14, 0.24);
    const lensR = lensL.clone();
    lensR.position.x = 0.08;
    headGroup.add(goggleBand, lensL, lensR);
  }

  return {
    group: root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    capeOrScarf,
    weaponGroup,
    handAuraMat,
    contactShadow,
  };
}

/**
 * Cozy Timber-Framed Cottage (6+ distinct architectural parts, grounded at y = 0).
 */
export function createCottageModel(woodTex: THREE.Texture, roofColor = 0xc96f53): THREE.Group {
  const g = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9aa3a8, roughness: 0.9 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xf4ead5, roughness: 0.82 });
  const timberMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    color: 0xffffff,
    roughness: 0.84,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.68 });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffb347,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });

  // Stone foundation
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 4.8), stoneMat);
  foundation.position.y = 0.225;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  g.add(foundation);

  // Cream plaster walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.7, 4.4), plasterMat);
  walls.position.y = 1.8;
  walls.castShadow = true;
  walls.receiveShadow = true;
  g.add(walls);

  // Timber corner beams
  const beamGeo = new THREE.BoxGeometry(0.24, 2.8, 0.24);
  for (const bx of [-2.56, 2.56]) {
    for (const bz of [-2.16, 2.16]) {
      const beam = new THREE.Mesh(beamGeo, timberMat);
      beam.position.set(bx, 1.8, bz);
      beam.castShadow = true;
      g.add(beam);
    }
  }

  // Pitched Extruded Gable Roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-3.1, 0);
  roofShape.lineTo(0, 2.35);
  roofShape.lineTo(3.1, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 5.2,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -2.6);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 3.05;
  roof.castShadow = true;
  roof.receiveShadow = true;
  roof.userData.occludable = true;
  g.add(roof);

  // Stone Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.4, 0.75), stoneMat);
  chimney.position.set(1.65, 4.1, -1.1);
  chimney.castShadow = true;
  g.add(chimney);

  const chimneyRim = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.2, 0.92), stoneMat);
  chimneyRim.position.set(1.65, 5.3, -1.1);
  g.add(chimneyRim);

  // Wooden Porch & Door Frame
  const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 1.2), timberMat);
  porchFloor.position.set(0, 0.11, 2.85);
  porchFloor.receiveShadow = true;
  g.add(porchFloor);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.85, 0.14), timberMat);
  door.position.set(0, 1.38, 2.22);
  g.add(door);

  const doorArch = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.2, 0.24), timberMat);
  doorArch.position.set(0, 2.34, 2.25);
  g.add(doorArch);

  // Warm Glowing Windows + Flower Boxes
  for (const wx of [-1.55, 1.55]) {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.16), timberMat);
    winFrame.position.set(wx, 1.9, 2.21);
    const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.18), windowGlowMat);
    winGlass.position.set(wx, 1.9, 2.22);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.26, 0.34), timberMat);
    box.position.set(wx, 1.32, 2.34);
    const blooms = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xf2879d, roughness: 0.7 })
    );
    blooms.scale.set(2.1, 0.7, 0.8);
    blooms.position.set(wx, 1.52, 2.36);
    g.add(winFrame, winGlass, box, blooms);
  }

  return g;
}

/**
 * Stylized Multi-Canopy Tree (Trunk + flared roots + 4 sculpted foliage clusters).
 */
export function createStylizedTreeModel(
  variant: 'oak' | 'pine' | 'blossom',
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x6c4c35, roughness: 0.9 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 2.4, 9), barkMat);
  trunk.position.y = 1.2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Root buttresses
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3 + 0.4;
    const root = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.75, 6), barkMat);
    root.position.set(Math.cos(angle) * 0.32, 0.28, Math.sin(angle) * 0.32);
    root.rotation.z = Math.cos(angle) * 0.45;
    root.rotation.x = -Math.sin(angle) * 0.45;
    g.add(root);
  }

  if (variant === 'pine') {
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x2f7d57, roughness: 0.78 });
    const layers = [
      { y: 2.3, r: 1.55, h: 1.65 },
      { y: 3.3, r: 1.25, h: 1.5 },
      { y: 4.2, r: 0.88, h: 1.35 },
    ];
    for (const l of layers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(l.r, l.h, 10), pineMat);
      cone.position.y = l.y;
      cone.castShadow = true;
      cone.receiveShadow = true;
      cone.userData.occludable = true;
      g.add(cone);
    }
  } else {
    const foliageColor = variant === 'blossom' ? 0xf2a7b8 : 0x4ca662;
    const highlightColor = variant === 'blossom' ? 0xfac7d2 : 0x65be6c;
    const leafMat1 = new THREE.MeshStandardMaterial({ color: foliageColor, roughness: 0.76 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: highlightColor, roughness: 0.74 });

    const blobs = [
      { x: 0, y: 3.15, z: 0, r: 1.38, mat: leafMat1 },
      { x: -0.75, y: 2.65, z: 0.45, r: 0.92, mat: leafMat2 },
      { x: 0.78, y: 2.75, z: -0.35, r: 0.95, mat: leafMat1 },
      { x: 0.15, y: 3.65, z: 0.25, r: 0.85, mat: leafMat2 },
    ];
    for (const b of blobs) {
      const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(b.r, 1), b.mat);
      sphere.position.set(b.x, b.y, b.z);
      sphere.castShadow = true;
      sphere.receiveShadow = true;
      sphere.userData.occludable = true;
      g.add(sphere);
    }
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Ancient Central Heartwood Tree (Hero Landmark in Haven Village).
 */
export function createAncientTreeModel(restored: boolean): THREE.Group {
  const g = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c4132, roughness: 0.9 });
  const runeMat = new THREE.MeshStandardMaterial({
    color: restored ? 0x7df5d4 : 0xe8b968,
    emissive: restored ? 0x35d4ad : 0xd98a36,
    emissiveIntensity: restored ? 1.1 : 0.45,
    roughness: 0.3,
  });

  // Broad twisted trunk
  const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.85, 5.2, 12), barkMat);
  mainTrunk.position.y = 2.6;
  mainTrunk.castShadow = true;
  mainTrunk.receiveShadow = true;
  g.add(mainTrunk);

  // Flared root arches
  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.65, 2.2, 8), barkMat);
    root.position.set(Math.cos(ang) * 1.55, 0.7, Math.sin(ang) * 1.55);
    root.rotation.z = Math.cos(ang) * 0.6;
    root.rotation.x = -Math.sin(ang) * 0.6;
    root.castShadow = true;
    g.add(root);
  }

  // Glowing Heartwood Rune Core on trunk front
  const runeRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 8, 20), runeMat);
  runeRing.position.set(0, 2.1, 1.48);
  g.add(runeRing);

  const runeGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), runeMat);
  runeGem.position.set(0, 2.1, 1.52);
  g.add(runeGem);

  // Lush layered grand canopy
  const leafColor = restored ? 0x52c48c : 0x5fa66f;
  const leafHighlight = restored ? 0x8ae8b8 : 0x80bf78;
  const matA = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.75 });
  const matB = new THREE.MeshStandardMaterial({ color: leafHighlight, roughness: 0.72 });

  const lobes = [
    { x: 0, y: 6.1, z: 0, r: 3.1, mat: matA },
    { x: -2.2, y: 5.2, z: 1.0, r: 2.0, mat: matB },
    { x: 2.3, y: 5.3, z: -0.9, r: 2.1, mat: matA },
    { x: 0.3, y: 5.0, z: 2.1, r: 1.8, mat: matB },
    { x: -0.6, y: 7.4, z: -0.4, r: 1.85, mat: matB },
  ];
  for (const l of lobes) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(l.r, 2), l.mat);
    mesh.position.set(l.x, l.y, l.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }

  return g;
}

/**
 * Ancient Carved Portal Archway connecting Elysia zones.
 */
export function createPortalGateModel(portalColor: number): {
  group: THREE.Group;
  ring: THREE.Mesh;
  disc: THREE.Mesh;
} {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8b959e, roughness: 0.85 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x53945f, roughness: 0.82 });

  // Plinth base
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 1.5), stoneMat);
  plinth.position.y = 0.175;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Two carved pillars
  for (const px of [-1.45, 1.45]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 3.2, 8), stoneMat);
    pillar.position.set(px, 1.85, 0);
    pillar.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.95), mossMat);
    cap.position.set(px, 3.55, 0);
    group.add(pillar, cap);
  }

  // Lintel arch
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.55, 1.05), stoneMat);
  lintel.position.y = 3.85;
  lintel.castShadow = true;
  group.add(lintel);

  // Glowing floating rune ring
  const ringMat = new THREE.MeshStandardMaterial({
    color: portalColor,
    emissive: portalColor,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.08, 10, 28), ringMat);
  ring.position.set(0, 1.95, 0);
  group.add(ring);

  // Translucent vortex disc
  const discMat = new THREE.MeshStandardMaterial({
    color: portalColor,
    emissive: portalColor,
    emissiveIntensity: 0.6,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    roughness: 0.1,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24), discMat);
  disc.position.set(0, 1.95, 0);
  group.add(disc);

  return { group, ring, disc };
}

/**
 * Village Stone Fountain with glowing water basin.
 */
export function createFountainModel(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b2, roughness: 0.85 });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x4cc9d9,
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 0.9,
  });

  const baseRim = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.55, 18), stoneMat);
  baseRim.position.y = 0.275;
  baseRim.castShadow = true;
  baseRim.receiveShadow = true;
  g.add(baseRim);

  const water = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.48, 18), waterMat);
  water.position.y = 0.34;
  g.add(water);

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 1.45, 12), stoneMat);
  column.position.y = 0.9;
  column.castShadow = true;
  g.add(column);

  const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.35, 0.35, 14), stoneMat);
  upperBowl.position.y = 1.55;
  upperBowl.castShadow = true;
  g.add(upperBowl);

  const spire = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.25, 0),
    new THREE.MeshStandardMaterial({
      color: 0x7cebe2,
      emissive: 0x3ec4ba,
      emissiveIntensity: 0.7,
      roughness: 0.2,
    })
  );
  spire.position.y = 2.05;
  g.add(spire);

  return g;
}

/**
 * Cozy Wooden Lantern Post with warm glowing bulb.
 */
export function createLanternPostModel(): { group: THREE.Group; bulbMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.4, metalness: 0.7 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffebb0,
    emissive: 0xffb84d,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.5, 8), woodMat);
  post.position.y = 1.25;
  post.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.08), woodMat);
  arm.position.set(0.22, 2.4, 0);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 6), ironMat);
  cap.position.set(0.45, 2.28, 0);
  const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), bulbMat);
  bulb.position.set(0.45, 2.08, 0);

  group.add(post, arm, cap, bulb);
  return { group, bulbMat };
}

export interface FarmPlotVisual {
  group: THREE.Group;
  soilMat: THREE.MeshStandardMaterial;
  berryMat: THREE.MeshStandardMaterial;
  seedlingGroup: THREE.Group;
  growingGroup: THREE.Group;
  ripeGroup: THREE.Group;
}

/**
 * Garden Raised Farming Plot with dynamic crop growth stages (empty / seedling / growing / ripe).
 */
export function createFarmPlotModel(woodTex: THREE.Texture): FarmPlotVisual {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0xffffff, roughness: 0.85 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x5c3e29, roughness: 0.95 });
  const sproutMat = new THREE.MeshStandardMaterial({ color: 0x6bc95b, roughness: 0.7 });
  const berryMat = new THREE.MeshStandardMaterial({
    color: 0xf4a242,
    emissive: 0xd97d1e,
    emissiveIntensity: 0.2,
    roughness: 0.45,
  });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.34, 2.2), woodMat);
  frame.position.y = 0.17;
  frame.castShadow = true;
  frame.receiveShadow = true;
  g.add(frame);

  const soil = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.36, 1.85), soilMat);
  soil.position.y = 0.18;
  soil.receiveShadow = true;
  g.add(soil);

  const seedlingGroup = new THREE.Group();
  const growingGroup = new THREE.Group();
  const ripeGroup = new THREE.Group();

  for (let row = -0.5; row <= 0.5; row += 1) {
    for (let col = -1.0; col <= 1.0; col += 0.66) {
      // Stage 1: tiny seedling shoot
      const bud = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 5), sproutMat);
      bud.position.set(col, 0.43, row);
      seedlingGroup.add(bud);

      // Stage 2: leafy growing bush
      const bush = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 6), sproutMat);
      bush.position.set(col, 0.5, row);
      growingGroup.add(bush);

      // Stage 3: ripe crop with glowing fruit
      const tallBush = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.44, 6), sproutMat);
      tallBush.position.set(col, 0.55, row);
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), berryMat);
      fruit.position.set(col + 0.09, 0.52, row + 0.06);
      ripeGroup.add(tallBush, fruit);
    }
  }

  seedlingGroup.visible = false;
  growingGroup.visible = false;
  ripeGroup.visible = false;
  g.add(seedlingGroup, growingGroup, ripeGroup);

  return {
    group: g,
    soilMat,
    berryMat,
    seedlingGroup,
    growingGroup,
    ripeGroup,
  };
}

/**
 * Crafting Workbench & Anvil station in Haven Village.
 */
export function createCraftingBenchModel(woodTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0xffffff, roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.35, metalness: 0.75 });

  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 1.15), woodMat);
  tableTop.position.y = 0.95;
  tableTop.castShadow = true;
  g.add(tableTop);

  for (const lx of [-0.9, 0.9]) {
    for (const lz of [-0.42, 0.42]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), woodMat);
      leg.position.set(lx, 0.475, lz);
      leg.castShadow = true;
      g.add(leg);
    }
  }

  const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.35), ironMat);
  anvilBase.position.set(-0.4, 1.2, 0);
  const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 8), ironMat);
  anvilHorn.rotation.z = Math.PI / 2;
  anvilHorn.position.set(-0.78, 1.28, 0);
  const hammer = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8), woodMat);
  hammer.rotation.z = Math.PI / 2.2;
  hammer.position.set(0.45, 1.1, 0.12);
  g.add(anvilBase, anvilHorn, hammer);

  return g;
}

/**
 * Cozy Market Shop Stall with striped awning.
 */
export function createShopStallModel(woodTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0xffffff, roughness: 0.84 });
  const awningA = new THREE.MeshStandardMaterial({ color: 0xd96b52, roughness: 0.7 });
  const awningB = new THREE.MeshStandardMaterial({ color: 0xfbf4e4, roughness: 0.7 });

  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 1.5), woodMat);
  counter.position.y = 0.525;
  counter.castShadow = true;
  counter.receiveShadow = true;
  g.add(counter);

  for (const px of [-1.5, 1.5]) {
    for (const pz of [-0.6, 0.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.7, 8), woodMat);
      post.position.set(px, 1.35, pz);
      post.castShadow = true;
      g.add(post);
    }
  }

  for (let i = 0; i < 6; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.14, 2.0),
      i % 2 === 0 ? awningA : awningB
    );
    stripe.position.set(-1.5 + i * 0.6, 2.72, 0.1);
    stripe.rotation.x = 0.2;
    stripe.castShadow = true;
    g.add(stripe);
  }

  return g;
}

/**
 * Treasure Chest with brass trim (animated lid state based on opened flag).
 */
export function createTreasureChestModel(opened: boolean): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x875632, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe3b34c, roughness: 0.3, metalness: 0.75 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.56, 0.72), woodMat);
  box.position.y = 0.28;
  box.castShadow = true;
  g.add(box);

  const band = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.76), brassMat);
  band.position.y = 0.46;
  g.add(band);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.56, -0.36);
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 1.06, 10, 1, false, 0, Math.PI),
    woodMat
  );
  lid.rotation.z = Math.PI / 2;
  lid.position.set(0, 0, 0.36);
  lid.castShadow = true;
  lidPivot.add(lid);

  if (opened) {
    lidPivot.rotation.x = -Math.PI * 0.45;
  } else {
    const glowGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffd766,
        emissive: 0xf5a623,
        emissiveIntensity: 0.85,
      })
    );
    glowGem.position.set(0, 0.45, 0.38);
    g.add(glowGem);
  }
  g.add(lidPivot);
  return g;
}

/**
 * Luminous Crystal Cluster for Crystal Cave & Secret Forest alcoves.
 */
export function createCrystalClusterModel(
  color: number,
  scale = 1,
  isSoftwareGl = false
): THREE.Group {
  const g = new THREE.Group();
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.1,
    clearcoat: 1.0,
    transmission: isSoftwareGl ? 0 : 0.35,
    transparent: isSoftwareGl,
    opacity: isSoftwareGl ? 0.88 : 1,
  });

  const shards = [
    { x: 0, y: 1.0, z: 0, rx: 0.05, rz: 0.08, r: 0.35, h: 2.1 },
    { x: -0.35, y: 0.65, z: 0.25, rx: 0.3, rz: 0.38, r: 0.24, h: 1.45 },
    { x: 0.38, y: 0.72, z: -0.2, rx: -0.22, rz: -0.34, r: 0.26, h: 1.55 },
    { x: 0.12, y: 0.48, z: 0.36, rx: 0.42, rz: -0.15, r: 0.18, h: 1.1 },
  ];

  for (const s of shards) {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(s.r, s.h, 6), crystalMat);
    mesh.position.set(s.x, s.y, s.z);
    mesh.rotation.set(s.rx, 0, s.rz);
    mesh.castShadow = true;
    g.add(mesh);
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Crystal Guardian Shrine Altar in Crystal Cave.
 */
export function createShrineAltarModel(isSoftwareGl: boolean): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x73d8f5,
    emissive: 0x31a6d4,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });

  const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 0.45, 16), stoneMat);
  dais1.position.y = 0.225;
  dais1.receiveShadow = true;
  const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.45, 16), stoneMat);
  dais2.position.y = 0.65;
  dais2.receiveShadow = true;
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 1.35, 8), stoneMat);
  pedestal.position.y = 1.5;
  pedestal.castShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.08, 8, 24), trimMat);
  ring.position.y = 2.6;

  const coreCrystal = createCrystalClusterModel(0x74e5ff, 0.85, isSoftwareGl);
  coreCrystal.position.y = 2.1;

  g.add(dais1, dais2, pedestal, ring, coreCrystal);
  return g;
}

/**
 * Cozy Wooden Fishing Pier extending toward water with lantern & leaning fishing rod.
 */
export function createFishingPierModel(woodTex: THREE.Texture): {
  group: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    color: 0xffffff,
    roughness: 0.84,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd9c28c, roughness: 0.9 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x3f4954, roughness: 0.4, metalness: 0.7 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: 0xffb347,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  // Planks extending along +Z
  for (let i = 0; i < 6; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 0.62), woodMat);
    plank.position.set(0, 0.36, -1.5 + i * 0.72);
    plank.castShadow = true;
    plank.receiveShadow = true;
    group.add(plank);
  }

  // Side beams & pilings
  for (const px of [-1.05, 1.05]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 4.4), woodMat);
    beam.position.set(px, 0.25, 0.3);
    group.add(beam);
    for (const pz of [-1.4, 0.4, 2.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.65, 8), woodMat);
      post.position.set(px, -0.3, pz);
      post.castShadow = true;
      group.add(post);
    }
  }

  // Corner bollard + lantern at pier tip
  const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.75, 8), woodMat);
  lanternPost.position.set(-1.05, 1.25, 2.2);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.06), woodMat);
  arm.position.set(-0.85, 2.05, 2.2);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 6), ironMat);
  cap.position.set(-0.66, 1.94, 2.2);
  const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), bulbMat);
  bulb.position.set(-0.66, 1.76, 2.2);
  group.add(lanternPost, arm, cap, bulb);

  // Rope coil & leaning fishing rod
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 16), ropeMat);
  coil.rotation.x = Math.PI / 2;
  coil.position.set(0.68, 0.49, 1.9);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.045, 2.3, 6), woodMat);
  rod.position.set(0.95, 1.25, 2.25);
  rod.rotation.x = 0.52;
  rod.rotation.z = -0.18;
  group.add(coil, rod);

  return { group, bulbMat };
}

export interface CompanionSpiritVisual {
  group: THREE.Group;
  light: THREE.PointLight;
  update: (elapsed: number, nightFactor: number) => void;
}

/**
 * Floating luminous Leaf Spirit Companion ("Tinh Linh Lá") that trails Aria.
 */
export function createCompanionSpiritModel(): CompanionSpiritVisual {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x9cf5b8,
    emissive: 0x45d98c,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x52c47c,
    emissive: 0x268c54,
    emissiveIntensity: 0.45,
    roughness: 0.45,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x16261d, roughness: 0.2 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), bodyMat);
  body.scale.set(1.0, 1.12, 0.96);
  group.add(body);

  // Cute eyes
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
  eyeL.position.set(-0.075, 0.04, 0.21);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.075;
  group.add(eyeL, eyeR);

  // Twin Leaf Sprout Ears
  const leafL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 5), leafMat);
  leafL.position.set(-0.14, 0.28, -0.02);
  leafL.rotation.z = 0.42;
  const leafR = leafL.clone();
  leafR.position.x = 0.14;
  leafR.rotation.z = -0.42;
  group.add(leafL, leafR);

  // Orbiting glowing dewdrop halo
  const haloRing = new THREE.Group();
  const dewMat = new THREE.MeshBasicMaterial({ color: 0xd9ff9c });
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3;
    const dew = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), dewMat);
    dew.position.set(Math.cos(ang) * 0.42, 0, Math.sin(ang) * 0.42);
    haloRing.add(dew);
  }
  group.add(haloRing);

  const light = new THREE.PointLight(0x88f5b4, 0.65, 8.5);
  light.position.set(0, 0.1, 0);
  group.add(light);

  return {
    group,
    light,
    update: (elapsed: number, nightFactor: number) => {
      body.position.y = Math.sin(elapsed * 3.4) * 0.1;
      haloRing.rotation.y = elapsed * 2.4;
      haloRing.rotation.x = Math.sin(elapsed * 1.5) * 0.25;
      bodyMat.emissiveIntensity = 0.65 + nightFactor * 0.65;
      light.intensity = 0.4 + nightFactor * 1.35;
    },
  };
}
