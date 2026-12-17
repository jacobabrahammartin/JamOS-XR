// @ts-nocheck
import * as THREE from "../three.js";

export class GatewayEmbeddedLoadingAccent extends THREE.Group {
  constructor() {
    super();
    this.name = "GatewayEmbeddedLoadingAccent";
    this.elapsed = 0;
    this.materials = [];
    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x7d3cff, transparent: true, opacity: 0.46, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.materials.push(ringMaterial);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.009, 10, 56), ringMaterial);
    ring.name = "GatewayLoadingHalo";
    this.add(ring);
    const geometry = new THREE.BoxGeometry(0.075, 0.075, 0.075);
    this.geometry = geometry;
    const colors = [0x00eaff, 0xff44d2, 0x8cff6b, 0xb26cff];
    this.blocks = colors.map((color, index) => {
      const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false });
      this.materials.push(material);
      const mesh = new THREE.Mesh(geometry, material);
      const angle = (index / colors.length) * Math.PI * 2;
      mesh.position.set(Math.cos(angle) * 0.17, Math.sin(angle) * 0.17, 0.015);
      this.add(mesh);
      return mesh;
    });
  }
  update(deltaSeconds) {
    this.elapsed += Math.max(0, Math.min(0.05, Number(deltaSeconds) || 0));
    this.rotation.z = -this.elapsed * 1.35;
    this.blocks.forEach((mesh, index) => {
      mesh.rotation.x = this.elapsed * (1.2 + index * 0.08);
      mesh.rotation.y = this.elapsed * (1.0 + index * 0.11);
      const pulse = 0.94 + Math.sin(this.elapsed * 4.8 + index) * 0.06;
      mesh.scale.setScalar(pulse);
    });
  }
  dispose() {
    try { this.parent?.remove(this); } catch {}
    try { this.geometry?.dispose?.(); } catch {}
    for (const material of this.materials) { try { material.dispose?.(); } catch {} }
    this.materials.length = 0;
    for (const child of this.children) {
      if (child.geometry && child.geometry !== this.geometry) { try { child.geometry.dispose?.(); } catch {} }
    }
    this.clear();
  }
}
