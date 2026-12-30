# Bibliotecas abiertas · Barcelona

Aplicación web independiente para consultar qué bibliotecas municipales aparecen abiertas en cada turno, a partir de las páginas oficiales del Ayuntamiento de Barcelona.

## Funcionalidades

- Consulta del directorio municipal y del aviso diario de bibliotecas abiertas.
- Filtro por turno, distrito y nombre.
- Estados: **Abierta**, **Cerrada por obras** y **Sin confirmar**.
- Fecha/hora de actualización y enlaces a las fuentes.
- Diseño adaptable a móvil y escritorio.

> **Importante:** la fuente municipal publica las bibliotecas abiertas, no un listado exhaustivo de cierres por huelga. Por eso, las bibliotecas que no aparecen en el listado se etiquetan como «Sin confirmar». No se debe interpretar ese estado como cierre confirmado por huelga.

## Fuentes

- [Bibliotecas abiertas (Ayuntamiento de Barcelona)](https://ajuntament.barcelona.cat/biblioteques/es/noticias/bibliotecas-abiertas-40677)
- [Directorio de bibliotecas (Ayuntamiento de Barcelona)](https://ajuntament.barcelona.cat/biblioteques/es/bibliotecas)

## Ejecutar en local

Requisitos: Node.js 20 o superior.

```bash
npm install
npm run dev
```

La función `/api/bibliotecas` se ejecuta como función serverless en Vercel. Para probarla localmente con el mismo comportamiento, instala Vercel CLI y ejecuta:

```bash
npx vercel dev
```

## Subir a GitHub

1. Descomprime este proyecto.
2. Crea un repositorio nuevo en GitHub, por ejemplo `bibliotecas-barcelona-abiertas`.
3. Abre una terminal en la carpeta del proyecto y ejecuta:

```bash
git init
git add .
git commit -m "Primera versión de la app de bibliotecas"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/bibliotecas-barcelona-abiertas.git
git push -u origin main
```

Sustituye `TU_USUARIO` por tu usuario de GitHub.

## Desplegar en Vercel

1. Entra en [Vercel](https://vercel.com/) e inicia sesión con GitHub.
2. Pulsa **Add New → Project**.
3. Importa el repositorio `bibliotecas-barcelona-abiertas`.
4. Vercel detectará Vite. No necesitas configurar variables de entorno.
5. Pulsa **Deploy**.

Cada actualización que subas a la rama `main` se publicará automáticamente.

## Notas técnicas y limitaciones

- La lectura de las páginas municipales se realiza desde `api/bibliotecas.js`, en el servidor, para evitar problemas CORS del navegador.
- El HTML de las páginas oficiales puede cambiar. Si cambia su estructura, habrá que adaptar el extractor.
- El directorio se lee dinámicamente; la aplicación no mantiene una lista fija de bibliotecas.
- Los cierres por obras se muestran mediante avisos conocidos y deben revisarse cuando cambien las fechas. No se infieren cierres por huelga.
- La función usa una caché breve de Vercel (120 segundos).
