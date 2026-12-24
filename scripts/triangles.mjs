// What a view is made of: triangles and draws of every mesh in it, by the pass that draws them.
//
//   node scripts/triangles.mjs meridian --views harbour,near20 [--page index.html] [--api meridian] [--q high] [--query ..] [--top 14]
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from './browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { shadow: { type: 'boolean' }, views: { type: 'string', default: '' }, page: { type: 'string', default: 'index.html' }, api: { type: 'string' }, q: { type: 'string', default: 'high' }, query: { type: 'string', default: '' }, top: { type: 'string', default: '14' } },
});
const world = positionals[0], api = values.api ?? world;
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const browser = await launch();
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await watch(page, problems);
  await page.goto(`http://localhost:${server.httpServer.address().port}/cyberworlds/proto/${world}/${values.page}?script&t=0&q=${values.q}&${values.query}`, { waitUntil: 'commit' });
  await page.waitForFunction((api) => window[api]?.ready, api, { timeout: 120000 });
  for (const view of values.views.split(',')) {
    const { rows: seen, triangles } = await page.evaluate(([api, view, shadow]) => {
      const it = window[api], rows = new Map();
      it.view(view);
      it.step(0.2);
      const undo = [];
      it.pipeline.scene.traverse((o) => {
        if (!o.isMesh) return;
        const named = [];
        for (let p = o; p && named.length < 3; p = p.parent) if (p.name) named.push(p.name);
        const name = `${named.reverse().join('/') || `${o.type} ${o.id}, of ${o.parent.children.length}`} [${(Array.isArray(o.material) ? o.material[0] : o.material).name || o.material.type}]`;
        const count = (pass, camera, geometry, group) => {
          if (geometry.drawRange.count < 0) return;
          const n = Math.min(group?.count ?? Infinity, geometry.drawRange.count, geometry.index?.count ?? geometry.attributes.position.count) / 3;
          const copies = o.isInstancedMesh ? o.count : geometry.isInstancedBufferGeometry ? Math.min(geometry.instanceCount, 1e6) : 1;
          const key = `${pass}  ${name}`, row = rows.get(key) ?? { pass, name, triangles: 0, draws: 0, each: n, copies };
          row.triangles += n * copies;
          row.draws++;
          rows.set(key, row);
        };
        const { onBeforeRender, onBeforeShadow } = o;
        o.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
          onBeforeRender.apply(this, arguments);
          const to = renderer.getRenderTarget();
          count(`${to ? `${to.width}x${to.height}` : 'screen'}${scene.overrideMaterial ? ' flat' : ''}`, camera, geometry, group);
        };
        o.onBeforeShadow = function (renderer, object, camera, shadow, geometry, material, group) {
          onBeforeShadow.apply(this, arguments);
          count('shadow', shadow, geometry, group);
        };
        undo.push(() => Object.assign(o, { onBeforeRender, onBeforeShadow }));
      });
      const { info } = it.pipeline.renderer;
      info.autoReset = false;
      info.reset();
      if (shadow) it.pipeline.reshadow();
      it.step(1 / 60);
      const triangles = info.render.triangles;
      info.autoReset = true;
      undo.forEach((f) => f());
      return { rows: [...rows.values()], triangles };
    }, [api, view, values.shadow]);
    const total = seen.reduce((a, r) => a + r.triangles, 0), passes = {};
    for (const r of seen) (passes[r.pass] ??= [0, 0]), (passes[r.pass][0] += r.triangles), (passes[r.pass][1] += r.draws);
    const M = (n) => `${(n / 1e6).toFixed(3)}M`;
    console.log(`\n${view}: ${triangles} total, ${M(total)} in ${seen.reduce((a, r) => a + r.draws, 0)} draws |`, Object.entries(passes).map(([k, [n, d]]) => `${k} ${M(n)} in ${d}`).join('  '));
    for (const r of seen.sort((a, b) => b.triangles - a.triangles).slice(0, Number(values.top))) console.log(`  ${M(r.triangles)}  ${r.pass.padEnd(10)} ${r.name}  ${Math.round(r.each)} x ${r.copies}, ${r.draws} draws`);
  }
} finally {
  await shut(browser);
  await server.close();
}
for (const p of problems) console.error(p);
