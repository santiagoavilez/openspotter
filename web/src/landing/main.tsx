import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import { LanguageProvider } from "../language";
import { Landing } from "./Landing";

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root");
createRoot(root).render(
  <StrictMode>
    <LanguageProvider title={(copy) => copy.landing.title}>
      <Landing />
    </LanguageProvider>
  </StrictMode>,
);
