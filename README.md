# Refrigerant Selector Lab

An interactive lab for choosing a refrigerant and improving a vapour-compression cycle. Students work in two steps:

1. **Choose the refrigerant** – prescreen by site and policy (safety class, ODP, GWP), then check each candidate against a guideline ordered from the most important check down: can it work at these temperatures, can standard equipment handle it, is it efficient, how big is the compressor.
2. **Tune the cycle for a higher COP** – change operating conditions, heat-exchanger approaches, superheat, subcooling, compressor efficiency and suction pressure drop, and see what each gain costs.

Developed for the course *2185382 Chemical Engineering Solution Toward Circular Economy* (Equipment Efficiency lecture), Chulalongkorn University.

![Screenshot of the Refrigerant Selector Lab](docs/screenshot.png)

## Features

- **13 refrigerants:** R134a, R1234yf, R1234ze(E), R1233zd(E), R245fa, R32, R410A, R290, R600a, R600, R717 (ammonia), R744 (CO₂) and R22.
- **Refrigeration or heat-pump mode**, with example duties from a 7 °C process chiller to a 100 °C industrial heat pump.
- **Comparison table** with critical temperature, normal boiling point, safety class, GWP, pressures, discharge temperature, COP and volumetric capacity, ranked by the guideline.
- **ASHRAE 34 / ISO 817 safety classes** with definitions.
- **Live P–h diagram** of the tuned cycle drawn over the Step 1 design.
- **Trade-off table:** each change shows its COP effect and its cost, such as extra heat-exchanger area, larger pipes or a premium compressor.
- **Four missions** with automatic checking: a green chiller, a 100 °C heat pump, a −25 °C cold store, and +50% COP within a heat-exchanger budget.

Mission progress is stored in the browser's `localStorage` (per student, per browser). Nothing is sent to a server.

## Run it

It is a static web page – no build step and no dependencies.

- **Locally:** open `index.html` in a browser, or serve the folder:
  ```bash
  npx serve .        # or: python3 -m http.server 8000
  ```
- **GitHub Pages:** push this repository to GitHub, then go to **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, and save. The lab will be published at `https://<your-username>.github.io/<repository-name>/`.

The page uses Google Fonts; without internet access it falls back to system fonts and still works.

## Project structure

```
index.html          Page markup
css/style.css       Styles (light and dark themes, responsive down to phone width)
js/model.js         Thermodynamic model (also loadable in Node for tests)
js/app.js           Selection guideline, cycle tuning, P–h chart, trade-offs and missions
tests/              Model tests (Node's built-in test runner)
docs/screenshot.png Screenshot for this README
```

## Tests

The tests compare the model with standard property tables (saturation pressure at 25 °C within 3%, normal boiling points within 1.5 K) and check the cycle trends: a realistic COP for an R134a chiller, CO₂ refusing to condense above its critical temperature, and COP rising with a better compressor or a lower condensing temperature.

```bash
node --test        # Node 18 or newer
```

The same tests run on every push through GitHub Actions (`.github/workflows/test.yml`).

## About the model

A teaching model, not a design package.

- Properties come from the **Peng–Robinson equation of state** with approximate ideal-gas heat capacities (cp = A + B·T). Saturation is found from equal fugacities; enthalpy and entropy from departure functions.
- **Single-stage vapour-compression cycle** with superheat, subcooling, compressor isentropic efficiency and suction-line pressure drop. COP includes a motor-and-drive efficiency.
- Pressures are close to real values; COPs are typically within about 5–10%.
- Heat-exchanger area changes are estimated from the approach temperature (area ∝ duty ÷ temperature difference); pipe size from ΔP ∝ 1/D⁵.
- R410A is treated as a single component. Transcritical CO₂ cycles are not modelled.
- GWP values are 100-year figures as used in regulations (IPCC AR4/AR5).

Check final designs with property software and safety standards (ISO 5149 / EN 378).

## License

[MIT](LICENSE) © 2026 Rungthiwa Methaapanon
