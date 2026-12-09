# Apps

Pequeñas aplicaciones web para compartir. Cada carpeta es una app. Guarda los datos en el propio dispositivo o, si se crea un hogar compartido, en Firebase (proyecto `kod-apps`), para que varias personas vean lo mismo.

- `cuaderno/`: Cuaderno de campo, registro de animales vistos con foto o sin ella.
- `despensa/`: Mi Despensa, control de nevera, congelador y despensa con avisos de caducidad, registro de consumo y lista de la compra recomendada.

Publicadas en https://kodmartinez.github.io/Apps/

## Hogar compartido

- `comun/hogar.js`: crea o une a un hogar (código de 12 caracteres), guarda el código en el navegador y conecta con Firestore. El mismo hogar sirve para todas las apps.
- Datos en Firestore: `hogares/{codigo}/apps/{app}/{coleccion}/{id}`.
- Reglas de seguridad: `firestore.rules` (se pegan en Firebase → Firestore → Reglas).
