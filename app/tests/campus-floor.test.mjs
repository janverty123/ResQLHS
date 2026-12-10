import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const { transformFileSync } = require('@babel/core');
const { Vector3 } = require('three');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../src/map');
const modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file).exports;
  const module = { exports: {} };
  modules.set(file, module);
  const code = transformFileSync(file, {
    babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
  }).code;
  const importFrom = (name) => {
    if (!name.startsWith('.')) return require(name);
    const target = resolve(dirname(file), name);
    return name.endsWith('.json') ? require(target) : load(target + '.js');
  };
  new Function('require', 'module', 'exports', code)(importFrom, module, module.exports);
  return module.exports;
}

const { CampusEngine } = load(resolve(root, 'CampusEngine.js'));

test('floor selection follows the building footprint and keeps unsupported floors clear', () => {
  const renderer = { render() {}, setSize() {}, dispose() {} };
  const engine = new CampusEngine({ renderer, width: 400, height: 500 });
  const count = engine.world.pickables.length;
  engine.selectBuilding('vargas', 2);
  const selected = engine.selection;
  assert.equal(selected.userData.buildingId, 'vargas');
  assert.equal(selected.userData.floors, 4);
  assert.ok(engine.floorHighlight);
  engine.floorHighlight.geometry.computeBoundingBox();
  const highlight = engine.floorHighlight.geometry.boundingBox;
  const levelHeight = selected.userData.height / 4;
  assert.ok(Math.abs(highlight.min.y - (0.18 + levelHeight)) < 0.001);
  assert.ok(Math.abs(highlight.max.y - (0.18 + 1.96 * levelHeight)) < 0.001);
  assert.equal(engine.goal.tx, selected.geometry.boundingBox.getCenter(new Vector3()).x);
  assert.equal(engine.world.pickables.length, count);
  engine.selectBuilding('vargas', 5);
  assert.equal(engine.floorHighlight, null);
  engine.selectBuilding('covered-court', 1);
  assert.equal(engine.floorHighlight, null);
  engine.selectBuilding('blue', 2);
  assert.equal(engine.selection, null);
  assert.equal(engine.floorHighlight, null);
  engine.dispose();
});
