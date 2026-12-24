# Cauce · versión Expo Go (iOS + Android)

App **agnóstica** de Cauce para **Expo Go** (Expo SDK 58, React Native 0.88, Expo Router 58, TypeScript estricto). Reutiliza el mismo contrato de datos, los mismos snapshots demo y el mismo lenguaje visual *Observatorio de marea* que la app nativa SwiftUI y la vista previa web, con una capa de vidrio que se adapta a cada plataforma:

- **iOS 26+**: Liquid Glass nativo con `expo-glass-effect` (`GlassView`, `GlassContainer`).
- **Android / iOS anterior / web**: `expo-blur` + relleno translúcido + brillo especular y bordes de cristal.
- **Gráficos**: SVG (`react-native-svg`) + animaciones Reanimated 4 (revelado de El Cauce, cuenta de cristal, reloj de marea, pulso por paso, mapa de calor, tubería del mes).
- **Fuentes**: Figtree autoalojada (400–900) vía `expo-font`.
- **Sin código nativo propio**: todo lo que usa la app está incluido en Expo Go SDK 58; no hace falta development build.

## Publicación actual

Consulta [`PUBLISHED.md`](./PUBLISHED.md): enlace `exp://3olzeew-anonymous-8089.exp.direct`, QR en [`../docs/expo-go-qr.png`](../docs/expo-go-qr.png) y evidencia de manifests/bundles iOS y Android. Es un túnel temporal mientras Metro siga encendido; si caduca, ejecuta `npm run tunnel` y vuelve a escanear el QR nuevo.

## Abrir en Expo Go

1. Instala **Expo Go** en el iPhone o Android (App Store / Google Play).
2. Arranca el servidor de desarrollo:

```bash
cd expo
npm install
npx expo start --tunnel ngrok   # túnel público sin cuenta de Expo (usa @expo/ngrok)
# o en la misma Wi-Fi: npx expo start
```

3. Escanea el QR con la cámara del iPhone o desde **Expo Go → Scan QR code**. En iOS, el enlace del túnel es `exp://<subdominio>-anonymous-<puerto>.exp.direct`.
4. En la bienvenida pulsa **Explorar con datos de ejemplo** o **Conectar mi OpenCode**.

> El túnel `--tunnel ngrok` es temporal mientras el proceso de Metro siga encendido. Para un enlace permanente hace falta una cuenta gratuita de Expo y publicar con EAS Update (`npx expo login`, configurar el proyecto con `eas init` y `eas update --branch production --message "…"`); el enlace queda en `https://expo.dev/…` y se abre desde Expo Go. Para tiendas, EAS Build + Apple Developer / Google Play.

## Conectar con datos reales

El bridge es el mismo de `../bridge` (Node ≥ 22.5, sin dependencias, solo lectura):

```bash
cd ../bridge
npm start                         # 0.0.0.0:8787
# opcional: CAUCE_TOKEN=mi-secreto npm start
```

En la app pulsa **Conectar mi OpenCode** (o Ajustes → Editar conexión) e introduce `http://<IP-LAN-del-equipo>:8787` y el token si lo usas. El iPhone/Android debe estar en la misma red que el equipo del bridge. El token se guarda con `expo-secure-store` (AsyncStorage en web); el resto de preferencias, con AsyncStorage.

## Pantallas

- **Inicio (onboarding)**: corriente animada, titular, privacidad, hoja de conexión con validación de URL y error inline.
- **Ahora**: El Cauce (5 capas, scrub con callout, cuenta coral, referencias Y), signos vitales, Ahora mismo, Corrientes, Últimas sesiones y pie de actualización. En modo demo todo va etiquetado como «Datos de ejemplo» / «En curso · ejemplo».
- **Sesiones**: cabecera fija con búsqueda (sin acentos), filtros por alcance y modelo, grupos Hoy / Ayer / Esta semana / Anteriores, estados vacío/sin conexión y detalle en ruta propia con zoom de pila.
- **Sesión**: cabecera, composición de tokens, hechos rápidos, Pulso de la sesión interactivo, herramientas y cronología completa.
- **Análisis**: Reloj de marea interactivo, Lecturas, Mapa de calor 7×24, ledgers de Eficiencia y Actividad, Marea del mes (objetivo editable en Ajustes), Cartera de modelos, Herramientas y Proyectos.
- **Ajustes**: conexión (estado, servidor, modo demo, frecuencia, comprobar, editar), objetivo mensual, tema Sistema/Marea/Amanecer, háptica, privacidad, «Ver la introducción» y reset con confirmación nativa.

## Datos y privacidad

- `assets/demo/*.json` son copias de `../fixtures` (sintéticas, generadas por `bridge/scripts/build-demo.mjs`).
- En modo live solo se leen snapshots agregados del bridge; nunca prompts ni contenido de mensajes.
- `Reduce Motion` del sistema detiene las animaciones ambientales, el pulso, la cuenta y los gráficos se muestran estáticos.
- Tema oscuro *Marea* por defecto; *Amanecer* y *Sistema* en Ajustes (paleta clara con contraste AA).

## Scripts

```bash
npm run start          # expo start (LAN)
npm run tunnel         # expo start --tunnel ngrok
npm run web            # vista previa en navegador (React Native Web)
npm run typecheck      # tsc --noEmit
npm run export:web     # export estático a dist/
```

## Verificación

- `npx tsc --noEmit` sin errores.
- `npx expo-doctor`: 20/20 comprobaciones.
- `npx expo export --platform web` y QA con Playwright (recorridos, búsqueda/filtros, scrub, rangos, tema claro, reduced motion, sin overflow a 390×844).
- Bundles nativos iOS y Android solicitados a Metro a través del túnel y servidos con HTTP 200 (ver informe de publicación).
- **No se ha probado en un iPhone/Android físico desde este entorno**: la ruta Liquid Glass nativa y la háptica solo se validan realmente al abrir la app en Expo Go.

## Estructura

```text
expo/
├── app/                         _layout.tsx (Stack), index.tsx, session/[id].tsx
├── src/
│   ├── types.ts · format.ts · theme.ts · useTheme.ts · haptics.ts
│   ├── data/                    api.ts (bridge), demo.ts (fixtures empaquetados)
│   ├── store/CauceProvider.tsx  estado, snapshots, polling, conexión, acciones
│   ├── components/              Background, Glass, Controls, TabBar, MainShell
│   └── features/                onboarding, home, sessions, insights, settings
├── assets/                      icono, fuentes Figtree, demo JSON
├── app.json · package.json · tsconfig.json
└── README.md
```
