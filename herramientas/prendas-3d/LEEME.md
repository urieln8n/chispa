# Prendas 3D de la tienda

`gen.js` crea `sudadera.glb` y `camiseta.glb` (prendas «infladas» con el estampado de la espalda) y el póster.

1. En una carpeta aparte: `npm install three@0.186.0 d3-delaunay@6 @fontsource/anton @fontsource/fraunces` y copia aquí estos archivos.
2. `python3 correr.py` (necesita Playwright con Chrome). Los archivos salen en `out/`.
3. Copia `out/sudadera.glb` y `out/camiseta.glb` a `public/tienda/assets/`.

Para cambiar una frase, edita `espaldaLampara()` o `espaldaHijos()` en `gen.js`.

`python3 correr.py noche` crea la sudadera azul noche (colores de la app) con el estampado en crema y ámbar.

Los GLB se comprimen antes de subirlos (Meshopt + texturas WebP, hay que tener `sharp` instalado): `npx gltf-transform optimize out/sudadera.glb out/sudadera.opt.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify false`. `python3 correr.py colores` genera la amarilla y la morada.
