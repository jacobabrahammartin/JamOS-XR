import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const iconNames = ['unity.png', 'ux.png', '3d.png', 'curriculum.png'];

test('web and XR More card icon source files are present and valid PNGs', async () => {
    for (const name of iconNames) {
        const path = join(root, 'site', 'projects_subdirs', '_menu_icons', name);
        await access(path);
        const bytes = await readFile(path);
        assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], name);
    }
});
