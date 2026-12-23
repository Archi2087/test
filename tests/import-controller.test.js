import test from 'node:test';
import assert from 'node:assert/strict';
import { ImportController } from '../js/ui/controllers/ImportController.js';

 test('processes several files and isolates a failed import', async () => {
    const service = { async extractTextFromFile(file) {
        if (file.name === 'broken.txt') throw new Error('broken');
        return file.name;
    } };
    const controller = new ImportController({
        fileImportService: service,
        parseTestText: text => text === 'empty.txt' ? [] : Object.assign([{ number: 1, text }], { sections: [{ id: 's1', name: 'Раздел' }] })
    });
    const files = [{ name: 'good.txt' }, { name: 'broken.txt' }, { name: 'empty.txt' }];
    const results = await controller.processFiles(files);
    assert.deepEqual(results.map(x => x.status), ['success', 'error', 'empty']);
    assert.equal(results[0].questions[0].text, 'good.txt');
    assert.equal(results[0].sections[0].name, 'Раздел');
    assert.match(results[1].error.message, /broken/);
    assert.equal(results[2].questions.length, 0);
});

test('requires a file service and parser', () => {
    assert.throws(() => new ImportController(), /FileImportService/);
    assert.throws(() => new ImportController({ fileImportService: { extractTextFromFile() {} } }), /parseTestText/);
});
