import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGlbBytes } from '../tools/validate-xr-assets.mjs';

function container(json, binaryLength = 4) {
    const encoded = Buffer.from(JSON.stringify(json));
    const jsonLength = Math.ceil(encoded.length / 4) * 4;
    const bytes = Buffer.alloc(28 + jsonLength + binaryLength);
    bytes.writeUInt32LE(0x46546c67, 0);
    bytes.writeUInt32LE(2, 4);
    bytes.writeUInt32LE(bytes.length, 8);
    bytes.writeUInt32LE(jsonLength, 12);
    bytes.writeUInt32LE(0x4e4f534a, 16);
    bytes.fill(32, 20, 20 + jsonLength);
    encoded.copy(bytes, 20);
    bytes.writeUInt32LE(binaryLength, 20 + jsonLength);
    bytes.writeUInt32LE(0x004e4942, 24 + jsonLength);
    return bytes;
}

test('XR GLB validation rejects a transfer truncated after valid authored JSON', () => {
    const complete = container({ asset: { version: '2.0' }, buffers: [{ byteLength: 4 }] });
    assert.doesNotThrow(() => validateGlbBytes(complete));
    assert.throws(() => validateGlbBytes(complete.subarray(0, complete.length - 2)), /incomplete or corrupt/);
});

test('XR GLB validation rejects geometry or image references outside the binary buffer', () => {
    const invalid = container({ asset: { version: '2.0' }, buffers: [{ byteLength: 4 }],
        bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 8 }] });
    assert.throws(() => validateGlbBytes(invalid), /bufferView 0 exceeds its buffer/);
});

test('XR GLB validation rejects a damaged embedded image before texture decoding', () => {
    const invalid = container({ asset: { version: '2.0' }, buffers: [{ byteLength: 4 }],
        bufferViews: [{ buffer: 0, byteLength: 4 }], images: [{ bufferView: 0, mimeType: 'image/png' }] });
    assert.throws(() => validateGlbBytes(invalid), /invalid PNG signature/);
});
