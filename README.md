<div align="center">

# ❄️ New Year Snow Globe Studio

**Design a miniature winter scene, shake the globe, and watch the snow settle across the rooftops**

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL-242126?style=for-the-badge&logo=threedotjs)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![MIT License](https://img.shields.io/badge/Code-MIT-CBE7FB?style=for-the-badge)](LICENSE)

</div>

---

## ✨ Highlights

- Explore **Alpine Lodge**, **Silver Pine Grove**, and **Midnight Village**. Each preset has its own layout, colors, and starting snow settings.
- Turn and tilt the globe with the pointer or arrow keys. Shake to set the flakes in motion and watch them settle on the snowy ground and roofs.
- Adjust the flake count, size, settling speed, and shake strength. Change the glass tint, stand color, window lights, and engraved nameplate.
- Save the current view as a transparent PNG or keep an editable design as JSON.
- Embed the globe with a single JavaScript file. Test it on a plain HTML page or download an offline copy.

## 🧊 Design a snow globe

1. Choose a preset under **Scene**. Toggle the miniature's window lights.
2. Open **Snow** to edit the flakes. **Shake globe** lifts and swirls the snow. **Settle snow** puts the flakes on the ground and rooftops immediately.
3. Drag horizontally to turn the globe and vertically to tilt it. Focus the scene and use the arrow keys for the same controls. **Reset view** or the Home key returns to the starting angle.
4. Under **Finish**, set the tint and stand color. **Globe name** appears on the nameplate and in the widget. Open **Project** to save or restore the editable JSON. Changes also save in the browser.
5. Choose **Snapshot PNG** for a transparent 1440 × 1440 image of the current pose and snow.

The scene uses procedural geometry and a transparent glass shader. Particle motion uses a decaying swirl, drag, gravity in the tilted globe's local coordinates, and collision surfaces for the shell, ground, and roofs. [Three.js ShaderMaterial](https://threejs.org/docs/pages/ShaderMaterial.html) · [Three.js Points](https://threejs.org/docs/pages/Points.html)

## 🧩 Add the globe to a website

Choose **Embed → Download JS**, upload `new-year-snow-globe.js`, and place this snippet on the host page.

```html
<div id="new-year-snow-globe"></div>
<script defer src="/assets/new-year-snow-globe.js"
  data-target="#new-year-snow-globe"></script>
```

Set the script address to the path you uploaded to. Give each mount its own ID. The script includes the scene data, geometry, renderers, and controls. Shadow DOM scopes the styles and the widget follows the width of its container. With a nonce-based Content Security Policy, pass the nonce on the script so the widget can apply its stylesheet. [Shadow DOM](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM)

Each press of **Shake globe** emits a bubbling event. The count belongs to that instance of the widget.

```js
document.addEventListener('new-year-snow-globe:shake', ({ detail }) => {
  console.log(detail.title, detail.scene, detail.shakes)
})
```

Call `NewYearSnowGlobe.unmount('#new-year-snow-globe')` before removing a mount during client-side navigation.

## 🧪 Test the integration

- **Test embed** opens the current design on a plain HTML host page. Toggle the narrow layout, try the host control, and shake the globe to see the event receipt.
- **Download test HTML** includes the selected design in the file. Open it from disk to test offline.
- Open [`/embed-demo.html`](public/embed-demo.html) on the dev server or deployed site for the default design.
- Run `npm test` to check seeded snow, collisions, tilt, settling, project files, and widget exports.

## 🛠️ Tech Stack

| Layer | Technology |
| --- | --- |
| Studio | React 19, TypeScript 5.9, Lucide React, CSS |
| Rendering | Three.js, WebGL 2, procedural meshes, GLSL glass and flakes, and Canvas 2D |
| Exports | Transparent PNG, versioned JSON, standalone JS and offline HTML |
| Build and tests | Vite 8, Node.js 24.14.0, Node.js test runner |
| Hosting | Netlify or Cloudflare Pages |

The renderer loads separately from the editor. The widget starts its renderer near the viewport. The scene redraws on demand while resting and pauses offscreen. With reduced motion enabled, **Shake globe** creates a still arrangement of snow. The Canvas 2D fallback keeps the same controls, collision model, and scene layouts with simplified lighting.

```text
react-new-year-snow-globe-studio/
├── public/
│   ├── embed-demo.html
│   ├── fonts/
│   └── scenes/
├── src/
│   ├── globe/             # Project settings, miniature layouts, and snow physics
│   ├── render/            # Geometry, shaders, stage controls, and Canvas 2D
│   ├── runtime/           # Standalone website widget
│   ├── studio/            # Project files, export, and editing history
│   ├── ui/                # Editor panels, scene preview, and dialogs
│   ├── App.tsx
│   └── index.css
├── tests/
├── netlify.toml
├── wrangler.jsonc
└── vite.config.ts
```

## 🚀 Local Development

Use the Node.js version in [.node-version](.node-version).

```bash
npm ci
npm run dev
```

`npm run build` checks TypeScript and creates `dist/` with the studio, demo page, and one-file runtime. `npm run preview` serves the production output locally.

## 🌐 Deployment

### Netlify

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start)

Import the GitHub repository and select the production branch.

| Netlify setting | Value |
| --- | --- |
| Base directory | Leave blank for a standalone repository. Set `react-new-year-snow-globe-studio` for a nested project. |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Node.js | `24.14.0` from `.node-version` |

The repository includes [netlify.toml](netlify.toml). [Netlify Vite guide](https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/)

### Cloudflare Pages

[![Deploy to Cloudflare Pages](https://img.shields.io/badge/Deploy_to_Cloudflare_Pages-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://dash.cloudflare.com/?to=/:account/workers-and-pages)

Choose **Create application** → **Continue to Pages** → **Import an existing Git repository**, then select the repository and production branch.

| Pages setting | Value |
| --- | --- |
| Framework preset | React (Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | Leave blank for a standalone repository. Set `react-new-year-snow-globe-studio` for a nested project. |

Choose **Save and Deploy**. The output directory is configured in [wrangler.jsonc](wrangler.jsonc). [Cloudflare Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)

## 📄 License

The application code uses the [MIT License](LICENSE). The standalone widget includes the Three.js MIT notice. The locally hosted fonts use the SIL Open Font License. [Inter license](public/fonts/Inter-LICENSE) · [Spectral license](public/fonts/Spectral-LICENSE)
