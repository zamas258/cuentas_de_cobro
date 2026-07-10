# Cuentas de Cobro

Aplicacion Next.js para generar cuentas de cobro en formato Word usando una plantilla real basada en tus ejemplos. El texto fijo del documento se conserva y solo cambian los valores ingresados.

## Que hace

- Genera un `.docx` a partir de `templates/cuenta-base.docx`.
- Guarda cada cuenta en PostgreSQL mediante Prisma.
- Guarda beneficiarios en una tabla separada con nombre y cedula.
- Permite volver a descargar cualquier cuenta ya registrada.
- Queda lista para desplegar en Vercel.

## Configuracion local

1. Instala dependencias.

```bash
npm install
```

2. Crea tu archivo de entorno a partir del ejemplo.

```bash
copy .env.example .env
```

3. Configura `DATABASE_URL` con una base PostgreSQL.

4. Crea la tabla en la base de datos.

```bash
npm run db:push
```

Eso crea al menos estas tablas:

- `Beneficiary`: nombre y cedula unica.
- `BillingAccount`: la cuenta de cobro relacionada con un beneficiario.

5. Inicia el proyecto.

```bash
npm run dev
```

## Despliegue en Vercel

1. Sube el repositorio a GitHub.
2. Importa el proyecto en Vercel.
3. Crea una base Postgres en Vercel o usa Neon/Supabase.
4. Define `DATABASE_URL` en las variables de entorno del proyecto.
5. Ejecuta `npm run db:push` una vez contra la base remota.

## Plantilla Word

La plantilla usada por la app vive en `templates/cuenta-base.docx`. Se toma un documento real de ejemplo y, al generar, se reemplazan unicamente estos bloques:

- Fecha y ciudad.
- Numero de cuenta.
- Nombre del beneficiario.
- Cedula.
- Valor numerico.
- Valor en letras.
- Descripcion del servicio.

## Pendiente obligatorio

Antes de guardar cuentas por primera vez debes configurar la base de datos. Si no existe `DATABASE_URL`, la interfaz seguira cargando pero deshabilitara el guardado.
