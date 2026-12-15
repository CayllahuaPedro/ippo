// House conventions, checked here so they hold without anyone having to remember them.
import tseslint from "typescript-eslint";

const HEX = "/#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\\b/";
const HEX_MESSAGE = "Use a token from src/app/globals.css (bg-ink, text-muted…), not a raw hex colour.";
const HOOK_MESSAGE = "Hooks live in .ts files (e.g. hooks/use-thing.ts), never .tsx.";

const classNames = [
  {
    selector: "JSXAttribute[name.name='className'] TemplateLiteral",
    message: "Build conditional classes with cn(...), not template literals.",
  },
];

const hexColours = [
  { selector: `Literal[value=${HEX}]`, message: HEX_MESSAGE },
  { selector: `TemplateElement[value.raw=${HEX}]`, message: HEX_MESSAGE },
];

const hooksOutsideTsx = [
  {
    selector: "Program > ExportNamedDeclaration > FunctionDeclaration[id.name=/^use[A-Z]/]",
    message: HOOK_MESSAGE,
  },
  {
    selector: "Program > ExportNamedDeclaration > VariableDeclaration > VariableDeclarator[id.name=/^use[A-Z]/]",
    message: HOOK_MESSAGE,
  },
];

// Colours that cannot be tokens: the browser theme-color meta and Google's brand mark.
const HEX_ALLOWED = ["src/components/root-document.tsx", "src/features/auth/components/google-mark.tsx"];
// Generated book covers paint their own palettes, which are data rather than UI colours.
const HEX_ALLOWED_TS = ["src/features/books/model/cover-art.ts"];

export default tseslint.config(
  { ignores: [".next/**", "out/**", "node_modules/**", "next-env.d.ts", "src/**/*.test.{ts,tsx}"] },
  {
    files: ["src/**/*.ts"],
    ignores: HEX_ALLOWED_TS,
    languageOptions: { parser: tseslint.parser },
    rules: { "no-restricted-syntax": ["error", ...classNames, ...hexColours] },
  },
  {
    files: HEX_ALLOWED_TS,
    languageOptions: { parser: tseslint.parser },
    rules: { "no-restricted-syntax": ["error", ...classNames] },
  },
  {
    files: ["src/**/*.tsx"],
    ignores: HEX_ALLOWED,
    languageOptions: { parser: tseslint.parser },
    rules: { "no-restricted-syntax": ["error", ...classNames, ...hexColours, ...hooksOutsideTsx] },
  },
  {
    files: HEX_ALLOWED,
    languageOptions: { parser: tseslint.parser },
    rules: { "no-restricted-syntax": ["error", ...classNames, ...hooksOutsideTsx] },
  },
);
