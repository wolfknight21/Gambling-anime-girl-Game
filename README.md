# Brindis Maldito

Juego web de apuestas contra **Mirra**, una diosa demonio que atiende un bar gótico. Cada derrota se paga con un shot.

## Modos
- **Ruleta de shots**: eliges un shot y decides quién se lo toma. Algunos están malditos.
- **Blackjack**: Mirra reparte. Pierdes la mano, bebes tú. La ganas, bebe ella.
- **Tragamonedas**: tres iguales pagan; las calaveras te hacen beber.
- **Mano del Diablo**: manos de póker por puntos contra una meta, con pactos (comodines) que compras entre rondas.

## Cómo correrlo
Necesitas [Node.js](https://nodejs.org) 18 o más nuevo.

```bash
npm install
npm run dev      # abre el juego en http://localhost:5173 y se recarga al editar
npm run build    # genera la versión final en dist/
npm run preview  # sirve dist/ para probarla
```

## Estructura
```
index.html            Estructura de la página (bar, paneles, menú)
src/main.ts           Arranque: conecta modos, menú, música y a Mirra
src/core.ts           Estado global, guardado, diálogos, mareo y dibujo común
src/audio.ts          Efectos y música generados con Web Audio
src/mirra.ts          Mirra en 3D con three.js (modelo hecho en código + cara en canvas)
src/modes/ruleta.ts   Ruleta de shots e IA de Mirra
src/modes/blackjack.ts
src/modes/slots.ts
src/modes/cartas.ts   Mano del Diablo y sus pactos
src/styles.css
```

## Siguientes ideas
- Cargar un modelo `.vrm` (por ejemplo hecho en VRoid Studio) en lugar del modelo hecho en código.
- Partículas y post-procesado (bloom en las luces neón).
- Empaquetar como app de PC (Tauri o Electron) o de celular (Capacitor).
