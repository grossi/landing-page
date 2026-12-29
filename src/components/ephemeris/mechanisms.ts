import * as THREE from 'three';
import { Assembly, type Point } from './assembly';

type Motion = 'dial' | 'bell' | 'ferry' | 'seed';

/** Articulated sections of the single landmark mesh. Each moving part has
 * one rigid transform in the local frame. Rocks and buildings use ID zero.
 * Only the small transform palette changes as the ship flies by. */
export class LandmarkModel extends Assembly {
  private parts: {
    start: number;
    end: number;
    pivot: THREE.Vector3;
    motion: Motion;
  }[] = [];

  articulate(start: number, pivot: Point, motion: Motion) {
    this.parts.push({
      start,
      end: this.vertexCount,
      pivot: new THREE.Vector3(...pivot),
      motion,
    });
  }

  bind(geometry: THREE.BufferGeometry, material: THREE.ShaderMaterial) {
    const parts = this.parts;
    if (!parts.length) return;
    // Use the same program across the worlds (the largest clock has 15 dials).
    const matrices = Array.from({ length: Math.max(16, parts.length) }, () => new THREE.Matrix4());
    const ids = new Uint8Array(this.vertexCount);
    parts.forEach(({ start, end }, i) => ids.fill(i + 1, start, end));
    geometry.setAttribute('joint', new THREE.BufferAttribute(ids, 1));
    material.defines.JOINT_COUNT = matrices.length;
    material.uniforms.joints = { value: matrices };
    const angles = parts.map(({ pivot }) => pivot.x * 0.2);
    const offset = new THREE.Vector3();
    return (ship: THREE.Vector3, dt: number) => {
      for (let i = 0; i < parts.length; i++) {
        const { motion, pivot } = parts[i];
        const near = 1 - THREE.MathUtils.smoothstep(pivot.distanceTo(ship), 2, 10);
        const m = matrices[i];
        const t = material.uniforms.time.value + pivot.z * 0.17 + Math.sign(pivot.x) * 0.5;
        let lift = 0;
        if (motion === 'dial') {
          // Integrate the rate so slowing down beside the dial never
          // reverses it. Opposing banks turn in opposite directions.
          angles[i] += dt * (pivot.x > 0 ? -1 : 1) * (0.06 + near * 0.44);
          m.makeRotationZ(angles[i]);
        } else if (motion === 'bell') {
          m.makeRotationZ((0.03 + 0.26 * near) * Math.sin(t * 2.4));
        } else if (motion === 'ferry') {
          m.makeRotationX(0.044 * Math.cos(t * 1.2));
          lift = (0.055 + 0.086 * near) * Math.sin(t * 1.2);
        } else {
          m.makeRotationY(t * 0.66);
          lift = near * (0.31 + 0.08 * Math.sin(t * 2.2));
        }
        // Rotate about the hinge, not the centre of the basin.
        offset.copy(pivot).applyMatrix4(m).negate().add(pivot);
        offset.y += lift;
        m.setPosition(offset);
      }
    };
  }
}
