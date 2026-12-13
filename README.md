# KoDApps

Pequeñas aplicaciones web para compartir. Cada carpeta es una app. Guarda los datos en el propio dispositivo o, si se crea un hogar compartido, en Firebase (proyecto `kod-apps`), para que varias personas vean lo mismo.

- `cuaderno/`: Cuaderno de campo, registro de animales vistos con foto o sin ella.
- `despensa/`: Mi Despensa, control de nevera, congelador y despensa con avisos de caducidad, registro de consumo y lista de la compra recomendada.
- `jubilacion/`: Mi Jubilación, simulador de la pensión pública de jubilación (cotización, edad, escenarios y suma del hogar).

Publicadas en https://kodmartinez.github.io/Apps/

## Espacios y hogares

- Cada app tiene siempre un espacio **Personal**, guardado solo en el dispositivo.
- Además puede estar en uno o varios **hogares** compartidos (código de 12 caracteres). Los hogares de cada app son independientes; se trabaja en un espacio cada vez.
- `comun/hogar.js`: panel de espacios (crear, unirse, invitar, salir, cambiar) y conexión con Firestore. Lo que recuerda el navegador va en `localStorage["kod-espacios"]`.
- Datos en Firestore: `hogares/{codigo}/apps/{app}/{coleccion}/{id}`; el nombre del hogar en `.../info/datos`.
- Reglas de seguridad: `firestore.rules` (se pegan en Firebase → Firestore → Reglas).
