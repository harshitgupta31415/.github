// The still and the full project directory work without a rendering context.
Promise.all([import('./scene.mjs'), import('./renderer.mjs')]).then(([controls, graphics]) => {
  const scene = graphics.renderer(document.getElementById('flare'))
  if (scene) controls.mount(scene)
})
