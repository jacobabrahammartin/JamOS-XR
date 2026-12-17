// @ts-nocheck
import * as THREE from "../three.js";
const GLB_MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
export class GLBLoaderLite {
    async loadAsync(url) {
        const response = await this.fetchNoStore(url);
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength < 20) {
            throw new Error(`GLB response was empty or truncated (${buffer.byteLength} bytes): ${url}`);
        }
        const parsed = this.parseContainer(buffer, url);
        return { scene: await this.buildScene(parsed, url) };
    }
    async fetchNoStore(url) {
        var _a;
        let lastError = null;
        for (let attempt = 1; attempt <= 3; attempt += 1) {
            try {
                const response = await fetch(url, {
                    cache: "no-store",
                    credentials: "same-origin",
                    redirect: "follow",
                });
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
                }
                return response;
            }
            catch (error) {
                lastError = error instanceof Error ? error : new Error(String(error));
                if (attempt < 3)
                    await new Promise((resolve) => setTimeout(resolve, 180 * attempt));
            }
        }
        throw new Error(`GLB request failed after 3 attempts for ${url}: ${(_a = lastError === null || lastError === void 0 ? void 0 : lastError.message) !== null && _a !== void 0 ? _a : "unknown network error"}`);
    }
    parseContainer(buffer, url) {
        const view = new DataView(buffer);
        if (view.byteLength < 20 || view.getUint32(0, true) !== GLB_MAGIC) {
            throw new Error(`Invalid GLB header: ${url}`);
        }
        const version = view.getUint32(4, true);
        const declaredLength = view.getUint32(8, true);
        if (version !== 2)
            throw new Error(`Unsupported GLB version ${version}: ${url}`);
        if (declaredLength > buffer.byteLength)
            throw new Error(`Truncated GLB: ${url}`);
        let offset = 12;
        let json = null;
        let binary = new ArrayBuffer(0);
        while (offset + 8 <= declaredLength) {
            const chunkLength = view.getUint32(offset, true);
            const chunkType = view.getUint32(offset + 4, true);
            offset += 8;
            if (offset + chunkLength > declaredLength)
                throw new Error(`Invalid GLB chunk length: ${url}`);
            const chunk = buffer.slice(offset, offset + chunkLength);
            offset += chunkLength;
            if (chunkType === JSON_CHUNK) {
                const text = new TextDecoder().decode(chunk).replace(/[\u0000\s]+$/g, "");
                json = JSON.parse(text);
            }
            else if (chunkType === BIN_CHUNK) {
                binary = chunk;
            }
        }
        if (!json)
            throw new Error(`GLB contains no JSON chunk: ${url}`);
        return { json, binary };
    }
    async buildScene(parsed, url) {
        var _a, _b, _c, _d, _e, _f;
        const { json, binary } = parsed;
        const textures = await this.loadTextures(json, binary, url);
        const materials = ((_a = json.materials) !== null && _a !== void 0 ? _a : []).map((definition, index) => this.createMaterial(definition, textures, index));
        const geometries = new Map();
        const buildMesh = (meshIndex) => {
            var _a, _b, _c, _d, _e, _f;
            const cached = geometries.get(meshIndex);
            if (cached)
                return cached.clone(true);
            const definition = (_a = json.meshes) === null || _a === void 0 ? void 0 : _a[meshIndex];
            if (!definition)
                throw new Error(`Missing mesh ${meshIndex}: ${url}`);
            const group = new THREE.Group();
            group.name = (_b = definition.name) !== null && _b !== void 0 ? _b : `Mesh_${meshIndex}`;
            for (let primitiveIndex = 0; primitiveIndex < definition.primitives.length; primitiveIndex += 1) {
                const primitive = definition.primitives[primitiveIndex];
                if (((_c = primitive.mode) !== null && _c !== void 0 ? _c : 4) !== 4)
                    throw new Error(`Only triangle GLBs are supported: ${url}`);
                const geometry = new THREE.BufferGeometry();
                const position = this.readAccessor(json, binary, primitive.attributes.POSITION);
                geometry.setAttribute("position", new THREE.BufferAttribute(position.array, position.itemSize, position.normalized));
                if (primitive.attributes.TEXCOORD_0 !== undefined) {
                    const uv = this.readAccessor(json, binary, primitive.attributes.TEXCOORD_0);
                    geometry.setAttribute("uv", new THREE.BufferAttribute(uv.array, uv.itemSize, uv.normalized));
                }
                if (primitive.attributes.NORMAL !== undefined) {
                    const normal = this.readAccessor(json, binary, primitive.attributes.NORMAL);
                    geometry.setAttribute("normal", new THREE.BufferAttribute(normal.array, normal.itemSize, normal.normalized));
                }
                else {
                    geometry.computeVertexNormals();
                }
                if (primitive.indices !== undefined) {
                    const indices = this.readAccessor(json, binary, primitive.indices);
                    geometry.setIndex(new THREE.BufferAttribute(indices.array, 1, false));
                }
                geometry.computeBoundingBox();
                geometry.computeBoundingSphere();
                const material = (_e = materials[(_d = primitive.material) !== null && _d !== void 0 ? _d : -1]) !== null && _e !== void 0 ? _e : new THREE.MeshBasicMaterial({ color: 0xffffff });
                const mesh = new THREE.Mesh(geometry, material);
                mesh.name = `${(_f = definition.name) !== null && _f !== void 0 ? _f : `Mesh_${meshIndex}`}_Primitive_${primitiveIndex}`;
                group.add(mesh);
            }
            geometries.set(meshIndex, group);
            return group.clone(true);
        };
        const nodeCache = new Map();
        const buildNode = (nodeIndex) => {
            var _a, _b, _c, _d;
            const cached = nodeCache.get(nodeIndex);
            if (cached)
                return cached.clone(true);
            const definition = (_a = json.nodes) === null || _a === void 0 ? void 0 : _a[nodeIndex];
            if (!definition)
                throw new Error(`Missing node ${nodeIndex}: ${url}`);
            const node = definition.mesh !== undefined ? buildMesh(definition.mesh) : new THREE.Group();
            node.name = (_c = (_b = definition.name) !== null && _b !== void 0 ? _b : node.name) !== null && _c !== void 0 ? _c : `Node_${nodeIndex}`;
            if (definition.matrix) {
                node.matrix.fromArray(definition.matrix);
                node.matrix.decompose(node.position, node.quaternion, node.scale);
            }
            else {
                if (definition.translation)
                    node.position.fromArray(definition.translation);
                if (definition.rotation)
                    node.quaternion.fromArray(definition.rotation);
                if (definition.scale)
                    node.scale.fromArray(definition.scale);
            }
            for (const childIndex of (_d = definition.children) !== null && _d !== void 0 ? _d : [])
                node.add(buildNode(childIndex));
            nodeCache.set(nodeIndex, node);
            return node.clone(true);
        };
        const sceneIndex = (_b = json.scene) !== null && _b !== void 0 ? _b : 0;
        const sceneDefinition = (_c = json.scenes) === null || _c === void 0 ? void 0 : _c[sceneIndex];
        if (!sceneDefinition)
            throw new Error(`GLB contains no scene ${sceneIndex}: ${url}`);
        const root = new THREE.Group();
        root.name = (_d = sceneDefinition.name) !== null && _d !== void 0 ? _d : "GLBScene";
        for (const nodeIndex of (_e = sceneDefinition.nodes) !== null && _e !== void 0 ? _e : [])
            root.add(buildNode(nodeIndex));
        root.userData.gltfAsset = (_f = json.asset) !== null && _f !== void 0 ? _f : {};
        root.updateMatrixWorld(true);
        return root;
    }
    readAccessor(json, binary, accessorIndex) {
        var _a, _b, _c, _d;
        const accessor = (_a = json.accessors) === null || _a === void 0 ? void 0 : _a[accessorIndex];
        if (!accessor || accessor.bufferView === undefined)
            throw new Error(`Unsupported accessor ${accessorIndex}`);
        if (accessor.sparse)
            throw new Error(`Sparse accessors are not supported (${accessorIndex})`);
        const bufferView = (_b = json.bufferViews) === null || _b === void 0 ? void 0 : _b[accessor.bufferView];
        if (!bufferView || bufferView.byteStride)
            throw new Error(`Interleaved accessors are not supported (${accessorIndex})`);
        const itemSize = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[accessor.type];
        if (!itemSize)
            throw new Error(`Unsupported accessor type ${accessor.type}`);
        const count = accessor.count * itemSize;
        const byteOffset = ((_c = bufferView.byteOffset) !== null && _c !== void 0 ? _c : 0) + ((_d = accessor.byteOffset) !== null && _d !== void 0 ? _d : 0);
        const constructors = {
            5120: Int8Array,
            5121: Uint8Array,
            5122: Int16Array,
            5123: Uint16Array,
            5125: Uint32Array,
            5126: Float32Array,
        };
        const Constructor = constructors[accessor.componentType];
        if (!Constructor)
            throw new Error(`Unsupported component type ${accessor.componentType}`);
        const byteLength = count * Constructor.BYTES_PER_ELEMENT;
        const isolated = binary.slice(byteOffset, byteOffset + byteLength);
        return { array: new Constructor(isolated), itemSize, normalized: accessor.normalized === true };
    }
    async loadTextures(json, binary, url) {
        var _a, _b;
        const images = ((_a = json.images) !== null && _a !== void 0 ? _a : []).map((image, index) => {
            var _a, _b;
            if (image.bufferView === undefined || !image.mimeType) {
                throw new Error(`Only embedded GLB images are supported (${index}): ${url}`);
            }
            const view = (_a = json.bufferViews) === null || _a === void 0 ? void 0 : _a[image.bufferView];
            if (!view)
                throw new Error(`Missing image bufferView ${image.bufferView}: ${url}`);
            const start = (_b = view.byteOffset) !== null && _b !== void 0 ? _b : 0;
            const bytes = new Uint8Array(binary.slice(start, start + view.byteLength));
            return { bytes, mimeType: image.mimeType, hash: this.hashBytes(bytes) };
        });
        return Promise.all(((_b = json.textures) !== null && _b !== void 0 ? _b : []).map(async (textureDefinition, textureIndex) => {
            var _a, _b, _c, _d, _e, _f;
            const image = images[textureDefinition.source];
            if (!image)
                throw new Error(`Texture source is missing (${textureIndex}): ${url}`);
            const sampler = (_b = (_a = json.samplers) === null || _a === void 0 ? void 0 : _a[textureDefinition.sampler]) !== null && _b !== void 0 ? _b : {};
            const key = [
                image.hash,
                (_c = sampler.wrapS) !== null && _c !== void 0 ? _c : 10497,
                (_d = sampler.wrapT) !== null && _d !== void 0 ? _d : 10497,
                (_e = sampler.magFilter) !== null && _e !== void 0 ? _e : 9729,
                (_f = sampler.minFilter) !== null && _f !== void 0 ? _f : 9987,
            ].join(":");
            let pending = GLBLoaderLite.textureCache.get(key);
            if (!pending) {
                pending = this.createEmbeddedTexture(image.bytes, image.mimeType, sampler, key);
                GLBLoaderLite.textureCache.set(key, pending);
                pending.catch(() => GLBLoaderLite.textureCache.delete(key));
            }
            return pending;
        }));
    }
    async createEmbeddedTexture(bytes, mimeType, sampler, cacheKey) {
        const objectUrl = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
        try {
            const texture = await new THREE.TextureLoader().loadAsync(objectUrl);
            texture.name = `EmbeddedTexture_${cacheKey}`;
            texture.flipY = false;
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.wrapS = this.wrapMode(sampler.wrapS);
            texture.wrapT = this.wrapMode(sampler.wrapT);
            texture.magFilter = this.filterMode(sampler.magFilter, true);
            texture.minFilter = this.filterMode(sampler.minFilter, false);
            texture.needsUpdate = true;
            if (texture?.isTexture !== true || !texture.matrix || !Array.isArray(texture.matrix.elements) && !(texture.matrix.elements instanceof Float32Array)) {
                throw new Error(`Embedded texture is not compatible with the JamOS Three runtime (${cacheKey})`);
            }
            texture.updateMatrix?.();
            return texture;
        }
        finally {
            URL.revokeObjectURL(objectUrl);
        }
    }
    hashBytes(bytes) {
        var _a;
        let a = 0x811c9dc5;
        let b = 0x9e3779b9;
        for (let index = 0; index < bytes.length; index += 1) {
            const value = (_a = bytes[index]) !== null && _a !== void 0 ? _a : 0;
            a ^= value;
            a = Math.imul(a, 0x01000193);
            b ^= value + index;
            b = Math.imul(b, 0x85ebca6b);
        }
        return `${bytes.length.toString(16)}-${(a >>> 0).toString(16)}-${(b >>> 0).toString(16)}`;
    }
    createMaterial(definition, textures, index) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u;
        const pbr = (_a = definition.pbrMetallicRoughness) !== null && _a !== void 0 ? _a : {};
        const baseFactor = (_b = pbr.baseColorFactor) !== null && _b !== void 0 ? _b : [1, 1, 1, 1];
        const textureAt = (textureInfo, role) => {
            if (!textureInfo) return undefined;
            const texture = textures[textureInfo.index];
            if (texture?.isTexture !== true || !texture.matrix?.elements) {
                throw new Error(`Invalid live texture for material ${index} ${role} (texture ${textureInfo.index})`);
            }
            return texture;
        };
        const baseMap = textureAt(pbr.baseColorTexture, "baseColorTexture");
        const emissiveMap = textureAt(definition.emissiveTexture, "emissiveTexture");
        const transparent = definition.alphaMode === "BLEND";
        const side = definition.doubleSided ? THREE.DoubleSide : THREE.FrontSide;
        const isUnlit = Boolean((_c = definition.extensions) === null || _c === void 0 ? void 0 : _c.KHR_materials_unlit);
        let material;
        if (isUnlit) {
            const emissiveFactor = (_d = definition.emissiveFactor) !== null && _d !== void 0 ? _d : [1, 1, 1];
            const emissiveStrength = (_g = (_f = (_e = definition.extensions) === null || _e === void 0 ? void 0 : _e.KHR_materials_emissive_strength) === null || _f === void 0 ? void 0 : _f.emissiveStrength) !== null && _g !== void 0 ? _g : 1;
            const sharedBakedTexture = Boolean(baseMap && emissiveMap && baseMap === emissiveMap);
            const bakedColor = sharedBakedTexture
                ? new THREE.Color(Math.min(1, emissiveFactor[0] * emissiveStrength), Math.min(1, emissiveFactor[1] * emissiveStrength), Math.min(1, emissiveFactor[2] * emissiveStrength))
                : new THREE.Color(baseFactor[0], baseFactor[1], baseFactor[2]);
            material = new THREE.MeshBasicMaterial({
                color: bakedColor,
                map: baseMap !== null && baseMap !== void 0 ? baseMap : emissiveMap,
                transparent,
                // OPAQUE glTF materials ignore baseColorFactor alpha. Keeping the
                // authored 1/255 alpha as opacity made the baked pod face effectively
                // disappear even though the material was declared OPAQUE.
                opacity: transparent || definition.alphaMode === "MASK" ? ((_h = baseFactor[3]) !== null && _h !== void 0 ? _h : 1) : 1,
                alphaTest: definition.alphaMode === "MASK" ? ((_j = definition.alphaCutoff) !== null && _j !== void 0 ? _j : 0.5) : 0,
                side,
                depthWrite: !transparent,
                fog: false,
                toneMapped: !sharedBakedTexture,
            });
            // Preserve the authored texture roles for presentation effects. The
            // runtime unlit fallback may display the base map, but placement glow
            // needs the authored emissive texture specifically so only the colored
            // energy regions brighten (black/inverted-black remains excluded).
            // Do not put live Texture instances in userData: Material.clone() JSON-
            // serializes userData and can turn textures into plain objects. These
            // non-enumerable compatibility slots are captured before any clone.
            Object.defineProperties(material, {
                __gatewayAuthoredBaseMap: { value: baseMap ?? null, writable: true, configurable: true },
                __gatewayAuthoredEmissiveMap: { value: emissiveMap ?? null, writable: true, configurable: true },
                __gatewayAuthoredGlowMask: { value: emissiveMap ?? baseMap ?? null, writable: true, configurable: true },
            });
            material.userData.bakedEmissiveFallback = sharedBakedTexture;
        }
        else {
            const emissiveFactor = (_l = definition.emissiveFactor) !== null && _l !== void 0 ? _l : [0, 0, 0];
            const emissiveStrength = (_p = (_o = (_m = definition.extensions) === null || _m === void 0 ? void 0 : _m.KHR_materials_emissive_strength) === null || _o === void 0 ? void 0 : _o.emissiveStrength) !== null && _p !== void 0 ? _p : 1;
            material = new THREE.MeshStandardMaterial({
                color: new THREE.Color(baseFactor[0], baseFactor[1], baseFactor[2]),
                map: baseMap,
                metalness: (_q = pbr.metallicFactor) !== null && _q !== void 0 ? _q : 1,
                roughness: (_r = pbr.roughnessFactor) !== null && _r !== void 0 ? _r : 1,
                emissive: new THREE.Color(emissiveFactor[0], emissiveFactor[1], emissiveFactor[2]),
                emissiveMap,
                emissiveIntensity: emissiveStrength,
                transparent,
                opacity: (_s = baseFactor[3]) !== null && _s !== void 0 ? _s : 1,
                alphaTest: definition.alphaMode === "MASK" ? ((_t = definition.alphaCutoff) !== null && _t !== void 0 ? _t : 0.5) : 0,
                side,
                depthWrite: !transparent,
            });
        }
        material.name = (_u = definition.name) !== null && _u !== void 0 ? _u : `Material_${index}`;
        return material;
    }
    wrapMode(value) {
        if (value === 33071)
            return THREE.ClampToEdgeWrapping;
        if (value === 33648)
            return THREE.MirroredRepeatWrapping;
        return THREE.RepeatWrapping;
    }
    filterMode(value, magnification) {
        if (value === 9728)
            return THREE.NearestFilter;
        if (magnification)
            return THREE.LinearFilter;
        if (value === 9984)
            return THREE.NearestMipmapNearestFilter;
        if (value === 9985)
            return THREE.LinearMipmapNearestFilter;
        if (value === 9986)
            return THREE.NearestMipmapLinearFilter;
        return THREE.LinearMipmapLinearFilter;
    }
}
GLBLoaderLite.textureCache = new Map();

// Embedded Gateway lifecycle hook: release cached GPU textures after a challenge.
GLBLoaderLite.disposeTextureCache = function disposeTextureCache() {
    const pending = Array.from(GLBLoaderLite.textureCache.values());
    GLBLoaderLite.textureCache.clear();
    for (const item of pending) Promise.resolve(item).then((texture) => { try { texture?.dispose?.(); } catch {} }).catch(() => undefined);
};
