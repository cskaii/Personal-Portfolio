const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

async function setup(preview = false, random = .99) {
  const THREE = await import(pathToFileURL(path.join(__dirname, '../js/vendor/three/three.module.js')).href);
  const context = new Proxy({}, { get: () => () => {}, set: () => true });
  const source = fs.readFileSync(path.join(__dirname, '../js/phoenix-gameplay.js'), 'utf8').replace('export function', 'function');
  const scope = { THREE, Math: Object.assign(Object.create(Math), { random: () => random }), document: { createElement: () => ({ getContext: () => context }) } };
  vm.runInNewContext(source + '\nthis.create = createPhoenixGame;', scope);
  const previousTarget = {}, renders = [];
  const renderer = { target: previousTarget, autoClear: false,
    getRenderTarget() { return this.target; }, setRenderTarget(value) { this.target = value; }, clearDepth() {},
    render(scene, camera) {
      scene.updateMatrixWorld(true);
      scene.traverse(object => assert(object.matrixWorld.elements.every(Number.isFinite), object.type));
      renders.push({ scene, camera, target: this.target });
    } };
  const game = scope.create(THREE, { renderer, preview });
  function tick(seconds) { for (let remaining = seconds; remaining > .00001; remaining -= .025) game.update(Math.min(.025, remaining)); }
  return { game, renderer, previousTarget, renders, tick };
}

test('arena renders its 3D world and HUD, then restores shared laptop renderer state', async () => {
  const s = await setup(); s.game.render();
  assert.equal(s.renders.length, 2);
  assert(s.renders[0].camera.isPerspectiveCamera);
  assert(s.renders[1].camera.isOrthographicCamera);
  assert.equal(s.renders[0].target.texture, s.game.texture);
  assert.equal(s.renderer.target, s.previousTarget);
  assert.equal(s.renderer.autoClear, false);
  s.renderer.render = () => { throw Error('GPU failed'); };
  assert.throws(() => s.game.render(), /GPU failed/);
  assert.equal(s.renderer.target, s.previousTarget); assert.equal(s.renderer.autoClear, false);
  s.game.dispose();
});

test('movement collides with cover; jumping, crouching and pausing preserve control', async () => {
  const { game, tick } = await setup();
  game.keys.add('KeyA'); tick(.625); game.keys.clear();
  assert(Math.abs(game.position.x + 3) < .05);
  game.keys.add('KeyW'); tick(3); game.keys.clear();
  assert(game.position.z > -1.5, 'Player must stop before the crate');
  game.keys.add('Space'); tick(.15); game.keys.clear(); assert(game.position.y > .3);
  tick(1); assert.equal(game.position.y, 0);
  game.keys.add('ControlLeft'); tick(.025); assert(Math.abs(game.camera.position.y - 1.03) < .01);
  game.keys.add('KeyW'); game.pointerDown(0); game.pause();
  const position = game.position; tick(.1); assert(game.position.distanceTo(position) < .001);
  game.dispose();
});

test('stationary first shot hits the head; reload waits and replenishes ammo', async () => {
  const { game, tick } = await setup();
  const yaw = Math.atan2(1.4, 16), pitch = -Math.atan2(.03, Math.hypot(1.4, 16));
  game.look(-yaw / .0021, -pitch / .0021); game.shoot();
  assert.equal(game.state.ammo, 24); assert.equal(game.state.kills, 1);
  game.shoot(); assert.equal(game.state.ammo, 24, 'Fire rate is enforced');
  game.reload(); tick(1); assert.equal(game.state.ammo, 24);
  tick(1.3); assert.equal(game.state.ammo, 25);
  game.dispose();
});

test('Blaze heals the player, uses a charge, and recharges after the training cooldown', async () => {
  const { game, tick } = await setup();
  game.state.health = 40; game.equip('C'); game.pointerDown(0); game.look(-35, 0); game.pointerUp(0);
  assert.equal(game.state.charges.C, 0); assert.equal(game.state.equipped, 'rifle');
  tick(.2); assert(game.state.health > 40);
  tick(14); assert.equal(game.state.charges.C, 1);
  game.dispose();
});

test('Curveball supports both charges and only blinds the player when facing the detonation', async () => {
  const facing = await setup(); facing.game.equip('Q'); facing.game.cast(-1); facing.tick(.8);
  assert(facing.game.state.blind > 0);
  facing.game.equip('Q'); assert.equal(facing.game.state.equipped, 'Q'); facing.game.cast(1);
  assert.equal(facing.game.state.charges.Q, 0); facing.game.dispose();
  const away = await setup(); away.game.equip('Q'); away.game.cast(-1);
  away.game.look(Math.PI / .0021, 0); away.tick(.8);
  assert.equal(away.game.state.blind, 0); away.game.dispose();
});

test('Hot Hands creates lingering ground fire which heals after the player walks into it', async () => {
  const { game, tick } = await setup();
  game.state.health = 40; game.equip('E'); game.cast(); tick(1.2);
  assert.equal(game.state.charges.E, 0);
  game.keys.add('KeyW'); tick(1.9); game.keys.clear(); tick(.2);
  assert(game.state.health > 40); game.dispose();
});

