declare module "*.css";

declare module "*.md" {
  const markdown: string;
  export default markdown;
}
