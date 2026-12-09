# Plan · Enlaces de procedencia en /admin

Acordado el 9 dic 2026 (sesión de preguntas). Rama: `feat/enlaces-referidos`. **No hacer commit hasta que el equipo lo haya probado en local** (`npm run db:local` y `npm run dev`, abrir `/admin`, que en `next dev` no pide login).

Antes de tocar UI, leer `DESIGN.md` y usar los componentes que ya tiene el panel (`app/admin/admin.css`: `adm-zona`, `adm-barra`, `adm-tabla`, `adm-fld`, `btn b1/b2 peq`, `lab`, `nota`).

## Cómo funciona hoy

- La landing lee `?ref=` de la URL al enviar el formulario (`app/(landing)/preinscripcion.tsx:51`) y lo manda como `referral` a `POST /api/waitlist`.
- El servidor lo valida con `^[a-z0-9][a-z0-9_-]{0,63}$` (sin distinguir mayúsculas), lo guarda en minúsculas en `waitlist.referral`, o `null` si no es válido. Cuenta la primera alta de cada email.
- El panel ya recibe `referral` en cada `Persona` (`app/admin/secciones.tsx:9`, `GET /api/admin/waitlist`), pero solo lo muestra en el CSV («Procedencia»).

## Qué hacer

Sin migración, sin tabla nueva y sin endpoints nuevos.

### 1. Bloque «Enlaces de procedencia» en Preinscritos

En `Preinscritos` (`app/admin/secciones.tsx`), encima de la barra de búsqueda y de la tabla de personas.

**Crear un enlace (generador sin estado):**
- Un campo «Nombre» («Cartel biblioteca EPS») propone la etiqueta: minúsculas, sin tildes (`normalize("NFD")` y quitar diacríticos), lo que no sea `[a-z0-9_-]` pasa a `-`, se colapsan los guiones repetidos y se recortan los de los extremos, con un máximo de 64 caracteres.
- Un campo «Etiqueta», editable, que se rellena con la propuesta mientras no lo hayas tocado a mano. Se valida con la misma regla que el servidor, y si no la cumple sale un mensaje y el botón queda desactivado.
- Debajo, la URL `https://hackuc3m.com/?ref=<etiqueta>#inscripcion` (siempre el dominio de producción, también en local) y un botón «Copiar» (`navigator.clipboard.writeText`, avisando con `avisar("Enlace copiado.")`).
- No se guarda nada: el nombre solo sirve para proponer la etiqueta.

**Enlaces que ya existen:**
- Se calculan en el cliente agrupando `personas` por `referral` (los `null` no salen).
- Cada fila: la etiqueta, el nº de preinscritos, el % sobre el total de preinscritos (`personas.length`) y un botón «Copiar» con su URL.
- Ordenados de más a menos preinscritos.
- Si no hay ninguno, un texto breve (p. ej. «Aún nadie ha llegado por un enlace»).

**Fuera del alcance:** fila «Sin procedencia», fechas, gráficas, contar visitas, columna o filtro de procedencia en la tabla de personas, editar o borrar enlaces. Un enlace recién generado no aparece en la lista hasta que alguien se preinscribe con él: está aceptado así.

### 2. Que la procedencia no se pierda al navegar (landing)

En `app/(landing)/preinscripcion.tsx`:
- Al montar, si la URL trae un `?ref=` que cumple la regla, se guarda en `sessionStorage` (p. ej. clave `hackuc3m:ref`).
- Al enviar se usa el `ref` de la URL actual o, si no hay, el de `sessionStorage`.
- Hay que envolver el acceso a `sessionStorage` en `try`, porque puede fallar en modo privado o con el almacenamiento bloqueado.
- Sin cookies. No hace falta tocar `contenido/privacidad.md`: el dato ya se guarda hoy y solo vive en la pestaña.

### 3. Documentación

- `README.md` (sección de preinscripción, línea ~85): explicar que los enlaces se generan desde el bloque «Enlaces de procedencia» del panel y que la etiqueta se mantiene durante la visita.
- Si sale un patrón de UI reutilizable (fila con botón «Copiar»), añadirlo a `DESIGN.md`.

## Pruebas en local

1. `npm run db:local` y `npm run dev`; abrir `http://localhost:3000/admin`, vista Preinscritos.
2. Generar un enlace y copiarlo. Cambiar `hackuc3m.com` por `localhost:3000`, abrirlo, ir a `/privacidad`, volver a `/` y preinscribirse con un email de prueba.
3. Recargar `/admin`: la etiqueta aparece con 1 y su %. El CSV muestra la procedencia.
4. Probar etiquetas no válidas (tildes, espacios, que empiecen por `-`, más de 64 caracteres).
5. `npm run lint`, `npm test` y `npm run build`.
6. Enseñarlo al equipo en local y esperar el visto bueno antes de hacer commit.
