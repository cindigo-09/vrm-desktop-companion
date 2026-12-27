import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";

// Official Mixamo -> VRM humanoid bone mapping (supports mixamorig*, mixamorig:* and bare names)
export const MIXAMO_VRM_RIG_MAP = {
  Hips: "hips",
  Spine: "spine",
  Spine1: "chest",
  Spine2: "upperChest",
  Neck: "neck",
  Head: "head",
  LeftShoulder: "leftShoulder",
  LeftArm: "leftUpperArm",
  LeftForeArm: "leftLowerArm",
  LeftHand: "leftHand",
  LeftHandThumb1: "leftThumbMetacarpal",
  LeftHandThumb2: "leftThumbProximal",
  LeftHandThumb3: "leftThumbDistal",
  LeftHandIndex1: "leftIndexProximal",
  LeftHandIndex2: "leftIndexIntermediate",
  LeftHandIndex3: "leftIndexDistal",
  LeftHandMiddle1: "leftMiddleProximal",
  LeftHandMiddle2: "leftMiddleIntermediate",
  LeftHandMiddle3: "leftMiddleDistal",
  LeftHandRing1: "leftRingProximal",
  LeftHandRing2: "leftRingIntermediate",
  LeftHandRing3: "leftRingDistal",
  LeftHandPinky1: "leftLittleProximal",
  LeftHandPinky2: "leftLittleIntermediate",
  LeftHandPinky3: "leftLittleDistal",
  RightShoulder: "rightShoulder",
  RightArm: "rightUpperArm",
  RightForeArm: "rightLowerArm",
  RightHand: "rightHand",
  RightHandThumb1: "rightThumbMetacarpal",
  RightHandThumb2: "rightThumbProximal",
  RightHandThumb3: "rightThumbDistal",
  RightHandIndex1: "rightIndexProximal",
  RightHandIndex2: "rightIndexIntermediate",
  RightHandIndex3: "rightIndexDistal",
  RightHandMiddle1: "rightMiddleProximal",
  RightHandMiddle2: "rightMiddleIntermediate",
  RightHandMiddle3: "rightMiddleDistal",
  RightHandRing1: "rightRingProximal",
  RightHandRing2: "rightRingIntermediate",
  RightHandRing3: "rightRingDistal",
  RightHandPinky1: "rightLittleProximal",
  RightHandPinky2: "rightLittleIntermediate",
  RightHandPinky3: "rightLittleDistal",
  LeftUpLeg: "leftUpperLeg",
  LeftLeg: "leftLowerLeg",
  LeftFoot: "leftFoot",
  LeftToeBase: "leftToes",
  RightUpLeg: "rightUpperLeg",
  RightLeg: "rightLowerLeg",
  RightFoot: "rightFoot",
  RightToeBase: "rightToes",
};

const fbxLoader = new FBXLoader();

function normalizeMixamoBoneName(raw) {
  return String(raw || "").replace(/^mixamorig:?/i, "").trim();
}

export async function loadMixamoFbx(url) {
  const asset = await fbxLoader.loadAsync(url);
  const clip = asset.animations?.find((c) => c.name === "mixamo.com") || asset.animations?.[0];
  if (!clip) return null;
  return { asset, clip };
}

/**
 * Retarget a loaded Mixamo FBX asset onto a VRM 1.0 or VRM 0.x instance.
 * Mirrors the official @pixiv/three-vrm loadMixamoAnimation quaternion retargeting.
 */
export function createMixamoClip(fbxEntry, vrm, clipName = "mixamo") {
  if (!fbxEntry?.asset || !fbxEntry?.clip || !vrm?.humanoid) return null;
  const { asset, clip } = fbxEntry;
  asset.updateMatrixWorld(true);
  vrm.scene.updateMatrixWorld(true);
  const isVrm0 = vrm.meta?.metaVersion === "0";
  const tracks = [];

  const restRotationInverse = new THREE.Quaternion();
  const parentRestWorldRotation = new THREE.Quaternion();
  const _quatA = new THREE.Quaternion();
  const _vec3 = new THREE.Vector3();

  // Measure hips height ratio so root motion scales cleanly to any avatar height
  const findMixamoNode = (shortName) =>
    asset.getObjectByName(`mixamorig${shortName}`) ||
    asset.getObjectByName(`mixamorig:${shortName}`) ||
    asset.getObjectByName(shortName);

  const motionHipsNode = findMixamoNode("Hips");
  const motionHipsHeight = motionHipsNode ? Math.abs(motionHipsNode.position.y) : 100;
  const vrmHipsNode = vrm.humanoid.getNormalizedBoneNode("hips");
  const vrmHipsY = vrmHipsNode?.getWorldPosition(_vec3).y ?? 0.85;
  const vrmRootY = vrm.scene.getWorldPosition(_vec3).y;
  const vrmHipsHeight = Math.abs(vrmHipsY - vrmRootY) || 0.85;
  const hipsPositionScale = motionHipsHeight > 0.001 ? vrmHipsHeight / motionHipsHeight : 0.01;

  for (const track of clip.tracks) {
    const dotIdx = track.name.indexOf(".");
    if (dotIdx === -1) continue;
    const rawRigName = track.name.slice(0, dotIdx);
    const propertyName = track.name.slice(dotIdx + 1);
    const cleanName = normalizeMixamoBoneName(rawRigName);
    const vrmBoneName = MIXAMO_VRM_RIG_MAP[cleanName];
    if (!vrmBoneName) continue;

    const vrmNode = vrm.humanoid.getNormalizedBoneNode(vrmBoneName);
    const mixamoRigNode = asset.getObjectByName(rawRigName);
    if (!vrmNode || !mixamoRigNode || !mixamoRigNode.parent) continue;

    if (track instanceof THREE.QuaternionKeyframeTrack) {
      mixamoRigNode.getWorldQuaternion(restRotationInverse).invert();
      mixamoRigNode.parent.getWorldQuaternion(parentRestWorldRotation);

      const values = new Float32Array(track.values.length);
      for (let i = 0; i < track.values.length; i += 4) {
        _quatA.fromArray(track.values, i);
        // Retarget from Mixamo local rest frame -> VRM normalized bone space
        _quatA.premultiply(parentRestWorldRotation).multiply(restRotationInverse);
        if (isVrm0) {
          values[i] = -_quatA.x;
          values[i + 1] = _quatA.y;
          values[i + 2] = -_quatA.z;
          values[i + 3] = _quatA.w;
        } else {
          values[i] = _quatA.x;
          values[i + 1] = _quatA.y;
          values[i + 2] = _quatA.z;
          values[i + 3] = _quatA.w;
        }
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(`${vrmNode.name}.${propertyName}`, track.times, values));
    } else if (track instanceof THREE.VectorKeyframeTrack && vrmBoneName === "hips" && propertyName === "position") {
      const values = new Float32Array(track.values.length);
      for (let i = 0; i < track.values.length; i += 3) {
        const sx = track.values[i] * hipsPositionScale;
        const sy = track.values[i + 1] * hipsPositionScale;
        const sz = track.values[i + 2] * hipsPositionScale;
        values[i] = isVrm0 ? -sx : sx;
        values[i + 1] = sy;
        values[i + 2] = isVrm0 ? -sz : sz;
      }
      tracks.push(new THREE.VectorKeyframeTrack(`${vrmNode.name}.${propertyName}`, track.times, values));
    }
  }

  if (!tracks.length) return null;
  return new THREE.AnimationClip(clipName, clip.duration, tracks);
}