test('Run It Back returns to the recorded position with full health after expiry', async () => {
  const { game, tick } = await setup(); const anchor = game.position;
  game.equip('X'); assert(game.ultimate); game.keys.add('KeyW'); tick(1); game.keys.clear();
  assert(game.position.distanceTo(anchor) > 4); game.state.health = 20;
  tick(9.2); assert.equal(game.ultimate, null); assert.equal(game.state.health, 100);
  assert(game.position.distanceTo(anchor) < .001); game.dispose();
});

test('preview has one first-person player, four allies and five rivals, with round-based scoring', async () => {
  const { game, tick } = await setup(true, 0);
  const roster = new Set();
  game.scene.traverse(object => {
    if (object.userData.bot) roster.add(object.userData.bot);
  });
  const members = [...roster];
  assert.equal(members.filter(bot => bot.ally).length, 4);
  assert.equal(members.filter(bot => !bot.ally).length, 5);
  const names = ally => members.filter(bot => bot.ally === ally).map(bot => bot.name).sort();
  assert.deepEqual(names(true), ['Neon', 'Raze', 'Reyna', 'Skye']);
  assert.deepEqual(names(false), ['Iso', 'Neon', 'Raze', 'Reyna', 'Skye']);
  const match = game.state.match;
  let teammateHit = false, opponentHit = false;
  for (let i = 0; i < 900 && !match.result; i++) {
    tick(.025);
    teammateHit ||= members.some(bot => !bot.ally && bot.hp < 150 && game.state.ammo === 25);
    opponentHit ||= members.some(bot => bot.ally && bot.hp < 150);
  }
  assert(teammateHit && opponentHit);
  assert.equal(match.score[0] + match.score[1], 1);
  assert(match.feed.length > 0);
  tick(2.3);
  assert.equal(match.result, '');
  assert.equal(match.score[0] + match.score[1], 1);
  assert(members.every(bot => bot.hp === 150 && bot.root.visible));
  assert.equal(game.state.health, 100);
  game.dispose();
});

test('multiple preview rounds keep every transform finite and GPU object counts bounded', async () => {
  const { game, tick } = await setup(true);
  let peak = 0;
  for (let i = 0; i < 52; i++) { tick(1); game.render(); peak = Math.max(peak, game.scene.children.length); }
  assert(peak < 240, `Unexpected growth: ${peak} scene children`); game.dispose();
});

test('bots shoot back, while Blaze blocks their line of sight', async () => {
  const exposed = await setup(false, 0); exposed.tick(2);
  assert(exposed.game.state.armor < 50); exposed.game.dispose();
  const covered = await setup(false, 0); covered.game.equip('C'); covered.game.cast(); covered.tick(2);
  assert.equal(covered.game.state.armor, 50); covered.game.dispose();
});

test('lethal damage during Run It Back returns immediately with full health', async () => {
  const { game, tick } = await setup(false, 0); const anchor = game.position;
  game.equip('X'); game.state.health = 1; game.state.armor = 0;
  for (let i = 0; i < 120 && game.ultimate; i++) tick(.025);
  assert.equal(game.ultimate, null); assert.equal(game.state.health, 100); assert(game.state.alive);
  assert(game.position.distanceTo(anchor) < .001); game.dispose();
});

test('Hot Hands damages a bot standing in its impact pool', async () => {
  const { game, tick } = await setup();
  game.keys.add('KeyW'); tick(1); game.keys.clear();
  const yaw = Math.atan2(1.4, 11.2); game.look(-yaw / .0021, 0);
  let bot; game.scene.traverse(object => { if (object.userData.bot?.index === 0) bot = object.userData.bot; });
  game.equip('E'); game.cast(); tick(2);
  assert(bot.hp < 150, `Expected fire damage, got ${bot.hp} HP`); game.dispose();
});

test('the laptop preview does not fire at targets hidden behind architecture', async () => {
  const { game, tick } = await setup(true);
  tick(.025); // Initialize the attract loop before placing targets behind the back wall.
  const bots = new Set();
  game.scene.traverse(object => { if (object.userData.bot) bots.add(object.userData.bot); });
  for (const bot of bots) { bot.start.set(0, 0, -35); bot.root.position.copy(bot.start); }
  tick(22);
  assert.equal(game.state.ammo, 25);
  assert.equal(game.state.kills, 0);
  game.dispose();
});

test('preview shots damage an acquired enemy and stop during self-flash', async () => {
  const { game, tick } = await setup(true);
  let fired = 0;
  for (let i = 0; i < 850; i++) {
    const ammo = game.state.ammo, kills = game.state.kills;
    const bots = new Set();
    game.scene.traverse(object => { if (object.userData.bot) bots.add(object.userData.bot); });
    const health = [...bots].reduce((sum, bot) => sum + Math.max(0, bot.hp), 0);
    tick(.025);
    if (game.state.ammo < ammo) {
      fired++;
      const remaining = [...bots].reduce((sum, bot) => sum + Math.max(0, bot.hp), 0);
      assert(game.state.kills > kills || remaining < health, 'Every fired round must hit an enemy');
    }
  }
  assert(fired > 0, 'The preview still engages visible enemies');
  assert(fired < 30, `Expected controlled fire, got ${fired} rounds`);
  game.state.blind = 1;
  const ammo = game.state.ammo; tick(.2); assert.equal(game.state.ammo, ammo);
  game.dispose();
});
