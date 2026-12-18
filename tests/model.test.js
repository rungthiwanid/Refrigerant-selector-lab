// Run with: node --test   (Node 18 or newer)
const test = require('node:test');
const assert = require('node:assert/strict');
const { REF, psat, tsat, cycle } = require('../js/model.js');

const K = c => c + 273.15;
const near = (got, ref, tol, msg) =>
  assert.ok(Math.abs(got - ref) / ref <= tol, `${msg}: got ${got.toFixed(3)}, reference ${ref}`);

// Reference values from standard property tables (NIST REFPROP / CoolProp), rounded.
test('saturation pressure at 25 °C is within 3% of property tables', () => {
  const table = { R134a: 6.65, R290: 9.53, R717: 10.03, R1234zeE: 4.99, R744: 64.3 };
  for (const [k, ref] of Object.entries(table)) near(psat(REF[k], K(25)) / 1e5, ref, 0.03, k);
});

test('normal boiling points are within 1.5 K of property tables', () => {
  const table = { R134a: -26.1, R290: -42.1, R717: -33.3, R1234zeE: -19.0, R600a: -11.7 };
  for (const [k, ref] of Object.entries(table)) {
    const nbp = tsat(REF[k], 101325) - 273.15;
    assert.ok(Math.abs(nbp - ref) <= 1.5, `${k}: got ${nbp.toFixed(1)} °C, reference ${ref} °C`);
  }
});

const chiller = { Te: K(2), Tc: K(43), SH: 5, SC: 3, eta: 0.7, dPs: 0.2 };

test('R134a chiller cycle gives a realistic COP and discharge temperature', () => {
  const c = cycle(REF.R134a, chiller);
  assert.ok(c.ok);
  assert.ok(c.COPc > 3 && c.COPc < 5, `COP ${c.COPc}`);
  assert.ok(Math.abs(c.COPh - c.COPc - 1) < 1e-9, 'COP heating = COP cooling + 1');
  assert.ok(c.T2 - 273.15 > 50 && c.T2 - 273.15 < 80, 'discharge temperature');
});

test('CO2 cannot condense above its critical temperature (31 °C)', () => {
  assert.equal(cycle(REF.R744, chiller).ok, false);
});

test('better compressor and lower condensing temperature both raise COP', () => {
  const base = cycle(REF.R134a, chiller).COPc;
  assert.ok(cycle(REF.R134a, { ...chiller, eta: 0.8 }).COPc > base);
  assert.ok(cycle(REF.R134a, { ...chiller, Tc: K(38) }).COPc > base);
});

test('every refrigerant in the list has the data the lab needs', () => {
  for (const [k, f] of Object.entries(REF)) {
    for (const p of ['name', 'Tc', 'Pc', 'w', 'M', 'GWP', 'ODP', 'safety'])
      assert.ok(f[p] !== undefined, `${k} is missing ${p}`);
  }
});
