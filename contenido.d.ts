// contenido/*.md se importa como texto (regla de Turbopack en next.config.ts).
declare module "*.md" {
  const texto: string;
  export default texto;
}
