import * as THREE from 'three';
import { xrWristPathAddressForColumn } from './XRWristGeometryAuthority.js';

const TAU = Math.PI * 2;

function signedPow(value, exponent) {
    if (value === 0)
        return 0;
    return Math.sign(value) * Math.pow(Math.abs(value), exponent);
}

function superellipseProfile(phi, radialHalf, axialHalf, exponent) {
    const power = 2 / exponent;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const radialOffset = radialHalf * signedPow(c, power);
    const z = axialHalf * signedPow(s, power);
    const gradRadial = Math.sign(radialOffset || c) * Math.pow(Math.max(1e-9, Math.abs(radialOffset) / radialHalf), exponent - 1) / radialHalf;
    const gradZ = Math.sign(z || s) * Math.pow(Math.max(1e-9, Math.abs(z) / axialHalf), exponent - 1) / axialHalf;
    const length = Math.hypot(gradRadial, gradZ) || 1;
    return {
        radialOffset,
        z,
        normalRadial: gradRadial / length,
        normalZ: gradZ / length,
    };
}

function pointOnPresenterSurface(theta, phi, snapshot) {
    const p = snapshot.profile;
    const profile = superellipseProfile(phi, snapshot.radialHalf, snapshot.axialHalf, p.crossSectionExponent);
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const baseRadius = p.centerlineRadius + profile.radialOffset;
    const normal = new THREE.Vector3(
        c * profile.normalRadial,
        s * profile.normalRadial,
        profile.normalZ,
    ).normalize();
    const position = new THREE.Vector3(c * baseRadius, s * baseRadius, profile.z)
        .addScaledVector(normal, p.skinRadialBias);
    return { position, normal };
}

function deterministicSeed(column, row, columns, rows) {
    const n = ((column + 1) * 73856093) ^ ((row + 1) * 19349663) ^ (columns * 83492791) ^ (rows * 2654435761);
    return ((n >>> 0) % 100003) / 100003;
}

function quadrantCode(quadrant) {
    switch (quadrant) {
        case 'SE': return 0;
        case 'NE': return 1;
        case 'NW': return 2;
        case 'SW': return 3;
        default: return -1;
    }
}

