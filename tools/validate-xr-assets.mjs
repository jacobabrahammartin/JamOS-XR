import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// #region Binary container validation
export function validateGlbBytes(bytes, label = 'GLB') {
    const check = (condition, message) => assert(condition, `${label}: ${message}`);
    check(bytes.byteLength >= 20, 'missing GLB header');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    check(view.getUint32(0, true) === 0x46546c67, 'invalid GLB magic');
    check(view.getUint32(4, true) === 2, 'expected GLB version 2');
    const declaredBytes = view.getUint32(8, true);
    check(declaredBytes === bytes.byteLength,
        `declares ${declaredBytes} bytes but contains ${bytes.byteLength}; transfer is incomplete or corrupt`);
    let offset = 12;
    let json = null;
    let binaryBytes = null;
    while (offset < bytes.byteLength) {
        check(offset + 8 <= bytes.byteLength, `incomplete chunk header at ${offset}`);
        const length = view.getUint32(offset, true);
        const type = view.getUint32(offset + 4, true);
        check(length % 4 === 0, `chunk at ${offset} is not four-byte aligned`);
        const end = offset + 8 + length;
        check(end <= bytes.byteLength, `chunk at ${offset} exceeds the file`);
        const payload = bytes.subarray(offset + 8, end);
        if (type === 0x4e4f534a) {
            check(offset === 12 && json === null, 'JSON must be the first and only JSON chunk');
            json = JSON.parse(new TextDecoder().decode(payload).trim());
        }
        if (type === 0x004e4942) {
            check(binaryBytes === null, 'duplicate BIN chunk');
            binaryBytes = payload;
        }
        offset = end;
    }
    check(json?.asset?.version === '2.0', 'missing glTF 2.0 JSON');
    for (const [index, buffer] of (json.buffers ?? []).entries()) {
        if (buffer.uri)
            continue;
        check(index === 0 && binaryBytes !== null, `buffer ${index} has no BIN chunk`);
        check(buffer.byteLength <= binaryBytes.byteLength, `buffer ${index} exceeds the BIN chunk`);
    }
    for (const [index, bufferView] of (json.bufferViews ?? []).entries()) {
        const buffer = json.buffers?.[bufferView.buffer];
        const start = bufferView.byteOffset ?? 0;
        check(!!buffer && Number.isInteger(start) && start >= 0
            && Number.isInteger(bufferView.byteLength) && bufferView.byteLength >= 0,
        `invalid bufferView ${index}`);
        check(start + bufferView.byteLength <= buffer.byteLength,
            `bufferView ${index} exceeds its buffer`);
    }
    for (const [index, image] of (json.images ?? []).entries()) {
        if (image.bufferView === undefined)
            continue;
        check(!!json.bufferViews?.[image.bufferView], `image ${index} has no bufferView`);
        const imageView = json.bufferViews[image.bufferView];
        if (imageView.buffer !== 0 || binaryBytes === null)
            continue;
        const start = imageView.byteOffset ?? 0;
        const data = binaryBytes.subarray(start, start + imageView.byteLength);
        if (image.mimeType === 'image/png')
            check(Buffer.from(data.subarray(0, 8)).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), `image ${index} has an invalid PNG signature`);
        if (image.mimeType === 'image/webp') {
            check(data.byteLength >= 12 && Buffer.from(data.subarray(0, 4)).toString() === 'RIFF'
                && Buffer.from(data.subarray(8, 12)).toString() === 'WEBP', `image ${index} has an invalid WebP signature`);
            const imageData = new DataView(data.buffer, data.byteOffset, data.byteLength);
            check(imageData.getUint32(4, true) + 8 <= data.byteLength, `image ${index} has an incomplete WebP payload`);
        }
    }
    return json;
}
// #endregion

// #region Full catalog and restored-source verification
export async function validateXRAssetCatalog(directory = new URL('../site/assets/xr/', import.meta.url)) {
    const root = directory instanceof URL ? fileURLToPath(directory) : resolve(directory);
    const integrity = JSON.parse(await readFile(new URL('./xr-asset-integrity.json', import.meta.url), 'utf8'));
    const files = (await readdir(root, { recursive: true })).filter(name => name.endsWith('.glb')).sort();
    assert(files.length > 0, `No XR GLBs found in ${root}`);
    const errors = [];
    for (const name of files) {
        try {
            const bytes = await readFile(join(root, name));
            validateGlbBytes(bytes, name);
            const expected = integrity.files[name];
            if (expected) {
                assert.equal(bytes.byteLength, expected.bytes, `${name}: restored byte length changed`);
                assert.equal(createHash('sha256').update(bytes).digest('hex'), expected.sha256,
                    `${name}: bytes differ from the verified deployment copy; update the integrity record for an intentional replacement`);
            }
        }
        catch (error) {
            errors.push(error.message);
        }
    }
    for (const name of Object.keys(integrity.files))
        if (!files.includes(name))
            errors.push(`Restored XR asset is missing: ${name}`);
    assert.equal(errors.length, 0, errors.join('\n'));
    return { validatedGLBs: files.length, verifiedRestoredAssets: Object.keys(integrity.files).length };
}
// #endregion

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    console.log(JSON.stringify(await validateXRAssetCatalog(process.argv[2])));
}