export function createXRWristMaterializationGeometry(snapshot) {
    const columns = snapshot.profile.circumferenceColumns;
    const rows = snapshot.profile.profileRows;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const pathT = [];
    const hemispheres = [];
    const faceCenters = [];
    const seeds = [];
    const spawnDirections = [];
    const layerKinds = [];
    const quadrants = [];
    const cellIds = [];
    const cellMap = [];

    for (let column = 0; column < columns; column++) {
        const theta0 = -Math.PI * 0.5 + TAU * (column / columns);
        const theta1 = -Math.PI * 0.5 + TAU * ((column + 1) / columns);
        const address = xrWristPathAddressForColumn(column, snapshot);
        for (let row = 0; row < rows; row++) {
            const phi0 = TAU * (row / rows);
            const phi1 = TAU * ((row + 1) / rows);
            const corners = [
                pointOnPresenterSurface(theta0, phi0, snapshot),
                pointOnPresenterSurface(theta1, phi0, snapshot),
                pointOnPresenterSurface(theta1, phi1, snapshot),
                pointOnPresenterSurface(theta0, phi1, snapshot),
            ];
            const center = new THREE.Vector3();
            const smoothNormal = new THREE.Vector3();
            for (const corner of corners) {
                center.add(corner.position);
                smoothNormal.add(corner.normal);
            }
            center.multiplyScalar(0.25);
            smoothNormal.normalize();

            const edgeA = new THREE.Vector3().subVectors(corners[1].position, corners[0].position);
            const edgeB = new THREE.Vector3().subVectors(corners[3].position, corners[0].position);
            const faceNormal = new THREE.Vector3().crossVectors(edgeA, edgeB).normalize();
            if (faceNormal.dot(smoothNormal) < 0)
                faceNormal.multiplyScalar(-1);

            const seed = deterministicSeed(column, row, columns, rows);
            const cellId = column * rows + row;
            const base = positions.length / 3;
            const cornerUvs = [
                [column / columns, row / rows],
                [(column + 1) / columns, row / rows],
                [(column + 1) / columns, (row + 1) / rows],
                [column / columns, (row + 1) / rows],
            ];
            for (let i = 0; i < 4; i++) {
                const pos = corners[i].position;
                positions.push(pos.x, pos.y, pos.z);
                normals.push(faceNormal.x, faceNormal.y, faceNormal.z);
                uvs.push(cornerUvs[i][0], cornerUvs[i][1]);
                pathT.push(address.pathT);
                hemispheres.push(address.hemisphere);
                faceCenters.push(center.x, center.y, center.z);
                seeds.push(seed);
                spawnDirections.push(faceNormal.x, faceNormal.y, faceNormal.z);
                layerKinds.push(0);
                quadrants.push(quadrantCode(address.quadrant));
                cellIds.push(cellId);
            }
            indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
            cellMap.push(Object.freeze({
                cellId,
                column,
                row,
                quadrant: address.quadrant,
                hemisphere: address.hemisphere,
                pathT: address.pathT,
            }));
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('aPathT', new THREE.Float32BufferAttribute(pathT, 1));
    geometry.setAttribute('aHemisphere', new THREE.Float32BufferAttribute(hemispheres, 1));
    geometry.setAttribute('aFaceCenter', new THREE.Float32BufferAttribute(faceCenters, 3));
    geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    geometry.setAttribute('aSpawnDirection', new THREE.Float32BufferAttribute(spawnDirections, 3));
    geometry.setAttribute('aLayerKind', new THREE.Float32BufferAttribute(layerKinds, 1));
    geometry.setAttribute('aQuadrant', new THREE.Float32BufferAttribute(quadrants, 1));
    geometry.setAttribute('aCellId', new THREE.Float32BufferAttribute(cellIds, 1));
    geometry.setIndex(indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    geometry.userData = {
        ...(geometry.userData ?? {}),
        jamosXRWristTopologyAuthority: 'XRWristGeometryAuthority',
        jamosXRWristLogicalTopology: 'quad-grid-two-gpu-triangles-per-logical-cell',
        jamosXRWristCircumferenceColumns: columns,
        jamosXRWristProfileRows: rows,
        jamosXRWristLogicalQuadCells: columns * rows,
        jamosXRWristGpuTriangles: columns * rows * 2,
        jamosXRWristStartSeam: 'south-bottom-minus-y',
        jamosXRWristMeetSeam: 'north-top-plus-y',
        jamosXRWristCellMap: Object.freeze(cellMap),
    };
    return geometry;
}

function capsuleHalfWidthAtY(y, length, width) {
    const radius = width * 0.5;
    const straightHalf = Math.max(0, length * 0.5 - radius);
    const ay = Math.abs(y);
    if (ay <= straightHalf)
        return radius;
    const d = Math.min(radius, ay - straightHalf);
    return Math.sqrt(Math.max(0, radius * radius - d * d));
}

export function createXRWristGeneratedPillGeometry(snapshot) {
    const p = snapshot.profile;
    const columns = p.pillLongitudinalColumns;
    const rows = p.pillWidthRows;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const pathT = [];
    const hemispheres = [];
    const faceCenters = [];
    const seeds = [];
    const spawnDirections = [];
    const layerKinds = [];

    for (let column = 0; column < columns; column++) {
        const u0 = column / columns;
        const u1 = (column + 1) / columns;
        const y0 = (u0 - 0.5) * p.pillLength;
        const y1 = (u1 - 0.5) * p.pillLength;
        const half0 = capsuleHalfWidthAtY(y0, p.pillLength, p.pillWidth);
        const half1 = capsuleHalfWidthAtY(y1, p.pillLength, p.pillWidth);
        for (let row = 0; row < rows; row++) {
            const v0 = row / rows;
            const v1 = (row + 1) / rows;
            const x00 = THREE.MathUtils.lerp(-half0, half0, v0);
            const x01 = THREE.MathUtils.lerp(-half0, half0, v1);
            const x10 = THREE.MathUtils.lerp(-half1, half1, v0);
            const x11 = THREE.MathUtils.lerp(-half1, half1, v1);
            const corners = [
                new THREE.Vector3(x00, y0, 0),
                new THREE.Vector3(x10, y1, 0),
                new THREE.Vector3(x11, y1, 0),
                new THREE.Vector3(x01, y0, 0),
            ];
            const center = new THREE.Vector3();
            for (const corner of corners)
                center.add(corner);
            center.multiplyScalar(0.25);
            const centerU = (u0 + u1) * 0.5;
            const centerOutT = Math.abs(centerU * 2 - 1);
            const seed = deterministicSeed(column, row, columns, rows);
            const base = positions.length / 3;
            const cornerUvs = [[v0, u0], [v0, u1], [v1, u1], [v1, u0]];
            for (let i = 0; i < 4; i++) {
                const pos = corners[i];
                positions.push(pos.x, pos.y, pos.z);
                normals.push(0, 0, 1);
                uvs.push(cornerUvs[i][0], cornerUvs[i][1]);
                pathT.push(centerOutT);
                hemispheres.push(0);
                faceCenters.push(center.x, center.y, center.z);
                seeds.push(seed);
                spawnDirections.push(0, 0, 1);
                layerKinds.push(1);
            }
            indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('aPathT', new THREE.Float32BufferAttribute(pathT, 1));
    geometry.setAttribute('aHemisphere', new THREE.Float32BufferAttribute(hemispheres, 1));
    geometry.setAttribute('aFaceCenter', new THREE.Float32BufferAttribute(faceCenters, 3));
    geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    geometry.setAttribute('aSpawnDirection', new THREE.Float32BufferAttribute(spawnDirections, 3));
    geometry.setAttribute('aLayerKind', new THREE.Float32BufferAttribute(layerKinds, 1));
    geometry.setIndex(indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    geometry.userData = {
        ...(geometry.userData ?? {}),
        jamosXRWristGeneratedPillTopology: 'structured-longitudinal-grid',
        jamosXRWristLogicalQuadCells: columns * rows,
        jamosXRWristGpuTriangles: columns * rows * 2,
    };
    return geometry;
}

export function createXRWristGeneratedDividerGeometry(snapshot) {
    const p = snapshot.profile;
    const halfW = p.dividerWidth * 0.5;
    const halfH = p.dividerHeight * 0.5;
    const positions = [-halfW, -halfH, 0, halfW, -halfH, 0, halfW, halfH, 0, -halfW, halfH, 0];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geometry.setAttribute('aPathT', new THREE.Float32BufferAttribute([0, 0, 0, 0], 1));
    geometry.setAttribute('aHemisphere', new THREE.Float32BufferAttribute([0, 0, 0, 0], 1));
    geometry.setAttribute('aFaceCenter', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute([0.5, 0.5, 0.5, 0.5], 1));
    geometry.setAttribute('aSpawnDirection', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    geometry.setAttribute('aLayerKind', new THREE.Float32BufferAttribute([1, 1, 1, 1], 1));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
}
